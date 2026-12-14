from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch
from uuid import uuid4
from urllib.parse import quote

from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone

from core.test_catalog import CatalogTestCase
from orders.models import Address, Order, OrderItem


TOROB_URL = "/torob/v1/orders"


@override_settings(TOROB_ORDER_TRACKING_ENABLED=True)
class TorobOrderTrackingTests(CatalogTestCase):
    def setUp(self):
        super().setUp()
        cache.clear()
        self.customer = self.user()
        self.address = Address.objects.create(
            user=self.customer,
            recipient_name="Test Customer",
            recipient_phone="+989121234567",
            province="تهران",
            city="تهران",
            address_line="Test address",
            postal_code="1234567890",
        )

    def create_order(
        self,
        *,
        status=Order.Status.COMPLETED,
        clid="torob-click-123",
        clicked_days_ago=1,
        created_days_ago=0,
        currency="IRR",
        subtotal="10000.00",
        discount="1500.00",
        shipping="2000.00",
    ):
        now = timezone.now()
        created_at = now - timedelta(days=created_days_ago)

        order = Order.objects.create(
            user=self.customer,
            shipping_address=self.address,
            order_number=uuid4().hex,
            torob_clid=clid,
            torob_clicked_at=(
                created_at - timedelta(days=clicked_days_ago)
                if clicked_days_ago is not None else None
            ),
            shipping_address_snapshot={
                "recipient_phone": "+989121234567",
            },
            status=status,
            currency=currency,
            subtotal=Decimal(subtotal),
            discount_amount=Decimal(discount),
            shipping_amount=Decimal(shipping),
            total_amount=(
                Decimal(subtotal) - Decimal(discount) + Decimal(shipping)
            ),
        )

        Order.objects.filter(pk=order.pk).update(created_at=created_at)
        order.refresh_from_db()

        OrderItem.objects.create(
            order=order,
            product=self.product,
            product_title=self.product.title,
            product_slug=self.product.slug,
            product_sku=self.product.sku,
            unit_price=Decimal("1255.00"),
            quantity=2,
            line_total=Decimal("2510.00"),
        )
        return order

    def request_orders(self, params=None):
        return self.client.get(
            TOROB_URL,
            params if params is not None else {"purchase_timestamp_gt": "2020-01-01T00:00:00Z"},
            HTTP_X_TOROB_TOKEN="test-token",
            HTTP_X_TOROB_TOKEN_VERSION="1",
        )

    @patch("orders.torob_api.authorized", return_value=True)
    def test_completed_and_cancelled_orders_are_reported(self, mocked_auth):
        completed = self.create_order(status=Order.Status.COMPLETED)
        cancelled = self.create_order(
            status=Order.Status.CANCELLED,
            clid="torob-click-456",
        )

        for status in (
            Order.Status.PENDING_PAYMENT,
            Order.Status.PAID,
            Order.Status.PROCESSING,
            Order.Status.EXPIRED,
            Order.Status.PAYMENT_REVIEW,
        ):
            self.create_order(status=status, clid=f"excluded-{status}")

        response = self.request_orders()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {row["torob_clid"] for row in response.data["data"]},
            {completed.torob_clid, cancelled.torob_clid},
        )
        self.assertEqual(
            {row["status"] for row in response.data["data"]},
            {"completed", "cancelled"},
        )
        self.assertIn("no-store", response["Cache-Control"])

    @patch("orders.torob_api.authorized", return_value=True)
    def test_missing_or_invalid_attribution_is_excluded(self, mocked_auth):
        self.create_order(clid=None)
        self.create_order(clid="", clicked_days_ago=1)
        self.create_order(clid="too-old", clicked_days_ago=8)
        self.create_order(clid="future-click", clicked_days_ago=-1)
        valid = self.create_order(clid="valid-click", clicked_days_ago=7)

        response = self.request_orders()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [row["torob_clid"] for row in response.data["data"]],
            [valid.torob_clid],
        )

    @patch("orders.torob_api.authorized", return_value=True)
    def test_timestamp_filter_and_limit(self, mocked_auth):
        first = self.create_order(clid="first", created_days_ago=3)
        second = self.create_order(clid="second", created_days_ago=2)
        third = self.create_order(clid="third", created_days_ago=1)

        response = self.request_orders({
            "purchase_timestamp_gt": (
                (timezone.now() - timedelta(days=2, hours=12))
                .isoformat()
            ),
            "limit": "1",
        })

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["data"]), 1)
        self.assertEqual(response.data["data"][0]["torob_clid"], second.torob_clid)

    @patch("orders.torob_api.authorized", return_value=True)
    def test_amounts_are_converted_from_rial_to_toman(self, mocked_auth):
        self.create_order()
        response = self.request_orders()

        self.assertEqual(response.status_code, 200)
        row = response.data["data"][0]
        self.assertEqual(row["order_value"], 850)
        self.assertEqual(row["shipping_amount"], 200)
        self.assertEqual(row["products"][0]["product_price"], 126)
        self.assertEqual(row["products"][0]["quantity"], 2)

    @patch("orders.torob_api.authorized", return_value=True)
    def test_timestamps_and_product_url(self, mocked_auth):
        order = self.create_order()
        response = self.request_orders()

        row = response.data["data"][0]
        self.assertTrue(row["purchase_timestamp"].endswith("Z"))
        self.assertTrue(row["last_updated_timestamp"].endswith("Z"))
        self.assertEqual(
            row["products"][0]["product_url"],
            f"https://store.example/products/{quote(self.product.slug, safe='')}",
        )
        self.assertEqual(row["phone_number"], "+989121234567")

    @override_settings(TOROB_ORDER_TRACKING_ENABLED=False)
    @patch("orders.torob_api.authorized")
    def test_disabled_feature_returns_403_without_auth_check(self, mocked_auth):
        response = self.request_orders()
        self.assertEqual(response.status_code, 403)
        mocked_auth.assert_not_called()

    @patch("orders.torob_api.authorized", return_value=False)
    def test_invalid_torob_token_returns_401(self, mocked_auth):
        response = self.request_orders()
        self.assertEqual(response.status_code, 401)

    @patch("orders.torob_api.authorized", return_value=True)
    def test_invalid_query_parameters_are_rejected(self, mocked_auth):
        cases = [
            ({}, 400),
            ({"purchase_timestamp_gt": "not-a-date"}, 400),
            ({"purchase_timestamp_gt": "2025-01-01T00:00:00"}, 400),
            ({"purchase_timestamp_gt": "2025-01-01T00:00:00Z", "limit": "abc"}, 400),
            ({"purchase_timestamp_gt": "2025-01-01T00:00:00Z", "limit": "0"}, 400),
            ({"purchase_timestamp_gt": "2025-01-01T00:00:00Z", "limit": "1001"}, 400),
        ]

        for params, expected_status in cases:
            with self.subTest(params=params):
                response = self.request_orders(params)
                self.assertEqual(response.status_code, expected_status)
