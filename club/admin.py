from django.contrib import admin

from core.native_admin import AuditedAdmin
from .models import ClubLevel


@admin.register(ClubLevel)
class ClubLevelAdmin(AuditedAdmin):
    list_display = ('name', 'min_points', 'perks')
