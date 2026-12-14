from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema
from rest_framework import generics, serializers, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated

from accounts.models import normalize_phone
from core.admin_api import StaffModelPermissions, audit
from core.images import validate_image
from .models import CustomOrderAttachment, CustomOrderRequest

MAX_ATTACHMENTS = 3


class AttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomOrderAttachment
        fields = ('id', 'image')


class CustomOrderSerializer(serializers.ModelSerializer):
    attachments = AttachmentSerializer(many=True, read_only=True)
    images = serializers.ListField(child=serializers.ImageField(validators=[validate_image]), write_only=True,
                                   required=False, max_length=MAX_ATTACHMENTS)

    class Meta:
        model = CustomOrderRequest
        fields = ('id', 'name', 'phone', 'email', 'city', 'product_type', 'wood', 'finish', 'width_cm', 'depth_cm',
                  'height_cm', 'quantity', 'description', 'stage', 'quote_min', 'quote_max', 'customer_note',
                  'attachments', 'images', 'created_at', 'updated_at')
        read_only_fields = ('stage', 'quote_min', 'quote_max', 'customer_note', 'created_at', 'updated_at')

    def validate_phone(self, value):
        try:
            return normalize_phone(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error

    def validate_description(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError('Describe the piece in at least 10 characters.')
        return value.strip()

    @transaction.atomic
    def create(self, validated_data):
        images = validated_data.pop('images', [])
        request = self.context['request']
        user = request.user if request.user.is_authenticated else None
        item = CustomOrderRequest.objects.create(user=user, **validated_data)
        CustomOrderAttachment.objects.bulk_create([CustomOrderAttachment(request=item, image=image) for image in images])
        return item


class CustomOrders(generics.ListCreateAPIView):
    """POST: anyone may submit (throttled). GET: the signed-in customer's requests, matched by account or phone."""
    serializer_class = CustomOrderSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        return [AllowAny()] if self.request.method == 'POST' else [IsAuthenticated()]

    def get_throttles(self):
        if self.request.method == 'POST':
            self.throttle_scope = 'custom_order'
        return super().get_throttles()

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return CustomOrderRequest.objects.none()
        user = self.request.user
        return CustomOrderRequest.objects.filter(Q(user=user) | Q(user__isnull=True, phone=user.phone)).prefetch_related('attachments')

    @extend_schema(description='Submit a made-to-measure request. Up to three reference images as multipart `images`.')
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class AdminCustomOrderSerializer(CustomOrderSerializer):
    class Meta(CustomOrderSerializer.Meta):
        fields = (*CustomOrderSerializer.Meta.fields, 'user', 'staff_note')
        read_only_fields = ('name', 'phone', 'email', 'city', 'product_type', 'wood', 'finish', 'width_cm', 'depth_cm',
                            'height_cm', 'quantity', 'description', 'user', 'created_at', 'updated_at')

    def validate(self, attrs):
        low = attrs.get('quote_min', getattr(self.instance, 'quote_min', None))
        high = attrs.get('quote_max', getattr(self.instance, 'quote_max', None))
        if low is not None and high is not None and high < low:
            raise serializers.ValidationError({'quote_max': 'The upper quote must not be below the lower quote.'})
        return attrs


class AdminCustomOrders(viewsets.ModelViewSet):
    queryset = CustomOrderRequest.objects.prefetch_related('attachments')
    serializer_class = AdminCustomOrderSerializer
    permission_classes = [StaffModelPermissions]
    http_method_names = ['get', 'patch', 'head', 'options']
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ('stage',)

    @transaction.atomic
    def perform_update(self, serializer):
        obj = serializer.save()
        audit(self.request.user, 'update', obj, metadata={'stage': obj.stage})
