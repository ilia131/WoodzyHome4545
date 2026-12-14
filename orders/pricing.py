"""Order pricing: coupon discount and shipping. Payments always charge the resulting Order.total_amount."""
from decimal import Decimal

from promotions.services import CouponError, discount_for, find_coupon
from .models import ShippingRate

ZERO = Decimal('0.00')


def _key(text):
    return ' '.join((text or '').replace('ي', 'ی').replace('ك', 'ک').split()).casefold()


def shipping_rate_for(province, city):
    province, city = _key(province), _key(city)
    best, best_score = None, -1
    for rate in ShippingRate.objects.filter(is_active=True):
        rate_province, rate_city = _key(rate.province), _key(rate.city)
        if rate_province and rate_province != province:
            continue
        if rate_city and rate_city != city:
            continue
        score = (2 if rate_city else 0) + (1 if rate_province else 0)
        if score > best_score:
            best, best_score = rate, score
    return best


def shipping_for(province, city, discounted_subtotal):
    rate = shipping_rate_for(province, city)
    if rate is None:
        return ZERO
    if rate.free_over is not None and discounted_subtotal >= rate.free_over:
        return ZERO
    return rate.amount


def price_order(user, subtotal, *, province=None, city=None, coupon_code='', lock_coupon=False):
    """Return a pricing dict. Coupon problems are reported, not raised, unless `lock_coupon` (checkout) is set."""
    discount, coupon, coupon_error = ZERO, None, None
    if coupon_code:
        try:
            coupon = find_coupon(coupon_code, lock=lock_coupon)
            discount = discount_for(coupon, subtotal, user)
        except CouponError as error:
            if lock_coupon:
                raise
            coupon, coupon_error = None, error
    shipping = shipping_for(province, city, subtotal - discount) if (province is not None or city is not None) else None
    total = subtotal - discount + (shipping or ZERO)
    return {'subtotal': subtotal, 'discount': discount, 'shipping': shipping, 'total': total,
            'coupon': coupon, 'coupon_error': coupon_error}
