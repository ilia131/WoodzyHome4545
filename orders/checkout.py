from decimal import Decimal, localcontext
from uuid import uuid4

from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import APIException

from core.admin_api import audit
from products.selectors import visible_products
from .inventory import expire_due, lock_products, reserve_items
from promotions.models import CouponRedemption
from promotions.services import CouponError, normalize_code
from .models import Order, OrderItem
from .pricing import price_order
from .selectors import owned_addresses, owned_cart_items
from .services import lock_customer


class CheckoutConflict(APIException):
    status_code = 409


SHIPPING_FIELDS = ('recipient_name', 'recipient_phone', 'province', 'city', 'address_line', 'postal_code')


def snapshot_item(cart_item):
    product = cart_item.product
    if not cart_item.product_visible:
        raise CheckoutConflict('A cart product is no longer available.')
    if cart_item.quantity < 1 or cart_item.quantity > product.stock:
        raise CheckoutConflict('A cart quantity is no longer valid for current stock.')
    return OrderItem(
        product=product,
        product_title=product.title,
        product_slug=product.slug,
        product_sku=product.sku,
        product_main_image=product.main_image.name or '',
        unit_price=product.effective_price,
        quantity=cart_item.quantity,
        line_total=product.effective_price * cart_item.quantity,
    )


def place_order(user, address_id, notes="", checkout_key=None, torob_attribution=None, coupon_code=""):
    # Reclaim expired holds before acquiring checkout locks.
    expire_due(product_ids=owned_cart_items(user).values('product_id'))
    return place_order_locked(
        user, address_id, notes, checkout_key,
        torob_attribution=torob_attribution, coupon_code=coupon_code,
    )


class CouponRejected(APIException):
    status_code = 400
    default_code = 'coupon_invalid'


@transaction.atomic
def place_order_locked(user, address_id, notes="", checkout_key=None, torob_attribution=None, coupon_code=""):
    account = lock_customer(user)
    coupon_code = normalize_code(coupon_code)
    if checkout_key is not None:
        existing = Order.objects.filter(user=account, checkout_key=checkout_key).first()
        if existing:
            if existing.shipping_address_id != address_id or existing.notes != notes or existing.coupon_code != coupon_code:
                raise CheckoutConflict('Checkout key was already used with different details.')
            return existing
    address = get_object_or_404(owned_addresses(account), pk=address_id)
    rows = list(owned_cart_items(account).order_by('pk'))
    if not rows:
        raise CheckoutConflict('The cart is empty.')

    product_ids = [row.product_id for row in rows]
    products = lock_products(product_ids)
    visible = set(visible_products().filter(pk__in=product_ids).values_list('pk', flat=True))
    for row in rows:
        if row.product_id not in visible:
            raise CheckoutConflict('A cart product is no longer available.')
        row.product = products[row.product_id]
        row.product_visible = True

    with localcontext() as money:
        money.prec = 32
        items = [snapshot_item(row) for row in rows]
        subtotal = sum((item.line_total for item in items), Decimal('0.00'))
        try:
            pricing = price_order(account, subtotal, province=address.province, city=address.city,
                                  coupon_code=coupon_code, lock_coupon=True)
        except CouponError as error:
            raise CouponRejected({'coupon_code': [error.message]}) from error
    order = Order.objects.create(
        user=account,
        order_number=uuid4().hex,
        shipping_address=address,
        notes=notes,
        checkout_key=checkout_key,
        torob_clid=(torob_attribution or {}).get('torob_clid'),
        torob_clicked_at=(torob_attribution or {}).get('torob_clicked_at'),
        shipping_address_snapshot={field: getattr(address, field) for field in SHIPPING_FIELDS},
        currency=settings.CURRENCY,
        subtotal=subtotal,
        discount_amount=pricing['discount'],
        shipping_amount=pricing['shipping'],
        total_amount=pricing['total'],
        coupon_code=coupon_code if pricing['coupon'] else '',
    )
    if pricing['coupon']:
        CouponRedemption.objects.create(coupon=pricing['coupon'], order=order, user=account, amount=pricing['discount'])
    for item in items:
        item.order = order
    OrderItem.objects.bulk_create(items)
    reserve_items(order, items, products, account)
    audit(account, 'order_create', order, metadata={'order_number': order.order_number, 'item_count': len(items)})
    owned_cart_items(account).filter(pk__in=[row.pk for row in rows]).delete()
    return order
