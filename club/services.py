from django.conf import settings
from django.db.models import Sum

from orders.models import Order
from .models import ClubLevel

# Paid orders earn points; pending, cancelled and expired ones do not.
EARNING_STATUSES = (Order.Status.PAID, Order.Status.PROCESSING, Order.Status.COMPLETED)


def points_for(user):
    spent = Order.objects.filter(user=user, status__in=EARNING_STATUSES).aggregate(total=Sum('total_amount'))['total'] or 0
    return int(spent // settings.CLUB_POINT_UNIT)


def club_status(user):
    points = points_for(user)
    levels = list(ClubLevel.objects.all())
    current = next((level for level in reversed(levels) if level.min_points <= points), None)
    upcoming = next((level for level in levels if level.min_points > points), None)
    return {
        'points': points,
        'level': current,
        'next_level': upcoming,
        'points_to_next': upcoming.min_points - points if upcoming else None,
        'levels': levels,
    }
