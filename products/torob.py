import json
import re
from decimal import ROUND_HALF_UP
from urllib.parse import unquote, urlsplit

import jwt
from django.conf import settings
from django.core.exceptions import RequestDataTooBig
from django.core.paginator import Paginator
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from seo.services import image_url, product_url

from .selectors import visible_products


TOROB_PUBLIC_KEY = """-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAt6Mu4T0pBORY11W+QeM35UsmLO3vsf+6yKpFDEImFk0=
-----END PUBLIC KEY-----
"""
PAGE_SIZE = 100
PAGE_SORTS = {
    'date_added_desc': ('-created_at', '-pk'),
    'date_updated_desc': ('-updated_at', '-pk'),
}


def authorized(request):
    token = request.headers.get('X-Torob-Token')
    if not token or request.headers.get('X-Torob-Token-Version') != '1':
        return False
    try:
        jwt.decode(
            token,
            TOROB_PUBLIC_KEY,
            algorithms=['EdDSA'],
            audience=request.get_host(),
            options={'require': ['aud', 'exp', 'nbf'], 'strict_aud': True},
        )
    except (jwt.InvalidTokenError, TypeError, ValueError, OverflowError):
        return False
    return True


def decimal_id(value):
    if re.fullmatch(r'[1-9][0-9]{0,18}', value):
        number = int(value)
        if number <= 2**63 - 1:
            return number
    return None


def product_slug(value):
    site = urlsplit(settings.SITE_URL)
    try:
        url = urlsplit(value)
    except ValueError:
        return None
    prefix = site.path.rstrip('/') + '/products/'
    path = unquote(url.path)
    if (url.scheme, url.netloc.lower()) == (site.scheme, site.netloc.lower()) and path.startswith(prefix):
        slug = path[len(prefix):].removesuffix('/')
        if slug and '/' not in slug and '\x00' not in slug:
            return slug
    return None


def toman(amount):
    if settings.CURRENCY == 'IRR':
        amount /= 10
    if amount == 0:
        return 0
    # Torob interprets zero as free for stock that is available.
    return max(1, int(amount.to_integral_value(rounding=ROUND_HALF_UP)))


def product_data(product, request):
    images = [product.main_image, *(entry.image for entry in product.gallery.all())]
    links = list(dict.fromkeys(image_url(field, request) for field in images if field))
    current_price = toman(product.effective_price) if product.in_stock else 0
    old_price = toman(product.price)
    return {
        'page_unique': str(product.pk),
        'page_url': product_url(product),
        'title': product.title,
        'current_price': current_price,
        'old_price': old_price if product.in_stock and old_price > current_price else None,
        'availability': product.in_stock,
        'category_name': product.category.name,
        'image_links': links,
        'short_desc': product.short_description,
        'spec': {},
        'date_added': product.created_at.isoformat(),
        'date_updated': product.updated_at.isoformat(),
    }


def product_rows(params):
    queryset = visible_products().select_related('category').prefetch_related('gallery')
    keys = params.keys()
    for key, field, parse in (
        ('page_urls', 'slug', product_slug),
        ('page_uniques', 'pk', decimal_id),
    ):
        if keys == {key}:
            values = params[key]
            if not isinstance(values, list) or not values or any(
                not isinstance(value, str) or not value for value in values
            ):
                raise ValueError(f'{key} must be a non-empty list of strings')
            rows = list(queryset.filter(**{f'{field}__in': [parse(value) for value in values]}).order_by('pk'))
            return rows, {'current_page': 1, 'total': len(rows), 'max_pages': 1}

    sort = params.get('sort')
    if sort == 'product_id_desc' and keys in ({'sort'}, {'sort', 'cursor'}):
        if 'cursor' in params:
            cursor = params['cursor']
            if not isinstance(cursor, str) or (cursor_id := decimal_id(cursor)) is None:
                raise ValueError('cursor must be a valid product cursor')
            queryset = queryset.filter(pk__lt=cursor_id)
        rows = list(queryset.order_by('-pk')[:PAGE_SIZE + 1])
        next_cursor = str(rows[PAGE_SIZE - 1].pk) if len(rows) > PAGE_SIZE else None
        return rows[:PAGE_SIZE], {'total': None, 'max_pages': None, 'next_cursor': next_cursor}

    if 'sort' not in params:
        raise ValueError('sort parameter is not provided')
    if not isinstance(sort, str) or sort not in PAGE_SORTS or keys != {'page', 'sort'}:
        raise ValueError('invalid pagination parameters')
    page = params['page']
    if type(page) is not int or page < 1:
        raise ValueError('page must be an integer greater than zero')
    paginator = Paginator(queryset.order_by(*PAGE_SORTS[sort]), PAGE_SIZE)
    rows = paginator.page(page).object_list if page <= paginator.num_pages else []
    return rows, {'current_page': page, 'total': paginator.count, 'max_pages': paginator.num_pages}


@csrf_exempt
@never_cache
@require_POST
def products(request):
    if not authorized(request):
        return JsonResponse({'error': 'invalid Torob token'}, status=401)
    if request.content_type != 'application/json':
        return JsonResponse({'error': 'Content-Type must be application/json'}, status=400)
    try:
        params = json.loads(request.body)
    except RequestDataTooBig:
        return JsonResponse({'error': 'request body is too large'}, status=400)
    except (ValueError, RecursionError):
        return JsonResponse({'error': 'invalid JSON'}, status=400)
    if not isinstance(params, dict):
        return JsonResponse({'error': 'request body must be a JSON object'}, status=400)
    try:
        rows, metadata = product_rows(params)
    except ValueError as error:
        return JsonResponse({'error': str(error)}, status=400)
    return JsonResponse({
        'api_version': 'torob_api_v3',
        'next_cursor': None,
        **metadata,
        'products': [product_data(product, request) for product in rows],
    })
