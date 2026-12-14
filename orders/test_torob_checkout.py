import base64
import hashlib
import hmac
import json
import time

from django.test import override_settings

from core.test_catalog import CatalogTestCase
from orders.models import Address, CartItem, Order
from orders.tests import ADDRESS


SECRET = "test-secret-for-torob-attribution-32-bytes"


def make_token(clid):
    payload = {
        "c": clid,
        "t": int(time.time()),
    }
    encoded = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode()
    ).rstrip(b"=").decode()

    signature = hmac.new(
        SECRET.encode(),
        encoded.encode("ascii"),
        hashlib.sha256,
    ).digest()

    signature = base64.urlsafe_b64encode(signature).rstrip(b"=").decode()
    return f"{encoded}.{signature}"


@override_settings(TOROB_ATTRIBUTION_SECRET=SECRET)
class TorobCheckoutTests(CatalogTestCase):

    def setUp(self):
        super().setUp()
        self.customer = self.user()
        self.client.force_authenticate(self.customer)
        self.address = Address.objects.create(
            user=self.customer,
            **{
                **ADDRESS,
                "recipient_phone": "+989121234567",
                "postal_code": "1234567890",
            },
        )

    def create_cart(self):
        CartItem.objects.create(
            user=self.customer,
            product=self.product,
            quantity=1,
        )

    def checkout(self, token=None, extra=None):
        headers = {}
        if token:
            headers["HTTP_X_WOODZY_TOROB_ATTRIBUTION"] = token

        payload = {"address_id": self.address.pk}
        if extra:
            payload.update(extra)

        return self.client.post(
            "/api/v1/orders/",
            payload,
            format="json",
            **headers,
        )

    def test_valid_header_attribution_is_saved_on_order(self):
        self.create_cart()
        response = self.checkout(make_token("torob_click_123"))

        self.assertEqual(response.status_code, 201, response.data)

        order = Order.objects.get()
        self.assertEqual(order.torob_clid, "torob_click_123")
        self.assertIsNotNone(order.torob_clicked_at)

    def test_invalid_header_does_not_create_attribution(self):
        self.create_cart()
        response = self.checkout("invalid.token")

        self.assertEqual(response.status_code, 201, response.data)
        order = Order.objects.get()
        self.assertIsNone(order.torob_clid)
        self.assertIsNone(order.torob_clicked_at)

    def test_client_json_cannot_forge_attribution(self):
        self.create_cart()
        response = self.checkout(
            extra={"torob_clid": "forged_click", "torob_clicked_at": "2026-01-01T00:00:00Z"}
        )

        self.assertEqual(response.status_code, 400, response.data)
        self.assertFalse(Order.objects.exists())
