import json
import urllib.error
import urllib.request
from decimal import Decimal
from uuid import UUID

from django.conf import settings

from .base import (
    BasePaymentProvider,
    InitiationResult,
    VerifiedResult,
    ProviderUnavailable,
    ProviderRejected,
)


class ZibalProvider(BasePaymentProvider):
    API = 'https://gateway.zibal.ir/v1'
    START = 'https://gateway.zibal.ir/start/'

    def __init__(self):
        self.merchant = getattr(settings, 'ZIBAL_MERCHANT', '')
        if not self.merchant or self.merchant == 'zibal':
            raise ProviderRejected('Zibal merchant is not configured.')

    def _post(self, endpoint, data, timeout):
        body = json.dumps(data).encode('utf-8')
        request = urllib.request.Request(
            f'{self.API}/{endpoint}',
            data=body,
            headers={'Content-Type': 'application/json'},
            method='POST',
        )
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                result = json.loads(response.read().decode('utf-8'))
        except (urllib.error.URLError, TimeoutError, OSError):
            raise ProviderUnavailable()
        except (ValueError, UnicodeDecodeError):
            raise ProviderUnavailable()

        if not isinstance(result, dict):
            raise ProviderUnavailable()
        return result

    def initiate_payment(self, payment):
        amount = Decimal(payment.amount)
        if payment.currency.upper() != 'IRR' or amount != amount.to_integral_value():
            raise ProviderRejected('Zibal requires an integer amount in IRR.')

        callback_url = getattr(
            settings,
            'ZIBAL_CALLBACK_URL',
            'https://api.woodzyhome.ir/api/v1/payments/callback/zibal/',
        )

        result = self._post('request', {
            'merchant': self.merchant,
            'amount': int(amount),
            'callbackUrl': callback_url,
            'description': f'پرداخت سفارش {payment.order_id}',
            'orderId': str(payment.merchant_id),
        }, settings.PAYMENT_INITIATION_TIMEOUT)

        code = result.get('result')

        if code in {102, 103, 104, 105, 106, 107, 108,
                    109, 110, 111, 112, 113, 114, 115}:
            raise ProviderRejected(
                f'Zibal rejected payment initiation: {code}'
            )

        if code != 100 or not result.get('trackId'):
            raise ProviderUnavailable()

        track_id = str(result['trackId'])
        if not track_id.isdigit():
            raise ProviderUnavailable()

        return InitiationResult(
            reference=track_id,
            url=f'{self.START}{track_id}',
        )

    def verify_payment(self, reference):
        if not str(reference).isdigit():
            raise ProviderRejected('Invalid Zibal reference.')

        data = {
            'merchant': self.merchant,
            'trackId': int(reference),
        }

        result = self._post(
            'verify', data, settings.PAYMENT_VERIFICATION_TIMEOUT
        )
        code = result.get('result')

        if code == 201:
            result = self._post(
                'inquiry', data, settings.PAYMENT_VERIFICATION_TIMEOUT
            )
            if result.get('result') != 100:
                raise ProviderUnavailable()

        elif code != 100:
            if code in (202, 203):
                raise ProviderRejected('Zibal payment was not successful.')
            raise ProviderUnavailable()

        # Inquiry result=100 only means the inquiry succeeded.
        # The payment itself must have status=1 (paid and verified).
        if result.get('status') != 1:
            if result.get('status') in (2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12):
                raise ProviderRejected('Zibal payment is not verified.')
            raise ProviderUnavailable()

        try:
            merchant_id = UUID(str(result.get('orderId')))
            amount = Decimal(str(result.get('amount')))
            transaction_id = str(result.get('refNumber') or '')
        except (ValueError, TypeError):
            raise ProviderUnavailable()

        if not transaction_id:
            raise ProviderUnavailable()

        return VerifiedResult(
            reference=str(reference),
            merchant_id=merchant_id,
            amount=amount,
            currency='IRR',
            status='succeeded',
            transaction_id=transaction_id,
        )

    def process_callback(self, payload, signature):
        track_id = str(payload.get('trackId', ''))
        if not track_id.isdigit():
            raise ProviderRejected('Invalid Zibal callback.')

        # Callback parameters are untrusted; payment is settled only after server verification.
        from uuid import NAMESPACE_URL, uuid5
        event_id = str(uuid5(NAMESPACE_URL, f'zibal:{track_id}'))
        return event_id, track_id

    def get_payment_status(self, payment):
        if not payment.provider_reference:
            return None

        reference = str(payment.provider_reference)

        if not reference.isdigit():
            raise ProviderRejected('Invalid Zibal reference.')

        result = self._post(
            'inquiry',
            {
                'merchant': self.merchant,
                'trackId': int(reference),
            },
            settings.PAYMENT_VERIFICATION_TIMEOUT,
        )

        if result.get('result') != 100:
            raise ProviderUnavailable()

        status = result.get('status')

        if status == -1:
            return None

        if status in (1, 2):
            return self.verify_payment(reference)

        raise ProviderUnavailable()
