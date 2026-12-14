from django.utils import timezone

from .models import Article


def published_articles():
    return Article.objects.filter(is_published=True, published_at__lte=timezone.now())
