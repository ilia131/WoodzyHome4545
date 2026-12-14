import base64
import hashlib
import hmac
import json
import re
import time

from django.conf import settings


MAX_AGE_SECONDS = 7 * 24 * 60 * 60
MAX_FUTURE_SECONDS = 300
CLID_PATTERN = re.compile(r'^[A-Za-z0-9_-]{1,255}$')


def _decode_base64url(value):
    if not isinstance(value, str) or not re.fullmatch(r'[A-Za-z0-9_-]+', value):
        raise ValueError('Invalid token encoding')
    return base64.urlsafe_b64decode(value + '=' * (-len(value) % 4))


def verify_attribution_token(token):
    secret = getattr(settings, 'TOROB_ATTRIBUTION_SECRET', '')
    if not secret or not isinstance(token, str) or len(token) > 2048:
        return None

    try:
        payload_part, signature_part = token.split('.', 1)
        supplied_signature = _decode_base64url(signature_part)

        expected_signature = hmac.new(
            secret.encode('utf-8'),
            payload_part.encode('ascii'),
            hashlib.sha256,
        ).digest()

        if not hmac.compare_digest(supplied_signature, expected_signature):
            return None

        if len(supplied_signature) != hashlib.sha256().digest_size:
            return None

        payload = json.loads(_decode_base64url(payload_part))
        if not isinstance(payload, dict):
            return None

        clid = payload.get('c')
        clicked_at = payload.get('t')
        now = int(time.time())

        if not isinstance(clid, str) or not CLID_PATTERN.fullmatch(clid):
            return None
        if isinstance(clicked_at, bool) or not isinstance(clicked_at, int):
            return None
        if clicked_at > now + MAX_FUTURE_SECONDS:
            return None
        if now - clicked_at > MAX_AGE_SECONDS:
            return None

        from datetime import datetime, timezone
        return {
            'torob_clid': clid,
            'torob_clicked_at': datetime.fromtimestamp(clicked_at, tz=timezone.utc),
        }
    except (ValueError, TypeError, KeyError, OverflowError, UnicodeDecodeError, json.JSONDecodeError):
        return None
