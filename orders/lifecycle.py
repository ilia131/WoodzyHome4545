from django.db import transaction
from django.shortcuts import get_object_or_404

from core.admin_api import audit
from .inventory import InventoryConflict, cancel_locked_order
from .models import Order, OrderEvent

FULFILLMENT = {
    Order.Status.PAID: Order.Status.PROCESSING,
    Order.Status.PROCESSING: Order.Status.COMPLETED,
}


@transaction.atomic
def staff_transition(actor, order_id, expected_status, status):
    order = get_object_or_404(Order.objects.select_for_update(), pk=order_id)
    if order.status != expected_status:
        raise InventoryConflict('Order status changed. Reload it before retrying.')
    if status == Order.Status.CANCELLED and order.status == Order.Status.PENDING_PAYMENT:
        result = cancel_locked_order(order, actor)
        if result is not None:
            OrderEvent.objects.create(order=order, kind=OrderEvent.Kind.STATUS, value=status, actor=actor)
        return result
    if FULFILLMENT.get(order.status) != status:
        raise InventoryConflict('This transition is not allowed.')
    order.status = status
    order.save(update_fields=['status', 'updated_at'])
    OrderEvent.objects.create(order=order, kind=OrderEvent.Kind.STATUS, value=status, actor=actor)
    audit(actor, 'order_status_change', order, metadata={'from': expected_status, 'to': status})
    return order


@transaction.atomic
def staff_fulfillment(actor, order_id, stage, tracking_code=None):
    """Move a PROCESSING order through workshop → shipped. Delivery is the existing PROCESSING → COMPLETED step."""
    order = get_object_or_404(Order.objects.select_for_update(), pk=order_id)
    if order.status != Order.Status.PROCESSING:
        raise InventoryConflict('Fulfilment stages apply only to orders in processing.')
    order_rank = {'': 0, 'workshop': 1, 'shipped': 2}
    if order_rank[stage] < order_rank[order.fulfillment_stage]:
        raise InventoryConflict('Fulfilment stages can only move forward.')
    if stage == Order.Fulfillment.SHIPPED and not (tracking_code or order.tracking_code):
        raise InventoryConflict('A tracking code is required to mark the order as shipped.')
    changed = stage != order.fulfillment_stage
    order.fulfillment_stage = stage
    if tracking_code is not None:
        order.tracking_code = tracking_code
    order.save(update_fields=['fulfillment_stage', 'tracking_code', 'updated_at'])
    if changed:
        OrderEvent.objects.create(order=order, kind=OrderEvent.Kind.FULFILLMENT, value=stage, actor=actor)
    audit(actor, 'order_fulfillment_change', order, metadata={'stage': stage, 'tracking_code': order.tracking_code})
    return order
