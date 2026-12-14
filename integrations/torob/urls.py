from django.urls import path

from .views import (
    TorobActivateProductsView,
    TorobAnswerPriceReportView,
    TorobClicksView,
    TorobDeactivateProductsView,
    TorobPriceReportsView,
    TorobProductsView,
    TorobShopView,
)

app_name = "torob"

urlpatterns = [
    path("shop/", TorobShopView.as_view(), name="shop"),
    path("products/", TorobProductsView.as_view(), name="products"),
    path("products/activate/", TorobActivateProductsView.as_view(), name="activate-products"),
    path("products/deactivate/", TorobDeactivateProductsView.as_view(), name="deactivate-products"),
    path("clicks/", TorobClicksView.as_view(), name="clicks"),
    path("price-reports/", TorobPriceReportsView.as_view(), name="price-reports"),
    path("price-reports/answer/", TorobAnswerPriceReportView.as_view(), name="answer-price-report"),
]
