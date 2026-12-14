import base64
import hashlib
import hmac
import json
import time
from datetime import datetime, timezone
from unittest.mock import patch

from django.test import SimpleTestCase, override_settings

from orders.torob_attribution import verify_attribution_token


SECRET = "test-secret-for-torob-attribution-32-bytes"


def make_token(clid="test_clid_123", timestamp=None, secret=SECRET):
    payload = {
        "c": clid,
        "t": int(time.time()) if timestamp is None else timestamp,
    }
    encoded = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode()
    ).rstrip(b"=").decode()

    signature = hmac.new(
        secret.encode(),
        encoded.encode("ascii"),
        hashlib.sha256,
    ).digest()

    signature_encoded = base64.urlsafe_b64encode(
        signature
    ).rstrip(b"=").decode()

    return f"{encoded}.{signature_encoded}"


@override_settings(TOROB_ATTRIBUTION_SECRET=SECRET)
class TorobAttributionTests(SimpleTestCase):

    def test_valid_token_is_accepted(self):
        now = int(time.time())
        result = verify_attribution_token(make_token(timestamp=now))

        self.assertIsNotNone(result)
        self.assertEqual(result["torob_clid"], "test_clid_123")
        self.assertEqual(
            int(result["torob_clicked_at"].timestamp()),
            now,
        )

    def test_tampered_signature_is_rejected(self):
        token = make_token()
        payload, signature = token.split(".")
        tampered = payload + "." + ("A" if signature[0] != "A" else "B") + signature[1:]

        self.assertIsNone(verify_attribution_token(tampered))

    def test_wrong_secret_is_rejected(self):
        self.assertIsNone(
            verify_attribution_token(
                make_token(secret="another-secret-that-is-long-enough")
            )
        )

    def test_expired_token_is_rejected(self):
        old_timestamp = int(time.time()) - (7 * 24 * 60 * 60) - 1
        self.assertIsNone(
            verify_attribution_token(make_token(timestamp=old_timestamp))
        )

    def test_future_timestamp_is_rejected(self):
        future_timestamp = int(time.time()) + 301
        self.assertIsNone(
            verify_attribution_token(make_token(timestamp=future_timestamp))
        )

    def test_invalid_clid_is_rejected(self):
        self.assertIsNone(
            verify_attribution_token(make_token(clid="invalid clid!"))
        )

    def test_missing_secret_rejects_token(self):
        with override_settings(TOROB_ATTRIBUTION_SECRET=""):
            self.assertIsNone(verify_attribution_token(make_token()))

    def test_malformed_tokens_are_rejected(self):
        for token in ("", "invalid", "a.b", "x" * 2049):
            with self.subTest(token=token[:20]):
                self.assertIsNone(verify_attribution_token(token))
