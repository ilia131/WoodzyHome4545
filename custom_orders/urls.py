from django.urls import path

from .api import CustomOrders

urlpatterns = [path('', CustomOrders.as_view(), name='custom-orders')]
