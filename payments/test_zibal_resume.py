from unittest.mock import patch
from uuid import uuid4

from django.test import override_settings

from .tests import PaymentTests, ROOT
from .models import Payment
from .providers.zibal import ZibalProvider
from .providers.base import InitiationResult
from .tasks import reconcile_payments


@override_settings(
    PAYMENT_MODE='test',
    PAYMENT_PROVIDER_FLAGS={'zibal': True},
    ZIBAL_MERCHANT='unit-test-merchant',
)
class ZibalResumeTests(PaymentTests):

    @patch.object(ZibalProvider, 'initiate_payment')
    @patch.object(ZibalProvider, '_post')
    def test_zibal_resume_after_unpaid_callback(self, post, initiate):
        url = 'https://gateway.zibal.ir/start/123456'
        initiate.return_value = InitiationResult('123456', url)
        post.return_value = {'result': 100, 'status': -1}

        first = self.initiate(provider='zibal')
        self.assertEqual(first.status_code, 201, first.data)

        callback = self.client.get(
            ROOT + 'callback/zibal/',
            {'trackId': '123456', 'success': '0'},
        )
        self.assertEqual(callback.status_code, 302)

        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'pending_payment')

        payment = Payment.objects.get(pk=first.data['id'])
        self.assertEqual(payment.status, 'pending')

        reconcile_payments.run()
        payment.refresh_from_db()
        self.assertEqual(payment.status, 'pending')

        second = self.initiate(
            provider='zibal',
            idempotency_key=str(uuid4()),
        )

        self.assertEqual(second.status_code, 200, second.data)
        self.assertEqual(second.data['id'], first.data['id'])
        self.assertEqual(second.data['payment_url'], url)
        self.assertEqual(
            Payment.objects.filter(order=self.order).count(), 1
        )
        initiate.assert_called_once()
