from django.conf import settings
from django.db.models import Q
from django.http import HttpResponseRedirect
from django_filters import rest_framework as django_filters
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import filters, generics, serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from core.admin_api import StaffModelPermissions
from orders.api import PrivateCommerceAPI
from .models import Payment, PaymentTransaction, Refund
from .providers import provider_for
from .providers.registry import provider_availability
from .selectors import owned_payments
from .services import callback, initiate, request_refund, simulate_refund


class PaymentSerializer(serializers.ModelSerializer):
    payment_url = serializers.SerializerMethodField()
    group_id = serializers.SerializerMethodField()

    def get_group_id(self, obj):
        from .models import PaymentGroup

        return PaymentGroup.objects.filter(
            payment=obj
        ).values_list('pk', flat=True).first()


    def get_payment_url(self, obj):
        from django.utils import timezone
        from orders.models import Order, Reservation
        from urllib.parse import urlsplit
        from .models import PaymentAllocation
        import re

        now = timezone.now()

        if (
            obj.status != Payment.Status.PENDING
            or obj.expires_at <= now
            or not obj.payment_url
        ):
            return ''

        allocations = PaymentAllocation.objects.filter(
            group__payment=obj
        )

        if allocations.exists():
            if allocations.filter(is_locked=False).exists():
                return ''

            ids = list(
                allocations.values_list('order_id', flat=True)
            )
        else:
            ids = [obj.order_id]

        orders = list(Order.objects.filter(
            pk__in=ids,
            user_id=obj.user_id,
            status=Order.Status.PENDING_PAYMENT,
        ))

        if len(orders) != len(ids):
            return ''

        for order in orders:
            holds = order.reservations.filter(
                status=Reservation.Status.ACTIVE
            )

            if (
                not holds.exists()
                or holds.count() != order.items.count()
                or holds.filter(expires_at__lte=now).exists()
            ):
                return ''

        if obj.provider == 'zibal':
            try:
                url = urlsplit(obj.payment_url)

                if (
                    url.scheme != 'https'
                    or url.netloc != 'gateway.zibal.ir'
                    or url.query
                    or url.fragment
                    or not re.fullmatch(r'/start/[0-9]+', url.path)
                    or url.path != '/start/' + str(obj.provider_reference)
                ):
                    return ''
            except ValueError:
                return ''

        return obj.payment_url

    class Meta:
        model = Payment
        fields = ('id', 'order', 'provider', 'amount', 'currency', 'status', 'provider_reference',
                  'payment_url', 'expires_at', 'completed_at', 'created_at', 'group_id')
        read_only_fields = fields


class AdminPaymentSerializer(PaymentSerializer):
    class Meta(PaymentSerializer.Meta):
        fields = (*PaymentSerializer.Meta.fields, 'user', 'review_reason')
        read_only_fields = fields


class TransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentTransaction
        fields = ('id', 'payment', 'provider', 'provider_transaction_id', 'transaction_type', 'status', 'amount',
                  'error_code', 'sanitized_metadata', 'created_at')
        read_only_fields = fields


class InitiationSerializer(serializers.Serializer):
    order_id = serializers.IntegerField(min_value=1, max_value=9223372036854775807)
    provider = serializers.SlugField(max_length=50, default=lambda: settings.PAYMENT_DEFAULT_PROVIDER)
    idempotency_key = serializers.UUIDField()


class CallbackSerializer(serializers.Serializer):
    event_id = serializers.UUIDField()
    reference = serializers.CharField(max_length=128)
    timestamp = serializers.IntegerField()


class ScenarioSerializer(serializers.Serializer):
    scenario = serializers.ChoiceField(choices=('success', 'failure', 'cancel', 'timeout', 'invalid_signature',
                                               'invalid_amount', 'invalid_reference', 'invalid_verification', 'delayed'))


class PaymentList(PrivateCommerceAPI, generics.ListAPIView):
    serializer_class = PaymentSerializer
    queryset = Payment.objects.none()
    throttle_scope = 'payments'

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset
        return owned_payments(self.request.user)


class PaymentDetail(PrivateCommerceAPI, generics.RetrieveAPIView):
    serializer_class = PaymentSerializer
    queryset = Payment.objects.none()

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset
        return owned_payments(self.request.user)


class ProviderUnavailableSerializer(serializers.Serializer):
    code = serializers.CharField()
    provider = serializers.CharField()
    detail = serializers.CharField()


class ProviderAvailabilitySerializer(serializers.Serializer):
    provider = serializers.CharField()
    display_name = serializers.CharField()
    registered = serializers.BooleanField()
    configured = serializers.BooleanField()
    enabled = serializers.BooleanField()
    enable_requested = serializers.BooleanField()
    ready = serializers.BooleanField(help_text='Ready for real transactions.')
    status = serializers.CharField()
    pending_documentation = serializers.ListField(child=serializers.CharField())
    missing_configuration = serializers.ListField(child=serializers.CharField())


class AdminProviderAvailability(generics.GenericAPIView):
    queryset = Payment.objects.none()
    permission_classes = [StaffModelPermissions]
    serializer_class = ProviderAvailabilitySerializer

    @extend_schema(responses=ProviderAvailabilitySerializer(many=True))
    def get(self, request):
        return Response(self.get_serializer(list(provider_availability()), many=True).data)


class InitiatePayment(PrivateCommerceAPI, generics.GenericAPIView):
    serializer_class = InitiationSerializer
    throttle_scope = 'payments'

    @extend_schema(responses={200: PaymentSerializer, 201: PaymentSerializer, 503: ProviderUnavailableSerializer})
    def post(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        payment, created = initiate(request.user, **data.validated_data)
        return Response(PaymentSerializer(payment).data, status=201 if created else 200)


class PaymentCallback(generics.GenericAPIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    serializer_class = CallbackSerializer
    throttle_scope = 'payment_callback'

    @extend_schema(parameters=[OpenApiParameter('X-Payment-Signature', str, OpenApiParameter.HEADER,
                                               description='Required by Mock only.')],
                   description='The request payload and signature shown apply only to Mock. '
                               'Pending providers reject the request before reading the callback payload.',
                   responses={200: PaymentSerializer, 403: None, 404: None, 503: ProviderUnavailableSerializer})
    def get(self, request, provider):
        if provider != 'zibal':
            from rest_framework.exceptions import MethodNotAllowed
            raise MethodNotAllowed('GET')

        payment = callback('zibal', request.query_params, '')
        destination = f"{settings.SITE_URL}/checkout/result?id={payment.pk}"
        return HttpResponseRedirect(destination)

    def post(self, request, provider):
        provider_for(provider)
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        payment = callback(provider, data.validated_data, request.headers.get('X-Payment-Signature', ''))
        return Response(PaymentSerializer(payment).data)


class MockPayment(PaymentDetail):
    throttle_scope = 'payments'

    def get_object(self):
        provider_for('mock')
        return super().get_object()

    @extend_schema(request=ScenarioSerializer, responses={200: PaymentSerializer})
    def post(self, request, pk):
        adapter = provider_for('mock')
        payment = self.get_object()
        if payment.provider != 'mock' or not payment.provider_reference:
            from rest_framework.exceptions import NotFound
            raise NotFound('Mock session unavailable.')
        data = ScenarioSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        payload, signature = adapter.simulate(payment.provider_reference, data.validated_data['scenario'])
        return Response(PaymentSerializer(callback('mock', payload, signature)).data)


class PaymentFilter(django_filters.FilterSet):
    created_from = django_filters.IsoDateTimeFilter(field_name='created_at', lookup_expr='gte')
    created_to = django_filters.IsoDateTimeFilter(field_name='created_at', lookup_expr='lte')

    class Meta:
        model = Payment
        fields = ('status', 'provider')


class AdminPaymentList(generics.ListAPIView):
    queryset = Payment.objects.order_by('-created_at', '-pk')
    serializer_class = AdminPaymentSerializer
    permission_classes = [StaffModelPermissions]
    filter_backends = [django_filters.DjangoFilterBackend, filters.SearchFilter]
    filterset_class = PaymentFilter
    search_fields = ('order__order_number', 'provider_reference')


class AdminPaymentDetail(generics.RetrieveAPIView):
    queryset = Payment.objects.all()
    serializer_class = AdminPaymentSerializer
    permission_classes = [StaffModelPermissions]


class AdminTransactions(generics.ListAPIView):
    queryset = PaymentTransaction.objects.order_by('-created_at', '-pk')
    serializer_class = TransactionSerializer
    permission_classes = [StaffModelPermissions]
    filter_backends = [django_filters.DjangoFilterBackend]
    filterset_fields = ('payment', 'status', 'provider', 'transaction_type')


class AdminReconciliation(AdminPaymentList):
    def get_queryset(self):
        from django.utils import timezone
        return super().get_queryset().filter(
            Q(status__in=['processing', 'requires_review', 'expired'])
            | Q(status__in=['created', 'pending'], expires_at__lte=timezone.now())
            | (Q(status__in=['succeeded', 'partially_refunded', 'refunded']) &
               ~Q(order__status__in=['paid', 'processing', 'completed']))
        )


class RefundSerializer(serializers.ModelSerializer):
    class Meta:
        model = Refund
        fields = ('id', 'payment', 'amount', 'status', 'provider_reference', 'created_at')
        read_only_fields = fields


class RefundRequestSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=32, decimal_places=2)
    idempotency_key = serializers.UUIDField()


class AdminRefunds(generics.GenericAPIView):
    queryset = Refund.objects.all()
    serializer_class = RefundSerializer
    permission_classes = [StaffModelPermissions]

    @extend_schema(request=RefundRequestSerializer, responses={200: RefundSerializer})
    def post(self, request, pk):
        data = RefundRequestSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        refund = request_refund(pk, request.user, data.validated_data['amount'], data.validated_data['idempotency_key'])
        return Response(RefundSerializer(refund).data)


class SimulateRefund(generics.GenericAPIView):
    queryset = Refund.objects.all()
    serializer_class = RefundSerializer
    permission_classes = [StaffModelPermissions]

    @extend_schema(request=None, responses={200: RefundSerializer})
    def patch(self, request, pk, refund_id):
        refund = simulate_refund(pk, refund_id, request.user)
        return Response(self.get_serializer(refund).data)


from .models import PaymentGroup, PaymentAllocation
from .group_services import initiate_group, cancel_group_orders


class PaymentAllocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentAllocation
        fields = ('order', 'amount', 'is_locked')
        read_only_fields = fields


class PaymentGroupSerializer(serializers.ModelSerializer):
    payment = PaymentSerializer(read_only=True)
    allocations = PaymentAllocationSerializer(
        many=True,
        read_only=True,
    )

    class Meta:
        model = PaymentGroup
        fields = (
            'id',
            'amount',
            'currency',
            'expires_at',
            'created_at',
            'payment',
            'allocations',
        )
        read_only_fields = fields


class GroupInitiationSerializer(serializers.Serializer):
    order_ids = serializers.ListField(
        child=serializers.IntegerField(
            min_value=1,
            max_value=9223372036854775807,
        ),
        min_length=2,
        max_length=20,
    )

    provider = serializers.SlugField(
        max_length=50,
        default=lambda: settings.PAYMENT_DEFAULT_PROVIDER,
    )

    idempotency_key = serializers.UUIDField()


class InitiatePaymentGroup(PrivateCommerceAPI, generics.GenericAPIView):
    serializer_class = GroupInitiationSerializer
    throttle_scope = 'payments'

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        payment, created = initiate_group(
            request.user,
            **serializer.validated_data,
        )

        group = PaymentGroup.objects.get(
            payment=payment,
            user=request.user,
        )

        return Response(
            PaymentGroupSerializer(group).data,
            status=201 if created else 200,
        )


class PaymentGroupList(PrivateCommerceAPI, generics.ListAPIView):
    serializer_class = PaymentGroupSerializer
    queryset = PaymentGroup.objects.none()
    throttle_scope = 'payments'

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset

        return PaymentGroup.objects.filter(
            user=self.request.user,
        ).select_related(
            'payment',
        ).prefetch_related(
            'allocations',
        ).order_by('-created_at', '-pk')


class PaymentGroupDetail(PrivateCommerceAPI, generics.RetrieveAPIView):
    serializer_class = PaymentGroupSerializer
    queryset = PaymentGroup.objects.none()
    throttle_scope = 'payments'

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return self.queryset

        return PaymentGroup.objects.filter(
            user=self.request.user,
        ).select_related(
            'payment',
        ).prefetch_related('allocations')


class CancelPaymentGroup(PaymentGroupDetail):

    def post(self, request, pk):
        group = self.get_object()

        group = cancel_group_orders(
            request.user,
            group.pk,
        )

        return Response(
            PaymentGroupSerializer(group).data
        )
