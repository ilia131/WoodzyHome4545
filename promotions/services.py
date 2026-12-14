from decimal import ROUND_DOWN, Decimal

from django.conf import settings
from django.db.models import Q
from django.utils import timezone

from .models import Campaign, Coupon, CouponRedemption

# Orders in these states no longer hold their coupon redemption.
RELEASED_ORDER_STATUSES = ('cancelled', 'expired')
CENT = Decimal('0.01')


class CouponError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code
        self.message = message


def normalize_code(code):
    return (code or '').strip().upper()


def live_redemptions(coupon):
    return CouponRedemption.objects.filter(coupon=coupon).exclude(order__status__in=RELEASED_ORDER_STATUSES)


def find_coupon(code, *, lock=False):
    code = normalize_code(code)
    if not code:
        raise CouponError('invalid', 'کد تخفیف را وارد کنید.')
    rows = Coupon.objects.select_for_update() if lock else Coupon.objects
    coupon = rows.filter(code=code).first()
    if coupon is None or not coupon.is_active:
        raise CouponError('invalid', 'کد تخفیف معتبر نیست.')
    return coupon


def discount_for(coupon, subtotal, user, *, now=None):
    """Return the discount the coupon grants on `subtotal` for `user`, or raise CouponError."""
    now = now or timezone.now()
    if coupon.starts_at and now < coupon.starts_at:
        raise CouponError('not_started', 'این کد تخفیف هنوز فعال نشده است.')
    if coupon.ends_at and now >= coupon.ends_at:
        raise CouponError('expired', 'مهلت استفاده از این کد تخفیف تمام شده است.')
    if subtotal <= 0:
        raise CouponError('empty', 'سبد خرید کالای قابل سفارش ندارد.')
    if subtotal < coupon.min_subtotal:
        raise CouponError('min_subtotal', 'مبلغ سبد برای استفاده از این کد کافی نیست.')
    redemptions = live_redemptions(coupon)
    if coupon.usage_limit is not None and redemptions.count() >= coupon.usage_limit:
        raise CouponError('exhausted', 'ظرفیت استفاده از این کد تخفیف تکمیل شده است.')
    if user is not None and redemptions.filter(user=user).count() >= coupon.per_user_limit:
        raise CouponError('used', 'شما قبلاً از این کد تخفیف استفاده کرده‌اید.')
    if coupon.kind == Coupon.Kind.PERCENT:
        amount = (subtotal * coupon.value / Decimal(100)).quantize(CENT, rounding=ROUND_DOWN)
        if coupon.max_discount is not None:
            amount = min(amount, coupon.max_discount)
    else:
        amount = coupon.value
    # Keep a payable remainder: gateways reject zero or tiny amounts, and payment rules stay untouched.
    ceiling = max(subtotal - Decimal(str(getattr(settings, 'COUPON_MIN_PAYABLE', '10000'))), Decimal('0'))
    amount = min(amount, ceiling)
    if amount <= 0:
        raise CouponError('min_subtotal', 'مبلغ سبد برای استفاده از این کد کافی نیست.')
    return amount.quantize(CENT)


def active_campaign(now=None):
    now = now or timezone.now()
    return Campaign.objects.filter(Q(is_active=True), starts_at__lte=now, ends_at__gt=now).order_by('ends_at', 'pk').first()
