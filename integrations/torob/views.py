import logging

from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .client import TorobClient, TorobError

logger = logging.getLogger(__name__)


class TorobAdminAPIView(APIView):
    permission_classes = [IsAdminUser]

    def call_torob(self, callback):
        try:
            result = callback(TorobClient())
            return Response(result)

        except TorobError as exc:
            logger.warning(
                "Torob admin request failed (status=%s)",
                exc.status_code,
            )

            response_data = {
                "detail": str(exc),
                "upstream_status": exc.status_code,
            }

            if exc.response is not None:
                response_data["upstream_response"] = exc.response

            return Response(
                response_data,
                status=502,
            )


class TorobShopView(TorobAdminAPIView):
    def get(self, request):
        return self.call_torob(lambda client: client.get_shop())


class TorobProductsView(TorobAdminAPIView):
    def post(self, request):
        if not isinstance(request.data, dict):
            return Response(
                {"detail": "A JSON object is required."},
                status=400,
            )

        return self.call_torob(
            lambda client: client.list_products(payload=request.data)
        )


class TorobActivateProductsView(TorobAdminAPIView):
    def post(self, request):
        if not isinstance(request.data, dict):
            return Response(
                {"detail": "A JSON object is required."},
                status=400,
            )

        return self.call_torob(
            lambda client: client.activate_products(payload=request.data)
        )


class TorobDeactivateProductsView(TorobAdminAPIView):
    def post(self, request):
        if not isinstance(request.data, dict):
            return Response(
                {"detail": "A JSON object is required."},
                status=400,
            )

        return self.call_torob(
            lambda client: client.deactivate_products(payload=request.data)
        )


class TorobClicksView(TorobAdminAPIView):
    def get(self, request):
        return self.call_torob(
            lambda client: client.get_clicks(
                params=request.query_params.dict()
            )
        )


class TorobPriceReportsView(TorobAdminAPIView):
    def get(self, request):
        return self.call_torob(
            lambda client: client.get_price_reports(
                params=request.query_params.dict()
            )
        )


class TorobAnswerPriceReportView(TorobAdminAPIView):
    def post(self, request):
        if not isinstance(request.data, dict):
            return Response(
                {"detail": "A JSON object is required."},
                status=400,
            )

        return self.call_torob(
            lambda client: client.answer_price_report(payload=request.data)
        )
