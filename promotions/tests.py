from datetime import timedelta
from decimal import Decimal
from uuid import uuid4

from django.test import override_settings
from django.utils import timezone

from core.test_catalog import CatalogTestCase
from orders.models import Address, CartItem, Order, OrderEvent, ShippingRate
from orders.tests import ADDRESS
from products.models import Product
from .models import Campaign, Coupon, CouponRedemption

ORDERS = '/api/v1/orders/'


@override_settings(COUPON_MIN_PAYABLE='1')
class CouponCheckoutTests(CatalogTestCase):
    def setUp(self):
        super().setUp()
        self.customer = self.user()
        self.client.force_authenticate(self.customer)
        self.address = Address.objects.create(user=self.customer, **{
            **ADDRESS, 'recipient_phone': '+989121234567', 'postal_code': '1234567890'})
        CartItem.objects.create(user=self.customer, product=self.product, quantity=2)  # 2 × 80 = 160
        self.coupon = Coupon.objects.create(code='woodzy10', kind='percent', value=10, description='هدیه عضویت')

    def checkout(self, **extra):
        return self.client.post(ORDERS, {'address_id': self.address.pk, **extra}, format='json')

    def test_code_is_case_insensitive_and_discount_is_applied_to_order(self):
        self.assertEqual(self.coupon.code, 'WOODZY10')
        check = self.client.post('/api/v1/cart/coupon/', {'code': ' Woodzy10 '}, format='json')
        self.assertEqual(check.status_code, 200)
        self.assertEqual(Decimal(check.data['discount_amount']), Decimal('16.00'))
        response = self.checkout(coupon_code='woodzy10')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Decimal(response.data['discount_amount']), Decimal('16.00'))
        self.assertEqual(Decimal(response.data['total_amount']), Decimal('144.00'))
        self.assertEqual(response.data['coupon_code'], 'WOODZY10')
        self.assertEqual(CouponRedemption.objects.get().amount, Decimal('16.00'))

    def test_invalid_coupon_rejects_checkout_and_keeps_cart(self):
        response = self.checkout(coupon_code='NOPE')
        self.assertEqual(response.status_code, 400)
        self.assertIn('coupon_code', response.data)
        self.assertEqual(Order.objects.count(), 0)
        self.assertTrue(CartItem.objects.exists())
        self.assertEqual(self.client.post('/api/v1/cart/coupon/', {'code': 'NOPE'}, format='json').status_code, 400)

    def test_per_user_limit_and_release_after_cancellation(self):
        first = self.checkout(coupon_code='WOODZY10')
        self.assertEqual(first.status_code, 201)
        CartItem.objects.create(user=self.customer, product=self.product, quantity=1)
        self.assertEqual(self.checkout(coupon_code='WOODZY10').status_code, 400)
        self.assertEqual(self.client.post(f'/api/v1/orders/{first.data["id"]}/cancel/').status_code, 200)
        self.assertEqual(self.checkout(coupon_code='WOODZY10').status_code, 201)

    def test_window_minimum_and_total_limit(self):
        Coupon.objects.create(code='LATER', value=5, starts_at=timezone.now() + timedelta(days=1))
        Coupon.objects.create(code='OLD', value=5, ends_at=timezone.now() - timedelta(seconds=1),
                              starts_at=timezone.now() - timedelta(days=2))
        Coupon.objects.create(code='BIG', value=5, min_subtotal=1000)
        Coupon.objects.create(code='ONCE', value=5, usage_limit=0)
        for code in ('LATER', 'OLD', 'BIG', 'ONCE'):
            self.assertEqual(self.client.post('/api/v1/cart/coupon/', {'code': code}, format='json').status_code, 400, code)

    def test_fixed_coupon_is_capped_by_the_payable_floor(self):
        Coupon.objects.create(code='HUGE', kind='fixed', value=10_000)
        with override_settings(COUPON_MIN_PAYABLE='10'):
            response = self.checkout(coupon_code='HUGE')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Decimal(response.data['total_amount']), Decimal('10.00'))

    def test_checkout_key_retry_must_repeat_the_same_coupon(self):
        key = str(uuid4())
        self.assertEqual(self.checkout(checkout_key=key, coupon_code='WOODZY10').status_code, 201)
        self.assertEqual(self.checkout(checkout_key=key).status_code, 409)
        self.assertEqual(self.checkout(checkout_key=key, coupon_code='woodzy10').status_code, 201)


@override_settings(COUPON_MIN_PAYABLE='1')
class ShippingTests(CatalogTestCase):
    def setUp(self):
        super().setUp()
        self.customer = self.user()
        self.client.force_authenticate(self.customer)
        self.address = Address.objects.create(user=self.customer, **{
            **ADDRESS, 'recipient_phone': '+989121234567', 'postal_code': '1234567890'})
        CartItem.objects.create(user=self.customer, product=self.product, quantity=1)  # 80

    def test_no_rates_keeps_shipping_free(self):
        response = self.client.post(ORDERS, {'address_id': self.address.pk}, format='json')
        self.assertEqual(Decimal(response.data['shipping_amount']), Decimal('0'))
        self.assertEqual(Decimal(response.data['total_amount']), Decimal('80.00'))

    def test_most_specific_rate_wins_and_free_threshold_uses_discounted_subtotal(self):
        ShippingRate.objects.create(name='پیش‌فرض', amount=30)
        ShippingRate.objects.create(name='تهران', province='تهران', city='تهران', amount=10, free_over=100)
        quote = self.client.get('/api/v1/checkout/quote/', {'address_id': self.address.pk})
        self.assertEqual(Decimal(quote.data['shipping_amount']), Decimal('10.00'))
        self.assertEqual(Decimal(quote.data['total_amount']), Decimal('90.00'))
        self.assertIsNone(self.client.get('/api/v1/checkout/quote/').data['shipping_amount'])
        CartItem.objects.filter(user=self.customer).update(quantity=2)  # 160 ≥ 100 → free
        Coupon.objects.create(code='HALF', value=50)  # 160 − 80 = 80 < 100 → paid shipping again
        quote = self.client.get('/api/v1/checkout/quote/', {'address_id': self.address.pk, 'coupon_code': 'half'})
        self.assertEqual(Decimal(quote.data['shipping_amount']), Decimal('10.00'))
        order = self.client.post(ORDERS, {'address_id': self.address.pk, 'coupon_code': 'HALF'}, format='json')
        self.assertEqual(Decimal(order.data['total_amount']), Decimal('90.00'))
        other = Address.objects.create(user=self.customer, **{**ADDRESS, 'province': 'فارس', 'city': 'شیراز',
                                                               'recipient_phone': '+989121234567', 'postal_code': '1234567890'})
        CartItem.objects.create(user=self.customer, product=self.product, quantity=1)
        self.assertEqual(Decimal(self.client.get('/api/v1/checkout/quote/', {'address_id': other.pk}).data['shipping_amount']),
                         Decimal('30.00'))

    def test_quote_rejects_foreign_address(self):
        stranger = self.user(2)
        foreign = Address.objects.create(user=stranger, **{**ADDRESS, 'recipient_phone': '+989121234567', 'postal_code': '1234567890'})
        self.assertEqual(self.client.get('/api/v1/checkout/quote/', {'address_id': foreign.pk}).status_code, 404)


class FulfillmentTests(CatalogTestCase):
    def setUp(self):
        super().setUp()
        self.customer = self.user()
        self.staff = self.user(2, is_staff=True, is_superuser=True)
        address = Address.objects.create(user=self.customer, **{
            **ADDRESS, 'recipient_phone': '+989121234567', 'postal_code': '1234567890'})
        self.order = Order.objects.create(user=self.customer, order_number=uuid4().hex, shipping_address=address,
                                          shipping_address_snapshot={key: getattr(address, key) for key in ('recipient_name', 'recipient_phone', 'province', 'city', 'address_line', 'postal_code')}, currency='IRR', subtotal=100, total_amount=100,
                                          status=Order.Status.PROCESSING)

    def stage(self, **data):
        self.client.force_authenticate(self.staff)
        return self.client.patch(f'/api/v1/admin/orders/{self.order.pk}/fulfillment/', data, format='json')

    def test_stages_move_forward_and_appear_in_customer_timeline(self):
        self.assertEqual(self.stage(stage='shipped').status_code, 409)  # tracking code required
        self.assertEqual(self.stage(stage='workshop').status_code, 200)
        self.assertEqual(self.stage(stage='shipped', tracking_code='TRK-1').status_code, 200)
        self.assertEqual(self.stage(stage='workshop').status_code, 409)
        done = self.client.patch(f'/api/v1/admin/orders/{self.order.pk}/status/',
                                 {'expected_status': 'processing', 'status': 'completed'}, format='json')
        self.assertEqual(done.status_code, 200)
        self.client.force_authenticate(self.customer)
        data = self.client.get(f'/api/v1/orders/{self.order.pk}/').data
        self.assertEqual(data['tracking_code'], 'TRK-1')
        self.assertEqual([step['done'] for step in data['timeline']], [True, True, True, True, True])
        self.assertIsNotNone(data['timeline'][4]['at'])
        self.assertEqual(list(OrderEvent.objects.values_list('value', flat=True)), ['workshop', 'shipped', 'completed'])

    def test_only_processing_orders_and_staff(self):
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.patch(f'/api/v1/admin/orders/{self.order.pk}/fulfillment/',
                                           {'stage': 'workshop'}, format='json').status_code, 403)
        Order.objects.filter(pk=self.order.pk).update(status=Order.Status.PAID)
        self.assertEqual(self.stage(stage='workshop').status_code, 409)

    def test_cancelled_orders_have_no_timeline(self):
        Order.objects.filter(pk=self.order.pk).update(status=Order.Status.CANCELLED)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get(f'/api/v1/orders/{self.order.pk}/').data['timeline'], [])


class CampaignTests(CatalogTestCase):
    def test_running_campaign_lists_visible_products_with_end_time(self):
        self.assertEqual(self.client.get('/api/v1/products/amazing/').data, {'campaign': None, 'results': []})
        hidden = Product.objects.create(title='پنهان', slug='پنهان', sku='HIDE', category=self.category, short_description='x',
                                        description='x', price='10.00', stock=1, is_active=False)
        campaign = Campaign.objects.create(title='شگفت‌انگیز', ends_at=timezone.now() + timedelta(hours=3))
        campaign.products.add(self.product, hidden)
        Campaign.objects.create(title='تمام‌شده', starts_at=timezone.now() - timedelta(days=2),
                                ends_at=timezone.now() - timedelta(days=1))
        data = self.client.get('/api/v1/products/amazing/').data
        self.assertEqual(data['campaign']['title'], 'شگفت‌انگیز')
        self.assertEqual([row['slug'] for row in data['results']], [self.product.slug])
