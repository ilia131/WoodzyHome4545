from django.contrib import admin

from core.native_admin import AuditedAdmin
from .models import CustomOrderAttachment, CustomOrderRequest


class AttachmentInline(admin.TabularInline):
    model = CustomOrderAttachment
    extra = 0
    readonly_fields = ('image', 'created_at')


@admin.register(CustomOrderRequest)
class CustomOrderRequestAdmin(AuditedAdmin):
    list_display = ('id', 'name', 'phone', 'product_type', 'wood', 'stage', 'created_at')
    list_filter = ('stage', 'wood')
    search_fields = ('name', 'phone', 'email', 'description')
    readonly_fields = ('user', 'created_at', 'updated_at')
    inlines = [AttachmentInline]
