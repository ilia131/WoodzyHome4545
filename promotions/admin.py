from django.contrib import admin

from core.native_admin import AuditedAdmin
from .models import Campaign, Coupon, CouponRedemption


@admin.register(Coupon)
class CouponAdmin(AuditedAdmin):
    list_display = ('code', 'kind', 'value', 'min_subtotal', 'usage_limit', 'per_user_limit', 'starts_at', 'ends_at', 'is_active')
    list_filter = ('is_active', 'kind')
    search_fields = ('code', 'description')


@admin.register(CouponRedemption)
class CouponRedemptionAdmin(admin.ModelAdmin):
    list_display = ('coupon', 'order', 'user', 'amount', 'created_at')
    list_select_related = ('coupon', 'order', 'user')
    search_fields = ('coupon__code', 'order__order_number')
    readonly_fields = ('coupon', 'order', 'user', 'amount', 'created_at')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(Campaign)
class CampaignAdmin(AuditedAdmin):
    list_display = ('title', 'starts_at', 'ends_at', 'is_active')
    list_filter = ('is_active',)
    filter_horizontal = ('products',)
