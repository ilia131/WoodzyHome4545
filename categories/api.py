from drf_spectacular.utils import extend_schema, extend_schema_field, OpenApiParameter
from seo.serializers import SEOMetadataSerializer
from seo.services import category_metadata
from rest_framework import generics, serializers

from .models import Category
from .selectors import public_categories


def subtree_product_counts():
    """Visible product count per visible category, including products of descendant categories."""
    from collections import Counter, defaultdict

    from products.selectors import visible_products

    parents = dict(public_categories().values_list('pk', 'parent_id'))
    direct = Counter(visible_products().values_list('category_id', flat=True))
    totals = defaultdict(int)
    for category_id, count in direct.items():
        seen = set()
        while category_id in parents and category_id not in seen:
            seen.add(category_id)
            totals[category_id] += count
            category_id = parents[category_id]
    return totals


class CategorySerializer(serializers.ModelSerializer):
    product_count = serializers.SerializerMethodField(help_text='Visible products in this category and its subcategories.')

    class Meta:
        model = Category
        fields = ('id', 'name', 'slug', 'description', 'image', 'parent', 'product_count', 'created_at')

    def get_product_count(self, category) -> int:
        # One computation per response, shared by every row through the serializer context.
        counts = self.context.get('_category_product_counts')
        if counts is None:
            counts = subtree_product_counts()
            if isinstance(self.context, dict):
                self.context['_category_product_counts'] = counts
        return counts.get(category.pk, 0)


class CategoryList(generics.ListAPIView):
    serializer_class = CategorySerializer

    def get_queryset(self):
        return public_categories()


class CategoryDetailSerializer(CategorySerializer):
    seo = serializers.SerializerMethodField()

    class Meta(CategorySerializer.Meta):
        fields = (*CategorySerializer.Meta.fields, 'seo')

    @extend_schema_field(SEOMetadataSerializer)
    def get_seo(self, category):
        return category_metadata(category, self.context['request'])


@extend_schema(parameters=[OpenApiParameter('filtered', bool, description='Suppress indexing of filtered views.')])
class CategoryDetail(generics.RetrieveAPIView):
    serializer_class = CategoryDetailSerializer
    lookup_field = 'slug'

    def get_queryset(self):
        return public_categories().select_related('seo', 'parent')


class CategoryChildren(CategoryList):
    def get_queryset(self):
        from django.shortcuts import get_object_or_404

        queryset = super().get_queryset()
        return queryset.filter(parent=get_object_or_404(queryset, slug=self.kwargs['slug']))
