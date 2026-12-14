from collections.abc import Mapping

import re
import unicodedata

from django.conf import settings
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from accounts.models import normalize_phone
from .models import Address, CartItem, Order, OrderItem


class AddressSerializer(serializers.ModelSerializer):
    recipient_phone = serializers.CharField(max_length=32)
    postal_code = serializers.CharField(max_length=24)

    class Meta:
        model = Address
        fields = ('id', 'label', 'recipient_name', 'recipient_phone', 'province', 'city', 'address_line',
                  'postal_code', 'is_default', 'created_at', 'updated_at')
        read_only_fields = ('created_at', 'updated_at')

    def validate_recipient_phone(self, value):
        phone = normalize_phone(value)
        if not phone.startswith('+98'):
            raise serializers.ValidationError('شماره موبایل ایران را وارد کنید.')
        return phone

    def validate_postal_code(self, value):
        digits = ''.join(str(unicodedata.decimal(char)) if char.isdecimal() else char for char in value)
        digits = re.sub(r'[\s-]', '', digits)
        if not re.fullmatch(r'[0-9]{10}', digits):
            raise serializers.ValidationError('کد پستی باید ۱۰ رقم باشد.')
        return digits


class CartQuantitySerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=2147483647)


class CartItemWriteSerializer(CartQuantitySerializer):
    product_id = serializers.IntegerField(min_value=1, max_value=9223372036854775807)


class CartAdditionSerializer(CartItemWriteSerializer):
    key = serializers.UUIDField()


class CartItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField()
    product_title = serializers.CharField(allow_null=True, read_only=True)
    product_slug = serializers.CharField(allow_null=True, read_only=True)
    product_main_image = serializers.ImageField(allow_null=True, read_only=True)
    unit_price = serializers.DecimalField(max_digits=16, decimal_places=2, allow_null=True, read_only=True)
    line_total = serializers.DecimalField(max_digits=26, decimal_places=2, allow_null=True, read_only=True)
    currency = serializers.SerializerMethodField()
    availability = serializers.ChoiceField(choices=('available', 'insufficient_stock', 'out_of_stock', 'not_visible'),
                                          read_only=True)

    class Meta:
        model = CartItem
        fields = ('id', 'product_id', 'product_title', 'product_slug', 'product_main_image', 'quantity', 'unit_price',
                  'line_total', 'currency', 'availability', 'created_at', 'updated_at')

    def get_currency(self, item) -> str:
        return settings.CURRENCY


class CartSummarySerializer(serializers.Serializer):
    quantity = serializers.IntegerField()
    available_item_count = serializers.IntegerField()
    subtotal = serializers.DecimalField(max_digits=32, decimal_places=2)
    currency = serializers.CharField()


class CommerceErrorSerializer(serializers.Serializer):
    detail = serializers.CharField()


class CheckoutSerializer(serializers.Serializer):
    address_id = serializers.IntegerField(min_value=1, max_value=9223372036854775807)

    checkout_key = serializers.UUIDField(required=False)
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True)
    coupon_code = serializers.CharField(max_length=32, required=False, allow_blank=True)

    def to_internal_value(self, data):

        if isinstance(data, Mapping) and set(data) - {'address_id', 'checkout_key', 'notes', 'coupon_code'}:
            raise serializers.ValidationError({'non_field_errors': ['Unexpected checkout fields.']})
        return super().to_internal_value(data)


class ShippingSnapshotSerializer(serializers.Serializer):
    recipient_name = serializers.CharField()
    recipient_phone = serializers.CharField()
    province = serializers.CharField()
    city = serializers.CharField()
    address_line = serializers.CharField()
    postal_code = serializers.CharField()


class OrderItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(read_only=True, allow_null=True)

    class Meta:
        model = OrderItem
        fields = ('id', 'product_id', 'product_title', 'product_slug', 'product_sku', 'product_main_image',
                  'unit_price', 'quantity', 'line_total', 'created_at')
        read_only_fields = fields


class TimelineStepSerializer(serializers.Serializer):
    key = serializers.ChoiceField(choices=('placed', 'paid', 'workshop', 'shipped', 'delivered'))
    done = serializers.BooleanField()
    at = serializers.DateTimeField(allow_null=True)


PAID_OR_LATER = ('paid', 'processing', 'completed')
STAGE_ORDER = {'': 0, 'workshop': 1, 'shipped': 2}


class OrderSerializer(serializers.ModelSerializer):
    shipping_address_snapshot = ShippingSnapshotSerializer(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    timeline = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = ('id', 'order_number', 'shipping_address', 'shipping_address_snapshot', 'notes', 'status', 'currency',
                  'subtotal', 'discount_amount', 'shipping_amount', 'total_amount', 'coupon_code', 'fulfillment_stage',
                  'tracking_code', 'timeline', 'items', 'created_at', 'updated_at')
        read_only_fields = fields

    @extend_schema_field(TimelineStepSerializer(many=True))
    def get_timeline(self, order):
        """Customer progress: placed → paid → workshop → shipped → delivered. Empty for cancelled/expired orders."""
        if order.status in ('cancelled', 'expired'):
            return []
        events = list(order.events.all())
        def when(kind, value):
            return next((event.created_at for event in reversed(events) if event.kind == kind and event.value == value), None)
        stage = STAGE_ORDER.get(order.fulfillment_stage, 0)
        delivered = order.status == 'completed'
        return [
            {'key': 'placed', 'done': True, 'at': order.created_at},
            {'key': 'paid', 'done': order.status in PAID_OR_LATER, 'at': None},
            {'key': 'workshop', 'done': delivered or stage >= 1, 'at': when('fulfillment', 'workshop')},
            {'key': 'shipped', 'done': delivered or stage >= 2, 'at': when('fulfillment', 'shipped')},
            {'key': 'delivered', 'done': delivered, 'at': when('status', 'completed')},
        ]


class CouponCheckSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=32)


class QuoteSerializer(serializers.Serializer):
    subtotal = serializers.DecimalField(max_digits=32, decimal_places=2)
    discount_amount = serializers.DecimalField(max_digits=32, decimal_places=2)
    shipping_amount = serializers.DecimalField(max_digits=32, decimal_places=2, allow_null=True,
                                               help_text='Null until an address is chosen.')
    total_amount = serializers.DecimalField(max_digits=32, decimal_places=2)
    currency = serializers.CharField()
    coupon_code = serializers.CharField(allow_blank=True)
    coupon_description = serializers.CharField(allow_blank=True)
    coupon_error = serializers.CharField(allow_null=True)
