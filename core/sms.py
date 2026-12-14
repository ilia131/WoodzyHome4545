"""SMS delivery for one-time login codes. Backends: disabled, console (DEBUG only), kavenegar."""
import json
import logging
from urllib.error import URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

from django.conf import settings
from rest_framework.exceptions import APIException

logger = logging.getLogger(__name__)


class SmsUnavailable(APIException):
    status_code = 503
    default_detail = 'SMS delivery is unavailable.'


def require_sms():
    if settings.SMS_BACKEND == 'disabled':
        raise SmsUnavailable()
    if settings.SMS_BACKEND == 'kavenegar' and not (settings.KAVENEGAR_API_KEY and settings.KAVENEGAR_OTP_TEMPLATE):
        raise SmsUnavailable()


def local_number(phone):
    """+989121234567 → 09121234567 (the format Iranian SMS gateways expect)."""
    return '0' + phone[3:] if phone.startswith('+98') else phone


def send_login_code(phone, code):
    """Return True when the gateway accepted the message."""
    backend = settings.SMS_BACKEND
    if backend == 'console':
        logger.warning('Development SMS to %s: login code %s', phone, code)
        return True
    if backend == 'kavenegar':
        url = (f'https://api.kavenegar.com/v1/{quote(settings.KAVENEGAR_API_KEY, safe="")}/verify/lookup.json?'
               + urlencode({'receptor': local_number(phone), 'token': code, 'template': settings.KAVENEGAR_OTP_TEMPLATE}))
        try:
            with urlopen(Request(url, method='GET'), timeout=10) as response:
                body = json.loads(response.read().decode('utf-8') or '{}')
            return body.get('return', {}).get('status') == 200
        except (URLError, OSError, ValueError):
            logger.warning('The SMS gateway did not accept a login code.')
            return False
    return False
