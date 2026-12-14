from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q

from core.images import image_key, validate_image

DIMENSION = [MinValueValidator(20), MaxValueValidator(400)]


def attachment_path(instance, filename):
    return image_key('custom-orders', filename)


class CustomOrderRequest(models.Model):
    """A made-to-measure request («سفارش ساخت اختصاصی»). Quotes and payment are arranged by staff."""
    class Stage(models.TextChoices):
        SUBMITTED = 'submitted', 'Submitted'
        REVIEWING = 'reviewing', 'Expert review'
        DESIGN = 'design', '3D design sent'
        AWAITING_DEPOSIT = 'awaiting_deposit', 'Awaiting deposit'
        IN_PRODUCTION = 'in_production', 'In the workshop'
        SHIPPED = 'shipped', 'Shipped'
        CLOSED = 'closed', 'Delivered / closed'
        REJECTED = 'rejected', 'Not possible'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                             related_name='custom_orders')
    name = models.CharField(max_length=120)
    phone = models.CharField(max_length=16, db_index=True)
    email = models.EmailField(blank=True)
    city = models.CharField(max_length=60, blank=True)
    product_type = models.CharField(max_length=80)
    wood = models.CharField(max_length=40)
    finish = models.CharField(max_length=40)
    width_cm = models.PositiveSmallIntegerField(validators=DIMENSION)
    depth_cm = models.PositiveSmallIntegerField(validators=DIMENSION)
    height_cm = models.PositiveSmallIntegerField(validators=DIMENSION)
    quantity = models.PositiveSmallIntegerField(default=1, validators=[MinValueValidator(1), MaxValueValidator(20)])
    description = models.TextField(max_length=2000)
    stage = models.CharField(max_length=20, choices=Stage.choices, default=Stage.SUBMITTED, db_index=True)
    quote_min = models.DecimalField(max_digits=16, decimal_places=2, null=True, blank=True)
    quote_max = models.DecimalField(max_digits=16, decimal_places=2, null=True, blank=True)
    customer_note = models.CharField(max_length=500, blank=True, help_text='Shown to the customer.')
    staff_note = models.TextField(blank=True, help_text='Internal only.')
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-pk']
        constraints = [
            models.CheckConstraint(condition=Q(quote_min__isnull=True) | Q(quote_max__isnull=True) | Q(quote_max__gte=models.F('quote_min')),
                                   name='custom_order_valid_quote'),
        ]

    def __str__(self):
        return f'Custom order #{self.pk} · {self.product_type}'


class CustomOrderAttachment(models.Model):
    request = models.ForeignKey(CustomOrderRequest, on_delete=models.CASCADE, related_name='attachments')
    image = models.ImageField(upload_to=attachment_path, validators=[validate_image])
    created_at = models.DateTimeField(auto_now_add=True)
