from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

from django.test import SimpleTestCase, override_settings

from .providers.base import ProviderRejected
from .providers.zibal import ZibalProvider


@override_settings(
    ZIBAL_MERCHANT='test-merchant',
    PAYMENT_INITIATION_TIMEOUT=10,
    PAYMENT_VERIFICATION_TIMEOUT=10,
)
class ZibalProviderTests(SimpleTestCase):

    def setUp(self):
        self.provider = ZibalProvider()
        self.merchant_id = uuid4()
        self.payment = SimpleNamespace(
            amount=Decimal('80000'),
            currency='IRR',
            order_id=42,
            merchant_id=self.merchant_id,
        )

    @patch.object(ZibalProvider, '_post')
    def test_initiation_returns_gateway_url(self, post):
        post.return_value = {'result': 100, 'trackId': 123456}

        result = self.provider.initiate_payment(self.payment)

        self.assertEqual(result.reference, '123456')
        self.assertEqual(result.url, 'https://gateway.zibal.ir/start/123456')
        sent = post.call_args.args[1]
        self.assertEqual(sent['amount'], 80000)
        self.assertEqual(sent['merchant'], 'test-merchant')
        self.assertEqual(sent['orderId'], str(self.merchant_id))
        self.assertEqual(
            sent['callbackUrl'],
            'https://api.woodzyhome.ir/api/v1/payments/callback/zibal/',
        )

    def test_rejects_non_irr_currency(self):
        self.payment.currency = 'USD'
        with self.assertRaises(ProviderRejected):
            self.provider.initiate_payment(self.payment)

    def test_rejects_fractional_rial_amount(self):
        self.payment.amount = Decimal('80000.50')
        with self.assertRaises(ProviderRejected):
            self.provider.initiate_payment(self.payment)

    @patch.object(ZibalProvider, '_post')
    def test_verify_success_result_100(self, post):
        post.return_value = {
            'result': 100,
            'status': 1,
            'orderId': str(self.merchant_id),
            'amount': 80000,
            'refNumber': 'REF-100',
        }

        result = self.provider.verify_payment('123456')

        self.assertEqual(result.reference, '123456')
        self.assertEqual(result.merchant_id, self.merchant_id)
        self.assertEqual(result.amount, Decimal('80000'))
        self.assertEqual(result.currency, 'IRR')
        self.assertEqual(result.status, 'succeeded')
        self.assertEqual(result.transaction_id, 'REF-100')
        self.assertEqual(post.call_count, 1)
        self.assertEqual(post.call_args.args[0], 'verify')

    @patch.object(ZibalProvider, '_post')
    def test_verify_already_verified_201_uses_inquiry(self, post):
        post.side_effect = [
            {'result': 201},
            {
                'result': 100,
                'status': 1,
                'orderId': str(self.merchant_id),
                'amount': 80000,
                'refNumber': 'REF-201',
            },
        ]

        result = self.provider.verify_payment('123456')

        self.assertEqual(result.status, 'succeeded')
        self.assertEqual(result.transaction_id, 'REF-201')
        self.assertEqual(post.call_count, 2)
        self.assertEqual(post.call_args_list[0].args[0], 'verify')
        self.assertEqual(post.call_args_list[1].args[0], 'inquiry')

    @patch.object(ZibalProvider, '_post')
    def test_inquiry_must_confirm_paid_status(self, post):
        post.side_effect = [
            {'result': 201},
            {
                'result': 100,
                'status': 2,
                'orderId': str(self.merchant_id),
                'amount': 80000,
                'refNumber': 'REF-201',
            },
        ]

        with self.assertRaises(ProviderRejected):
            self.provider.verify_payment('123456')

    @patch.object(ZibalProvider, '_post')
    def test_rejects_failed_verification(self, post):
        post.return_value = {'result': 202}

        with self.assertRaises(ProviderRejected):
            self.provider.verify_payment('123456')

    @patch.object(ZibalProvider, '_post')
    def test_rejects_invalid_order_id(self, post):
        post.return_value = {
            'result': 100,
            'status': 1,
            'orderId': 'not-a-uuid',
            'amount': 80000,
            'refNumber': 'REF-100',
        }

        with self.assertRaises(Exception):
            self.provider.verify_payment('123456')

    def test_callback_requires_numeric_track_id(self):
        with self.assertRaises(ProviderRejected):
            self.provider.process_callback({'trackId': 'invalid'}, '')

    def test_callback_event_id_is_deterministic(self):
        first = self.provider.process_callback({'trackId': '123456'}, '')
        second = self.provider.process_callback({'trackId': '123456'}, '')

        self.assertEqual(first, second)
        self.assertEqual(first[1], '123456')
