import math

from django.db import models
from django.utils import timezone

from core.images import image_key, validate_image


def article_image_path(instance, filename):
    return image_key('journal', filename)


class Article(models.Model):
    """Decoration journal post. Body: plain paragraphs separated by blank lines; a line starting with "## " is a heading."""
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, allow_unicode=True)
    tag = models.CharField(max_length=40, blank=True)
    excerpt = models.CharField(max_length=300)
    body = models.TextField()
    image = models.ImageField(upload_to=article_image_path, blank=True, validators=[validate_image])
    image_alt = models.CharField(max_length=200, blank=True)
    meta_title = models.CharField(max_length=70, blank=True)
    meta_description = models.CharField(max_length=170, blank=True)
    is_published = models.BooleanField(default=False, db_index=True)
    published_at = models.DateTimeField(default=timezone.now, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-published_at', '-pk']

    @property
    def read_minutes(self):
        words = len(self.body.split())
        return max(1, math.ceil(words / 200))

    def __str__(self):
        return self.title
