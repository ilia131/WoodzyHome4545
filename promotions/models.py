from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils import timezone


class Coupon(models.Model):
    class Kind(models.TextChoices):
        PERCENT = 'percent', 'Percent'
        FIXED = 'fixed', 'Fixed amount'

    code = models.CharField(max_length=32, unique=True, help_text='Stored in upper case; customers may type any case.')
    description = models.CharField(max_length=160, blank=True)
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.PERCENT)
    value = models.DecimalField(max_digits=16, decimal_places=2, validators=[MinValueValidator(Decimal('0.01'))],
                                help_text='Percent (1–100) or a fixed amount in the store currency.')
    max_discount = models.DecimalField(max_digits=16, decimal_places=2, null=True, blank=True,
                                       validators=[MinValueValidator(Decimal('0.01'))],
                                       help_text='Optional cap for percent coupons, in the store currency.')
    min_subtotal = models.DecimalField(max_digits=16, decimal_places=2, default=0,
                                       validators=[MinValueValidator(Decimal('0'))])
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    usage_limit = models.PositiveIntegerField(null=True, blank=True, help_text='Total redemptions; empty for unlimited.')
    per_user_limit = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(value__gt=0), name='coupon_positive_value'),
            models.CheckConstraint(condition=~Q(kind='percent') | Q(value__lte=100), name='coupon_percent_at_most_100'),
            models.CheckConstraint(condition=Q(starts_at__isnull=True) | Q(ends_at__isnull=True) | Q(ends_at__gt=models.F('starts_at')),
                                   name='coupon_valid_window'),
        ]

    def clean(self):
        self.code = (self.code or '').strip().upper()
        if self.kind == self.Kind.PERCENT and self.value is not None and self.value > 100:
            raise ValidationError({'value': 'A percent coupon cannot exceed 100.'})

    def save(self, *args, **kwargs):
        self.code = (self.code or '').strip().upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.code


class CouponRedemption(models.Model):
    """One row per order that used a coupon. Cancelled or expired orders no longer count toward limits."""
    coupon = models.ForeignKey(Coupon, on_delete=models.PROTECT, related_name='redemptions')
    order = models.OneToOneField('orders.Order', on_delete=models.CASCADE, related_name='coupon_redemption')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='coupon_redemptions')
    amount = models.DecimalField(max_digits=32, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.coupon} → {self.order_id}'


class Campaign(models.Model):
    """Time-boxed «شگفت‌انگیز» campaign shown with a countdown on the storefront."""
    title = models.CharField(max_length=120)
    starts_at = models.DateTimeField(default=timezone.now)
    ends_at = models.DateTimeField()
    is_active = models.BooleanField(default=True)
    products = models.ManyToManyField('products.Product', related_name='campaigns', blank=True)

    class Meta:
        ordering = ['ends_at', 'pk']
        constraints = [models.CheckConstraint(condition=Q(ends_at__gt=models.F('starts_at')), name='campaign_valid_window')]

    def __str__(self):
        return self.title
