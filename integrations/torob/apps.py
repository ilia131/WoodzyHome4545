from django.apps import AppConfig


class TorobIntegrationConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "integrations.torob"
    label = "torob_integration"
    verbose_name = "Torob Integration"
