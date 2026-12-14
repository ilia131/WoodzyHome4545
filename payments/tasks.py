import logging

from celery import shared_task
from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from orders.models import Order
from .models import Payment, PaymentAllocation
from .providers import provider_for
from .providers.base import ProviderRejected, ProviderUnavailable
from .services import ACTIVE, S, apply_result, finish_initiation, record, transition


logger = logging.getLogger(__name__)


@transaction.atomic
def expire_attempt(pk):
    order_id = Payment.objects.values_list(
        'order_id', flat=True
    ).get(pk=pk)

    order_ids = {order_id}
    order_ids.update(
        PaymentAllocation.objects.filter(
            group__payment_id=pk
        ).values_list('order_id', flat=True)
    )

    list(
        Order.objects.select_for_update()
        .filter(pk__in=order_ids)
        .order_by('pk')
    )

    payment = Payment.objects.select_for_update().get(pk=pk)
    if payment.status in ACTIVE and payment.expires_at <= timezone.now():
        transition(payment, S.EXPIRED, reason='deadline_passed')
        record(payment, 'reconciliation', S.EXPIRED)


@shared_task(acks_late=True)
def reconcile_payments():
    providers = []

    if settings.PAYMENT_MOCK_ENABLED and settings.PAYMENT_MODE in {'development', 'test'}:
        providers.append('mock')

    if settings.PAYMENT_PROVIDER_FLAGS.get('zibal', False):
        providers.append('zibal')

    if not providers:
        return 0

    candidates = Payment.objects.filter(provider__in=providers).filter(
        Q(status__in=ACTIVE) | Q(status=S.EXPIRED, review_reason='deadline_passed'),
    ).order_by('updated_at', 'pk')[:100]
    count = 0
    for payment in candidates:
        adapter = provider_for(payment.provider)
        try:
            result = adapter.get_payment_status(payment)
            if not payment.provider_reference and payment.provider == 'mock':
                if result is not None or (payment.status in ACTIVE and payment.expires_at > timezone.now()):
                    payment = finish_initiation(payment.pk, adapter.initiate_payment(payment))
            if result is not None and payment.provider_reference:
                apply_result(payment.pk, result)
            expire_attempt(payment.pk)
            # Fair rotation for attempts that may still get a delayed result.
            Payment.objects.filter(pk=payment.pk).update(updated_at=timezone.now())
            count += 1
        except (ProviderUnavailable, ProviderRejected):
            expire_attempt(payment.pk)
            Payment.objects.filter(pk=payment.pk).update(updated_at=timezone.now())
            logger.warning('Payment %s remains uncertain', payment.pk)
    return count
