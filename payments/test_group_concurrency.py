from uuid import uuid4
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.db import connections
from django.test import override_settings

from orders.tests import ConcurrentCommerceCase
from orders.test_checkout import CheckoutTests
from orders.checkout import place_order
from orders.models import CartItem, InventoryMovement

from payments.models import (
    Payment,
    PaymentAllocation,
    PaymentTransaction,
)
from payments.services import (
    initiate,
    callback,
    PaymentConflict,
)
from payments.group_services import initiate_group
from payments.providers.mock import MockPaymentProvider


@override_settings(
    PAYMENT_MODE='test',
    PAYMENT_MOCK_ENABLED=True,
)
class ConcurrentGroupPaymentTests(ConcurrentCommerceCase):

    def setUp(self):
        super().setUp()

        self.product.stock = 2
        self.product.save(update_fields=['stock'])
        self.product.refresh_from_db()

        address = CheckoutTests.make_address(self.user)

        self.ids = []

        for _ in range(2):
            CartItem.objects.create(
                user=self.user,
                product=self.product,
                quantity=1,
            )

            order = place_order(self.user, address.pk)
            self.ids.append(order.pk)

    def race(self, *callbacks):
        barrier = Barrier(len(callbacks), timeout=10)

        def run(fn):
            try:
                barrier.wait()
                return fn()
            finally:
                connections.close_all()

        with ThreadPoolExecutor(
            max_workers=len(callbacks)
        ) as pool:
            return list(pool.map(run, callbacks))

    def create_group(self):
        try:
            payment, created = initiate_group(
                self.user,
                self.ids,
                'mock',
                uuid4(),
            )
            return 'created' if created else 'existing'
        except PaymentConflict:
            return 'conflict'

    def create_individual(self):
        try:
            payment, created = initiate(
                self.user,
                self.ids[0],
                'mock',
                uuid4(),
            )
            return 'created' if created else 'existing'
        except PaymentConflict:
            return 'conflict'

    def test_two_groups_cannot_charge_same_orders(self):
        results = self.race(
            self.create_group,
            self.create_group,
        )

        self.assertEqual(results.count('created'), 1)
        self.assertEqual(Payment.objects.count(), 1)

        self.assertEqual(
            PaymentAllocation.objects.filter(
                is_locked=True
            ).count(),
            2,
        )

    def test_individual_and_group_are_mutually_exclusive(self):
        results = self.race(
            self.create_group,
            self.create_individual,
        )

        self.assertCountEqual(
            results,
            ['created', 'conflict'],
        )

        self.assertEqual(Payment.objects.count(), 1)

    def test_duplicate_group_callbacks_settle_once(self):
        payment, _ = initiate_group(
            self.user,
            self.ids,
            'mock',
            uuid4(),
        )

        payload, signature = MockPaymentProvider().simulate(
            payment.provider_reference,
            'success',
        )

        def verify():
            return callback(
                'mock',
                payload,
                signature,
            ).status

        results = self.race(verify, verify)

        self.assertEqual(
            results,
            ['succeeded', 'succeeded'],
        )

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
