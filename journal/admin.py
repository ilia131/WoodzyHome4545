from django.contrib import admin

from core.native_admin import AuditedAdmin
from .models import Article


@admin.register(Article)
class ArticleAdmin(AuditedAdmin):
    list_display = ('title', 'tag', 'is_published', 'published_at')
    list_filter = ('is_published', 'tag')
    search_fields = ('title', 'excerpt', 'body')
    prepopulated_fields = {'slug': ('title',)}
