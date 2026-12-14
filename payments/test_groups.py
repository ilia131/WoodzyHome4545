from uuid import uuid4
from datetime import timedelta

from django.test import override_settings
from django.utils import timezone

from core.test_catalog import CatalogTestCase
from orders.checkout import place_order
from orders.models import CartItem, InventoryMovement
from orders.test_checkout import CheckoutTests

from .models import Payment, PaymentAllocation, PaymentTransaction

ROOT = '/api/v1/payments/'


@override_settings(
    PAYMENT_MODE='test',
    PAYMENT_MOCK_ENABLED=True,
)
class GroupPaymentTests(CatalogTestCase):

    def setUp(self):
        super().setUp()

        self.buyer = self.user()
        self.client.force_authenticate(self.buyer)
        self.address = CheckoutTests.make_address(self.buyer)

        self.first = self.new_order()
        self.second = self.new_order()

        self.ids = [self.first.pk, self.second.pk]

        self.key = str(uuid4())

    def new_order(self):
        CartItem.objects.create(
            user=self.buyer,
            product=self.product,
            quantity=1,
        )
        return place_order(self.buyer, self.address.pk)

    def group(self, **extra):
        data = {
            'order_ids': self.ids,
            'provider': 'mock',
            'idempotency_key': self.key,
        }
        data.update(extra)

        return self.client.post(
            ROOT + 'groups/initiate/',
            data,
            format='json',
        )

    def simulate(self, payment_id, scenario):
        return self.client.post(
            f'{ROOT}mock/{payment_id}/simulate/',
            {'scenario': scenario},
            format='json',
        )

    def test_group_creation_and_total(self):
        response = self.group()
        self.assertEqual(response.status_code, 201, response.data)

        self.assertEqual(
            response.data['amount'],
            '160.00',
        )

        self.assertEqual(
            len(response.data['allocations']),
            2,
        )

        self.assertEqual(Payment.objects.count(), 1)

    def test_group_idempotency(self):
        first = self.group()
        self.assertEqual(first.status_code, 201, first.data)

        second = self.group()
        self.assertEqual(second.status_code, 200, second.data)

        self.assertEqual(first.data['id'], second.data['id'])
        self.assertEqual(Payment.objects.count(), 1)

    def test_group_success_and_replay(self):
        response = self.group()
        self.assertEqual(response.status_code, 201, response.data)

        payment_id = response.data['payment']['id']

        result = self.simulate(payment_id, 'success')
        self.assertEqual(result.data['status'], 'succeeded')

        self.simulate(payment_id, 'success')

        self.first.refresh_from_db()
        self.second.refresh_from_db()

        self.assertEqual(self.first.status, 'paid')
        self.assertEqual(self.second.status, 'paid')

        self.assertEqual(
            InventoryMovement.objects.filter(
                kind='consume'
            ).count(),
            2,
        )

        self.assertEqual(
            PaymentTransaction.objects.filter(
                transaction_type='capture'
            ).count(),
            1,
        )

    def test_duplicate_order_rejected(self):
        response = self.group(
            order_ids=[self.first.pk, self.first.pk]
        )

        self.assertIn(response.status_code, [400, 409])
        self.assertEqual(Payment.objects.count(), 0)

    def test_foreign_orders_rejected(self):
        self.client.force_authenticate(self.user(2))

        response = self.group()

        self.assertIn(response.status_code, [404, 409])
        self.assertEqual(Payment.objects.count(), 0)

    def test_individual_payment_blocked_inside_group(self):
        response = self.group()
        self.assertEqual(response.status_code, 201, response.data)

        for order_id in self.ids:
            result = self.client.post(
                ROOT + 'initiate/',
                {
                    'order_id': order_id,
                    'provider': 'mock',
                    'idempotency_key': str(uuid4()),
                },
                format='json',
            )

            self.assertEqual(result.status_code, 409)

        self.assertEqual(Payment.objects.count(), 1)

    def test_group_failure_unlocks_orders(self):
        response = self.group()
        self.assertEqual(response.status_code, 201, response.data)

        result = self.simulate(
            response.data['payment']['id'],
            'failure',
        )

        self.assertEqual(result.data['status'], 'failed')

        self.assertFalse(
            PaymentAllocation.objects.filter(
                is_locked=True
            ).exists()
        )

    def test_historical_group_cannot_cancel_orders(self):
        first = self.group()
        self.assertEqual(first.status_code, 201, first.data)

        self.simulate(
            first.data['payment']['id'],
            'failure',
        )

        second = self.group(idempotency_key=str(uuid4()))
        self.assertEqual(second.status_code, 201, second.data)

        result = self.client.post(
            ROOT + f"groups/{first.data['id']}/cancel/",
            {},
            format='json',
        )

        self.assertEqual(result.status_code, 409)

        self.first.refresh_from_db()
        self.second.refresh_from_db()

        self.assertEqual(self.first.status, 'pending_payment')
        self.assertEqual(self.second.status, 'pending_payment')

    def test_group_cancel_releases_inventory(self):
        response = self.group()
        self.assertEqual(response.status_code, 201, response.data)

        result = self.client.post(
            ROOT + f"groups/{response.data['id']}/cancel/",
            {},
            format='json',
        )

        self.assertEqual(result.status_code, 200, result.data)

        self.first.refresh_from_db()
        self.second.refresh_from_db()

        self.assertEqual(self.first.status, 'cancelled')
        self.assertEqual(self.second.status, 'cancelled')

        self.assertEqual(
            InventoryMovement.objects.filter(
                kind='release'
            ).count(),
            2,
        )

    def test_expired_reservation_rejects_group(self):
        now = timezone.now()

        self.first.reservations.update(
            reserved_at=now-timedelta(minutes=10),
            expires_at=now-timedelta(seconds=1),
        )

        response = self.group()

        self.assertEqual(response.status_code, 409)
        self.assertEqual(Payment.objects.count(), 0)

    def test_invalid_amount_does_not_consume_inventory(self):
        response = self.group()
        self.assertEqual(response.status_code, 201, response.data)

        result = self.simulate(
            response.data['payment']['id'],
            'invalid_amount',
        )

        self.assertEqual(
            result.data['status'],
            'requires_review',
        )

        self.assertFalse(
            InventoryMovement.objects.filter(
                kind='consume'
            ).exists()
        )
