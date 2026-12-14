from django.contrib import admin

from core.native_admin import AuditedAdmin
from .models import ShippingRate


@admin.register(ShippingRate)
class ShippingRateAdmin(AuditedAdmin):
    list_display = ('name', 'province', 'city', 'amount', 'free_over', 'is_active')
    list_filter = ('is_active', 'province')
    search_fields = ('name', 'province', 'city')
