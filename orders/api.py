from django.utils.cache import add_never_cache_headers
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.api import Pagination
from .checkout import place_order
from .torob_attribution import verify_attribution_token
from .inventory import InventoryConflict, cancel_order
from .models import Address, CartItem, Order
from .selectors import cart_items, owned_addresses, owned_orders
from .serializers import (
    AddressSerializer, CartAdditionSerializer, CartItemSerializer, CartItemWriteSerializer, CartQuantitySerializer, CartSummarySerializer,
    CheckoutSerializer, CommerceErrorSerializer, CouponCheckSerializer, OrderSerializer, QuoteSerializer,
)
from .services import (
    add_cart_quantity, cart_summary, create_address, delete_address, edit_address, remove_cart_item, update_cart_quantity,
    upsert_cart_item, merge_guest_cart_item,
)


class PrivateCommerceAPI:
    permission_classes = [IsAuthenticated]

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        add_never_cache_headers(response)
        return response


@extend_schema_view(get=extend_schema(description='List the authenticated account’s delivery addresses.'))
class AddressList(PrivateCommerceAPI, generics.ListCreateAPIView):
    queryset = Address.objects.none()
    serializer_class = AddressSerializer

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset
        return owned_addresses(self.request.user)

    def perform_create(self, serializer):
        serializer.instance = create_address(self.request.user, serializer.validated_data)


class AddressDetail(PrivateCommerceAPI, generics.RetrieveUpdateDestroyAPIView):
    queryset = Address.objects.none()
    serializer_class = AddressSerializer
    http_method_names = ['get', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset
        return owned_addresses(self.request.user)

    def perform_update(self, serializer):
        serializer.instance = edit_address(self.request.user, self.kwargs['pk'], serializer.validated_data)

    def perform_destroy(self, instance):
        delete_address(self.request.user, instance.pk)


class CartPagination(Pagination):
    def get_paginated_response(self, data):
        response = super().get_paginated_response(data)
        response.data['summary'] = CartSummarySerializer(cart_summary(self.page.paginator.object_list)).data
        return response

    def get_paginated_response_schema(self, schema):
        result = super().get_paginated_response_schema(schema)
        result['properties']['summary'] = {
            'type': 'object',
            'required': ['available_item_count', 'quantity', 'subtotal', 'currency'],
            'properties': {
                'quantity': {'type': 'integer'},
                'available_item_count': {'type': 'integer'},
                'subtotal': {'type': 'string', 'format': 'decimal'},
                'currency': {'type': 'string'},
            },
        }
        result['required'].append('summary')
        return result


@extend_schema_view(get=extend_schema(description=(
    'List the caller’s cart with current prices, availability and an estimate across all available lines. '
    'Products are not reserved.')))
class Cart(PrivateCommerceAPI, generics.ListAPIView):
    pagination_class = CartPagination
    queryset = CartItem.objects.none()
    serializer_class = CartItemSerializer

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset
        return cart_items(self.request.user)


class CartItems(PrivateCommerceAPI, generics.GenericAPIView):
    serializer_class = CartItemSerializer

    @extend_schema(
        request=CartItemWriteSerializer,
        responses={200: CartItemSerializer, 201: CartItemSerializer, 404: CommerceErrorSerializer, 409: CommerceErrorSerializer},
        description='Add a product or set the absolute quantity of its existing cart line.',
    )
    def post(self, request):
        data = CartItemWriteSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        item, created = upsert_cart_item(request.user, **data.validated_data)
        return Response(self.get_serializer(item).data, status=201 if created else 200)


class AddCartQuantity(PrivateCommerceAPI, generics.GenericAPIView):
    serializer_class = CartAdditionSerializer

    @extend_schema(responses={204: None, 400: CommerceErrorSerializer, 409: CommerceErrorSerializer})
    def post(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        add_cart_quantity(request.user, **data.validated_data)
        return Response(status=204)


class CartMergeItem(PrivateCommerceAPI, generics.GenericAPIView):
    serializer_class = CartItemSerializer

    @extend_schema(request=CartItemWriteSerializer, responses={200: CartItemSerializer})
    def post(self, request):
        data = CartItemWriteSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        item = merge_guest_cart_item(request.user, **data.validated_data)
        return Response(self.get_serializer(item).data)


class CartItemDetail(PrivateCommerceAPI, generics.GenericAPIView):
    queryset = CartItem.objects.none()
    serializer_class = CartItemSerializer

    @extend_schema(request=CartQuantitySerializer,
                   responses={200: CartItemSerializer, 404: CommerceErrorSerializer, 409: CommerceErrorSerializer})
    def patch(self, request, pk):
        data = CartQuantitySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        item = update_cart_quantity(request.user, pk, data.validated_data['quantity'])
        return Response(self.get_serializer(item).data)

    @extend_schema(responses={204: None, 404: CommerceErrorSerializer})
    def delete(self, request, pk):
        remove_cart_item(request.user, pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


class OrderList(PrivateCommerceAPI, generics.ListAPIView):
    queryset = Order.objects.none()
    serializer_class = OrderSerializer

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset
        return owned_orders(self.request.user)

    @extend_schema(
        request=CheckoutSerializer,
        responses={201: OrderSerializer, 404: CommerceErrorSerializer, 409: CommerceErrorSerializer},
        description='Create an unpaid order from the entire cart and an owned address. '
                    'Uses current catalog prices and clears the cart only on success. Stock is reserved until the stored deadline.',
    )
    def post(self, request):
        data = CheckoutSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        attribution = verify_attribution_token(
            request.headers.get('X-Woodzy-Torob-Attribution', '')
        )
        order = place_order(
            request.user,
            **data.validated_data,
            torob_attribution=attribution,
        )
        order = self.get_queryset().get(pk=order.pk)
        return Response(self.get_serializer(order).data, status=201)


class OrderDetail(PrivateCommerceAPI, generics.RetrieveAPIView):
    queryset = Order.objects.none()
    serializer_class = OrderSerializer

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset
        return owned_orders(self.request.user)


class OrderCancel(PrivateCommerceAPI, generics.GenericAPIView):
    queryset = Order.objects.none()
    serializer_class = OrderSerializer

    @extend_schema(request=None, responses={200: OrderSerializer, 404: CommerceErrorSerializer,
                                           409: CommerceErrorSerializer},
                   description='Cancel an owned pending order with a live reservation and release its stock.')
    def post(self, request, pk):
        order = cancel_order(request.user, pk)
        if order is None:
            raise InventoryConflict('This reservation has expired.')
        return Response(self.get_serializer(owned_orders(request.user).get(pk=pk)).data)


def _quote_payload(user, coupon_code='', address=None):
    from decimal import Decimal

    from django.conf import settings
    from .pricing import price_order
    from .services import cart_summary

    subtotal = Decimal(cart_summary(cart_items(user))['subtotal'] or 0)
    pricing = price_order(user, subtotal, province=address.province if address else None,
                          city=address.city if address else None, coupon_code=coupon_code)
    coupon = pricing['coupon']
    return {
        'subtotal': subtotal, 'discount_amount': pricing['discount'], 'shipping_amount': pricing['shipping'],
        'total_amount': pricing['total'], 'currency': settings.CURRENCY,
        'coupon_code': coupon.code if coupon else '', 'coupon_description': coupon.description if coupon else '',
        'coupon_error': pricing['coupon_error'].message if pricing['coupon_error'] else None,
    }


class CartCoupon(PrivateCommerceAPI, generics.GenericAPIView):
    serializer_class = CouponCheckSerializer
    throttle_scope = 'coupon'

    @extend_schema(responses={200: QuoteSerializer, 400: CommerceErrorSerializer},
                   description='Check a coupon against the current cart. Nothing is stored; send the code again when ordering.')
    def post(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        payload = _quote_payload(request.user, data.validated_data['code'])
        if payload['coupon_error']:
            return Response({'detail': payload['coupon_error']}, status=400)
        return Response(QuoteSerializer(payload).data)


@extend_schema_view(get=extend_schema(
    parameters=[OpenApiParameter('address_id', int), OpenApiParameter('coupon_code', str)],
    responses={200: QuoteSerializer, 404: CommerceErrorSerializer},
    description='Price the current cart: subtotal, coupon discount and shipping for an owned address.'))
class CheckoutQuote(PrivateCommerceAPI, generics.GenericAPIView):
    serializer_class = QuoteSerializer

    def get(self, request):
        from django.shortcuts import get_object_or_404

        address = None
        raw = request.query_params.get('address_id', '')
        if raw:
            if not raw.isdigit():
                return Response({'detail': 'Invalid address.'}, status=400)
            address = get_object_or_404(owned_addresses(request.user), pk=int(raw))
        coupon = request.query_params.get('coupon_code', '')[:32]
        return Response(QuoteSerializer(_quote_payload(request.user, coupon, address)).data)
