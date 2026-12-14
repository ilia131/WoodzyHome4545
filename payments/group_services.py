from datetime import timedelta
from decimal import Decimal, localcontext

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from core.admin_api import audit
from orders.models import Order
from orders.inventory import active_reservations
from orders.services import lock_customer

from .models import Payment, PaymentGroup, PaymentAllocation
from .services import ACTIVE, SETTLED, S, PaymentConflict


@transaction.atomic
def create_group_attempt(user, order_ids, provider, key):
    user = lock_customer(user)

    ids = sorted(set(order_ids))

    if len(ids) != len(order_ids) or not 2 <= len(ids) <= 20:
        raise PaymentConflict(
            'Select between 2 and 20 distinct orders.'
        )

    orders = list(
        Order.objects.select_for_update()
        .filter(user=user, pk__in=ids)
        .order_by('pk')
    )

    if len(orders) != len(ids):
        raise PaymentConflict('Invalid order selection.')

    previous = Payment.objects.filter(
        user=user,
        idempotency_key=key,
    ).first()

    if previous:
        group = PaymentGroup.objects.filter(
            payment=previous,
        ).first()

        if (
            group is None
            or previous.provider != provider
            or list(
                group.allocations.order_by('order_id')
                .values_list('order_id', flat=True)
            ) != ids
        ):
            raise PaymentConflict(
                'Idempotency key is bound to another operation.'
            )

        return previous, False

    now = timezone.now()

    locked_groups = list(
        PaymentAllocation.objects.filter(
            order_id__in=ids,
            is_locked=True,
        ).values_list('group_id', flat=True).distinct()
    )

    if len(locked_groups) == 1:
        existing_group = PaymentGroup.objects.filter(
            pk=locked_groups[0],
            user=user,
        ).first()

        if existing_group and existing_group.payment_id:
            existing = Payment.objects.select_for_update().get(
                pk=existing_group.payment_id
            )

            allocations = list(
                existing_group.allocations.order_by('order_id')
            )

            if (
                existing.user_id == user.pk
                and existing.provider == provider
                and existing.status == S.PENDING
                and existing.expires_at > now
                and existing_group.expires_at > now
                and existing.provider_reference
                and existing.payment_url
                and [a.order_id for a in allocations] == ids
                and all(a.is_locked for a in allocations)
                and all(
                    order.status == Order.Status.PENDING_PAYMENT
                    and order.total_amount == allocation.amount
                    and order.currency == existing.currency
                    for order, allocation in zip(orders, allocations)
                )
            ):
                valid = True

                for order in orders:
                    holds = list(active_reservations(order))

                    if (
                        not holds
                        or len(holds) != order.items.count()
                        or any(h.expires_at <= now for h in holds)
                    ):
                        valid = False
                        break

                if valid:
                    return existing, False

    deadlines = []
    currencies = set()

    for order in orders:
        if (
            order.status != Order.Status.PENDING_PAYMENT
            or order.total_amount <= 0
        ):
            raise PaymentConflict(
                'One or more orders are not payable.'
            )

        if PaymentAllocation.objects.filter(
            order=order,
            is_locked=True,
        ).exists():
            raise PaymentConflict(
                'An order already belongs to a payment group.'
            )

        if order.payments.filter(
            Q(status__in=ACTIVE | SETTLED | {S.REQUIRES_REVIEW})
            | Q(
                status=S.EXPIRED,
                review_reason='deadline_passed',
            )
        ).exists():
            raise PaymentConflict(
                'An order has an unresolved payment.'
            )

        holds = list(active_reservations(order))

        if (
            not holds
            or len(holds) != order.items.count()
            or any(h.expires_at <= now for h in holds)
        ):
            raise PaymentConflict(
                'An order has no valid inventory reservation.'
            )

        deadlines.extend(h.expires_at for h in holds)
        currencies.add(order.currency)

    if len(currencies) != 1:
        raise PaymentConflict('Order currencies must match.')

    currency = currencies.pop()

    with localcontext() as money:
        money.prec = 36
        amount = sum(
            (order.total_amount for order in orders),
            Decimal('0.00'),
        )

    if amount >= Decimal('1e30'):
        raise PaymentConflict('Payment amount is too large.')

    expires_at = min(
        min(deadlines),
        now + timedelta(
            seconds=settings.PAYMENT_PENDING_EXPIRATION_SECONDS
        ),
    )

    payment = Payment.objects.create(
        user=user,
        order=orders[0],
        provider=provider,
        idempotency_key=key,
        amount=amount,
        currency=currency,
        expires_at=expires_at,
    )

    group = PaymentGroup.objects.create(
        user=user,
        payment=payment,
        amount=amount,
        currency=currency,
        expires_at=expires_at,
    )

    PaymentAllocation.objects.bulk_create([
        PaymentAllocation(
            group=group,
            order=order,
            amount=order.total_amount,
            is_locked=True,
        )
        for order in orders
    ])

    audit(
        user,
        'payment_group_created',
        payment,
        metadata={
            'group_id': group.pk,
            'order_ids': ids,
        },
    )

    return payment, True


@transaction.atomic
def settle_group_inventory(payment, orders):
    from orders.inventory import (
        allocate_verified_order,
        lock_products,
    )
    from orders.models import Reservation

    group = PaymentGroup.objects.select_for_update().get(
        payment=payment,
    )

    allocations = list(
        group.allocations.select_for_update()
        .order_by('order_id')
    )

    if (
        group.user_id != payment.user_id
        or group.amount != payment.amount
        or group.currency != payment.currency
        or len(allocations) < 2
        or [a.order_id for a in allocations]
        != [o.pk for o in orders]
    ):
        raise PaymentConflict('Invalid payment group.')

    with localcontext() as money:
        money.prec = 36
        total = sum(
            (a.amount for a in allocations),
            Decimal('0.00'),
        )

    if total != payment.amount:
        raise PaymentConflict('Group amount mismatch.')

    for allocation, order in zip(allocations, orders):
        if (
            not allocation.is_locked
            or order.user_id != payment.user_id
            or order.currency != payment.currency
            or order.total_amount != allocation.amount
            or order.status not in {
                Order.Status.PENDING_PAYMENT,
                Order.Status.EXPIRED,
            }
        ):
            raise PaymentConflict(
                'An order is no longer eligible for settlement.'
            )

        if order.payments.exclude(pk=payment.pk).filter(
            status__in=SETTLED | ACTIVE | {S.REQUIRES_REVIEW}
        ).exists():
            raise PaymentConflict(
                'An order has another unresolved payment.'
            )

    product_ids = set()

    for order in orders:
        product_ids.update(
            order.items.exclude(product_id=None)
            .values_list('product_id', flat=True)
        )

    product_ids.update(
        Reservation.objects.filter(
            order_id__in=[o.pk for o in orders],
            status=Reservation.Status.ACTIVE,
        ).values_list('product_id', flat=True)
    )

    lock_products(sorted(product_ids))

    for order in orders:
        allocate_verified_order(order.pk)

    for order in orders:
        order.status = Order.Status.PAID
        order.save(update_fields=['status', 'updated_at'])

        audit(
            None,
            'order_paid',
            order,
            metadata={
                'payment_id': payment.pk,
                'group_id': group.pk,
            },
        )

    group.allocations.update(is_locked=False)


@transaction.atomic
def cancel_group_orders(user, group_id):
    from orders.inventory import (
        release_reservations,
        lock_products,
    )

    user = lock_customer(user)

    group = PaymentGroup.objects.filter(
        pk=group_id,
        user=user,
    ).first()

    if group is None or group.payment_id is None:
        raise PaymentConflict('Invalid payment group.')

    ids = list(
        group.allocations.order_by('order_id')
        .values_list('order_id', flat=True)
    )

    orders = list(
        Order.objects.select_for_update()
        .filter(pk__in=ids, user=user)
        .order_by('pk')
    )

    payment = Payment.objects.select_for_update().get(
        pk=group.payment_id
    )

    group = PaymentGroup.objects.select_for_update().get(
        pk=group_id,
        user=user,
    )

    if len(orders) != len(ids) or len(orders) < 2:
        raise PaymentConflict('Invalid group orders.')

    if payment.user_id != user.pk or group.payment_id != payment.pk:
        raise PaymentConflict('Invalid payment ownership.')

    allocations = list(
        group.allocations.select_for_update()
        .order_by('order_id')
    )

    if all(
        order.status == Order.Status.CANCELLED
        for order in orders
    ):
        return group

    if (
        len(allocations) != len(orders)
        or [a.order_id for a in allocations] != ids
        or any(not a.is_locked for a in allocations)
    ):
        raise PaymentConflict(
            'This payment group is no longer active.'
        )

    if payment.status in SETTLED | {S.REQUIRES_REVIEW}:
        raise PaymentConflict(
            'This payment requires financial review.'
        )

    allowed = {
        Order.Status.PENDING_PAYMENT,
        Order.Status.EXPIRED,
        Order.Status.CANCELLED,
    }

    if any(order.status not in allowed for order in orders):
        raise PaymentConflict(
            'One or more orders cannot be cancelled.'
        )

    reservations = {
        order.pk: list(active_reservations(order))
        for order in orders
    }

    product_ids = {
        row.product_id
        for rows in reservations.values()
        for row in rows
    }

    lock_products(sorted(product_ids))

    now = timezone.now()

    for order in orders:
        if order.status == Order.Status.CANCELLED:
            continue

        rows = reservations[order.pk]

        if rows:
            release_reservations(
                order,
                rows,
                now,
                expired=False,
                actor=user,
            )

        order.status = Order.Status.CANCELLED
        order.save(update_fields=['status', 'updated_at'])

        audit(
            user,
            'order_cancel',
            order,
            metadata={'group_id': group.pk},
        )

    audit(
        user,
        'payment_group_orders_cancelled',
        payment,
        metadata={'group_id': group.pk},
    )

    return group


def initiate_group(user, order_ids, provider, idempotency_key):
    from .providers import provider_for
    from .providers.base import (
        ProviderUnavailable,
        ProviderRejected,
    )
    from .services import finish_initiation, apply_result

    adapter = provider_for(provider)

    payment, created = create_group_attempt(
        user,
        order_ids,
        provider,
        idempotency_key,
    )

    if not created:
        if (
            payment.status in ACTIVE
            and payment.provider_reference
        ):
            try:
                result = adapter.get_payment_status(payment)
            except (ProviderUnavailable, ProviderRejected):
                return apply_result(
                    payment.pk,
                    None,
                    verification_error='verification_unavailable',
                ), False

            if result is not None:
                payment = apply_result(payment.pk, result)
            else:
                payment.refresh_from_db()

        return payment, False

    try:
        result = adapter.initiate_payment(payment)
    except ProviderUnavailable:
        return finish_initiation(
            payment.pk,
            uncertain=True,
        ), True
    except ProviderRejected:
        return finish_initiation(payment.pk), True

    return finish_initiation(payment.pk, result), True
