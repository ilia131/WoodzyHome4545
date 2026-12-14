from datetime import timedelta, timezone as dt_timezone
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import quote

from django.conf import settings
from django.db.models import F
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from django.utils.cache import add_never_cache_headers

from orders.models import Order
from products.torob import authorized


def iso_utc(value):
    if timezone.is_naive(value):
        value = timezone.make_aware(value, timezone=dt_timezone.utc)
    return value.astimezone(dt_timezone.utc).isoformat().replace("+00:00", "Z")


def toman(amount, currency):
    value = Decimal(amount)
    if currency == "IRR":
        value /= Decimal("10")
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


class TorobOrders(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "torob_orders"

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        add_never_cache_headers(response)
        return response

    def get(self, request):
        if not settings.TOROB_ORDER_TRACKING_ENABLED:
            return Response({"success": False, "error": "Order tracking is disabled"}, status=403)

        if not authorized(request):
            return Response({"success": False, "error": "Invalid Torob token"}, status=401)

        raw_gt = request.query_params.get("purchase_timestamp_gt")
        if not raw_gt:
            return Response({"success": False, "error": "purchase_timestamp_gt is required"}, status=400)

        timestamp = parse_datetime(raw_gt)
        if timestamp is None or timezone.is_naive(timestamp):
            return Response({"success": False, "error": "Invalid ISO-8601 timestamp"}, status=400)

        raw_limit = request.query_params.get("limit", "1000")
        try:
            limit = int(raw_limit)
        except (TypeError, ValueError):
            return Response({"success": False, "error": "limit must be an integer"}, status=400)

        if not 1 <= limit <= 1000:
            return Response({"success": False, "error": "limit must be between 1 and 1000"}, status=400)

        orders = (
            Order.objects.filter(
                torob_clid__isnull=False,
                torob_clid__gt="",
                status__in=[
                    Order.Status.COMPLETED,
                    Order.Status.CANCELLED,
                ],
                created_at__gt=timestamp,
                torob_clicked_at__lte=F("created_at"),
                torob_clicked_at__gte=F("created_at") - timedelta(days=7),
            )
            .prefetch_related("items")
            .order_by("created_at", "pk")[:limit]
        )

        data = []
        for order in orders:
            snapshot = order.shipping_address_snapshot or {}

            products = [
                {
                    "product_url": (
                        f"{settings.SITE_URL}/products/{quote(item.product_slug, safe='')}"
                    ),
                    "product_price": toman(item.unit_price, order.currency),
                    "quantity": item.quantity,
                }
                for item in order.items.all()
            ]

            data.append({
                "purchase_timestamp": iso_utc(order.created_at),
                "last_updated_timestamp": iso_utc(order.updated_at),
                "torob_clid": order.torob_clid,
                "status": order.status,
                "order_value": toman(
                    order.subtotal - order.discount_amount,
                    order.currency,
                ),
                "shipping_amount": toman(order.shipping_amount, order.currency),
                "phone_number": snapshot.get("recipient_phone", ""),
                "products": products,
            })

        return Response({"success": True, "data": data})
