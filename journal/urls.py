from django.urls import path

from .api import ArticleDetail, Articles

urlpatterns = [
    path('', Articles.as_view(), name='articles'),
    path('<str:slug>/', ArticleDetail.as_view(), name='article-detail'),
]
