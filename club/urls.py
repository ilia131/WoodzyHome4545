from django.urls import path

from .api import ClubLevels, ClubStatus

urlpatterns = [
    path('', ClubStatus.as_view(), name='club-status'),
    path('levels/', ClubLevels.as_view(), name='club-levels'),
]
