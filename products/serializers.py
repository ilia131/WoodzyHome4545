from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from seo.serializers import SEOMetadataSerializer
from seo.services import metadata
from .models import Product, ProductImage, ProductSpec

LOW_STOCK_THRESHOLD = 5


class ImageSerializer(serializers.ModelSerializer):
    alt_text = serializers.SerializerMethodField()

    def get_alt_text(self, item) -> str:
        return item.alt_text or item.product.title

    class Meta:
        model = ProductImage
        fields = ('id', 'image', 'alt_text', 'position')


class SpecSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductSpec
        fields = ('name', 'value')


class ProductSerializer(serializers.ModelSerializer):
    gallery = ImageSerializer(many=True, read_only=True)
    stock_remaining = serializers.SerializerMethodField(
        help_text=f'Remaining units when stock is low (1–{LOW_STOCK_THRESHOLD}); otherwise null.')
    category = serializers.SlugRelatedField(slug_field='slug', read_only=True)
    discount_percentage = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)
    effective_price = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)
    in_stock = serializers.BooleanField(read_only=True)
    favorite_count = serializers.IntegerField(read_only=True)
    view_count = serializers.IntegerField(read_only=True)
    review_count = serializers.IntegerField(read_only=True)
    average_rating = serializers.FloatField(read_only=True, allow_null=True)

    class Meta:
        model = Product
        fields = ('id', 'title', 'slug', 'short_description', 'main_image', 'gallery', 'price',
                  'discount_price', 'discount_percentage', 'effective_price', 'in_stock', 'sku',
                  'category', 'is_featured', 'favorite_count', 'view_count', 'review_count', 'average_rating',
                  'material', 'wood_type', 'lead_time_days', 'stock_remaining', 'created_at', 'updated_at')

    def get_stock_remaining(self, product) -> int | None:
        return product.stock if 0 < product.stock <= LOW_STOCK_THRESHOLD else None


class VariantSerializer(serializers.ModelSerializer):
    effective_price = serializers.DecimalField(max_digits=16, decimal_places=2, read_only=True)
    in_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Product
        fields = ('id', 'slug', 'title', 'variant_color', 'variant_size', 'effective_price', 'in_stock')


class ProductDetailSerializer(ProductSerializer):
    seo = serializers.SerializerMethodField()
    main_image_alt_text = serializers.SerializerMethodField()

    def get_main_image_alt_text(self, product) -> str:
        return getattr(getattr(product, 'seo', None), 'main_image_alt_text', '') or product.title

    specs = SpecSerializer(many=True, read_only=True)
    variants = serializers.SerializerMethodField()

    class Meta(ProductSerializer.Meta):
        fields = (*ProductSerializer.Meta.fields, 'description', 'seo', 'main_image_alt_text', 'specs',
                  'variant_group', 'variant_color', 'variant_size', 'variants')

    @extend_schema_field(VariantSerializer(many=True))
    def get_variants(self, product):
        """Other visible products of the same variant group (e.g. sizes or finishes), including this one."""
        if not product.variant_group:
            return []
        from .selectors import visible_products
        rows = visible_products().filter(variant_group=product.variant_group).order_by('variant_size', 'variant_color', 'pk')[:24]
        return VariantSerializer(rows, many=True).data

    @extend_schema_field(SEOMetadataSerializer)
    def get_seo(self, product):
        return metadata(product, self.context['request'])
