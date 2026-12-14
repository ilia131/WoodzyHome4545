from rest_framework import generics, serializers
from rest_framework.permissions import AllowAny

from .models import Article
from .selectors import published_articles


class ArticleSerializer(serializers.ModelSerializer):
    read_minutes = serializers.IntegerField(read_only=True)

    class Meta:
        model = Article
        fields = ('id', 'title', 'slug', 'tag', 'excerpt', 'image', 'image_alt', 'read_minutes', 'published_at', 'updated_at')


class ArticleDetailSerializer(ArticleSerializer):
    class Meta(ArticleSerializer.Meta):
        fields = (*ArticleSerializer.Meta.fields, 'body', 'meta_title', 'meta_description')


class Articles(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ArticleSerializer

    def get_queryset(self):
        return published_articles()


class ArticleDetail(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = ArticleDetailSerializer
    lookup_field = 'slug'

    def get_queryset(self):
        return published_articles()
