from unittest.mock import patch

from django.test import SimpleTestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .views import TorobShopView, TorobProductsView


class FakeUser:
    pk = 1
    is_authenticated = True
    is_active = True

    def __init__(self, is_staff=False):
        self.is_staff = is_staff


class TorobAdminAPITests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()

    def test_shop_rejects_anonymous_user(self):
        request = self.factory.get("/api/v1/admin/integrations/torob/shop/")
        response = TorobShopView.as_view()(request)
        self.assertEqual(response.status_code, 401)

    def test_shop_rejects_non_staff_user(self):
        request = self.factory.get("/api/v1/admin/integrations/torob/shop/")
        force_authenticate(request, user=FakeUser(is_staff=False))
        response = TorobShopView.as_view()(request)
        self.assertEqual(response.status_code, 403)

    @patch("integrations.torob.views.TorobClient")
    def test_staff_can_read_shop(self, client_class):
        client_class.return_value.get_shop.return_value = {
            "domain": "woodzyhome.ir",
            "shop_status": "blocked",
        }

        request = self.factory.get("/api/v1/admin/integrations/torob/shop/")
        force_authenticate(request, user=FakeUser(is_staff=True))
        response = TorobShopView.as_view()(request)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["shop_status"], "blocked")
        client_class.return_value.get_shop.assert_called_once_with()

    @patch("integrations.torob.views.TorobClient")
    def test_staff_can_submit_product_query(self, client_class):
        client_class.return_value.list_products.return_value = {
            "results": [],
            "next": None,
        }

        payload = {"status": "active"}
        request = self.factory.post(
            "/api/v1/admin/integrations/torob/products/",
            payload,
            format="json",
        )
        force_authenticate(request, user=FakeUser(is_staff=True))
        response = TorobProductsView.as_view()(request)

        self.assertEqual(response.status_code, 200)
        client_class.return_value.list_products.assert_called_once_with(
            payload=payload
        )

    def test_products_reject_non_object_payload(self):
        request = self.factory.post(
            "/api/v1/admin/integrations/torob/products/",
            ["invalid"],
            format="json",
        )
        force_authenticate(request, user=FakeUser(is_staff=True))
        response = TorobProductsView.as_view()(request)

        self.assertEqual(response.status_code, 400)
