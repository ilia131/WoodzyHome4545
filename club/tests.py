from uuid import uuid4

from django.test import override_settings

from core.test_catalog import CatalogTestCase
from orders.models import Order


@override_settings(CLUB_POINT_UNIT=100)
class ClubTests(CatalogTestCase):
    def order(self, user, amount, status):
        return Order.objects.create(user=user, order_number=uuid4().hex, shipping_address_snapshot={}, currency='IRR',
                                    subtotal=amount, total_amount=amount, status=status)

    def test_points_count_only_paid_orders_and_levels_follow(self):
        self.assertEqual(self.client.get('/api/v1/club/').status_code, 401)
        self.assertEqual([row['min_points'] for row in self.client.get('/api/v1/club/levels/').data], [0, 200, 600])
        customer = self.user()
        self.order(customer, 15_000, Order.Status.COMPLETED)
        self.order(customer, 9_950, Order.Status.PAID)
        self.order(customer, 99_000, Order.Status.CANCELLED)
        self.order(customer, 99_000, Order.Status.PENDING_PAYMENT)
        self.order(self.user(2), 99_000, Order.Status.COMPLETED)
        self.client.force_authenticate(customer)
        data = self.client.get('/api/v1/club/').data
        self.assertEqual(data['points'], 249)
        self.assertEqual(data['level']['min_points'], 200)
        self.assertEqual(data['next_level']['min_points'], 600)
        self.assertEqual(data['points_to_next'], 351)
