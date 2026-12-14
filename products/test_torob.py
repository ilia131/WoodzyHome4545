from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

import jwt
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from categories.models import Category

from .models import Product, ProductImage


@override_settings(
    ALLOWED_HOSTS=['api.woodzy.example'],
    SITE_URL='https://woodzy.example',
    SEO_MEDIA_URL='https://api.woodzy.example/media',
    CURRENCY='IRR',
    SECURE_SSL_REDIRECT=False,
)
class TorobCatalogTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        category = Category.objects.create(name='میز', slug='tables')
        hidden = Category.objects.create(name='Hidden', slug='hidden', is_active=False)
        child = Category.objects.create(name='Child', slug='child', parent=hidden)
        cls.product = Product.objects.create(
            title='میز چوبی', slug='میز', sku='wood', category=category,
            price=Decimal('100000'), discount_price=Decimal('80000'), stock=2,
            main_image='products/wood.jpg',
        )
        ProductImage.objects.create(product=cls.product, image='products/detail.jpg')
        cls.unavailable = Product.objects.create(
            title='Sold out', slug='sold-out', sku='sold-out', category=category, price=10000,
        )
        cls.hidden = Product.objects.create(
            title='Hidden product', slug='hidden-product', sku='hidden-product', category=child, price=10000,
        )
        cls.inactive = Product.objects.create(
            title='Inactive', slug='inactive', sku='inactive', category=category, price=10000, is_active=False,
        )

    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.key = Ed25519PrivateKey.generate()
        key_patch = patch('products.torob.TOROB_PUBLIC_KEY', self.key.public_key())
        key_patch.start()
        self.addCleanup(key_patch.stop)

    def token(self, **overrides):
        now = timezone.now()
        return jwt.encode({
            'aud': 'api.woodzy.example', 'nbf': now - timedelta(minutes=1),
            'exp': now + timedelta(minutes=1), **overrides,
        }, self.key, algorithm='EdDSA')

    def request(self, payload, **headers):
        return self.client.post(
            reverse('torob-products'), payload, content_type='application/json', secure=True,
            **{
                'HTTP_HOST': 'api.woodzy.example',
                'HTTP_X_TOROB_TOKEN': self.token(),
                'HTTP_X_TOROB_TOKEN_VERSION': '1',
                **headers,
            },
        )

    def test_authentication_requires_torob_signature_claims_and_version(self):
        now = timezone.now()
        wrong_key = Ed25519PrivateKey.generate()
        wrong_signature = jwt.encode(jwt.decode(self.token(), options={'verify_signature': False}),
                                     wrong_key, algorithm='EdDSA')
        for token in (
            '', wrong_signature, self.token(aud='other.example'), self.token(aud=['api.woodzy.example']),
            self.token(exp=now - timedelta(minutes=1)), self.token(nbf=now + timedelta(minutes=1)),
        ):
            self.assertEqual(self.request({'page': 1, 'sort': 'date_added_desc'},
                                          HTTP_X_TOROB_TOKEN=token).status_code, 401)
        self.assertEqual(self.request({'page': 1, 'sort': 'date_added_desc'},
                                      HTTP_X_TOROB_TOKEN_VERSION='2').status_code, 401)

    def test_lookup_returns_public_stock_prices_and_absolute_urls(self):
        response = self.request({'page_uniques': [str(row.pk) for row in (
            self.product, self.unavailable, self.hidden, self.inactive,
        )] + ['99999999999999999999']})
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result['api_version'], 'torob_api_v3')
        self.assertEqual(result['total'], 2)
        product, unavailable = result['products']
        self.assertEqual(product['current_price'], 8000)
        self.assertEqual(product['old_price'], 10000)
        self.assertTrue(product['availability'])
        self.assertEqual(product['image_links'], [
            'https://api.woodzy.example/media/products/wood.jpg',
            'https://api.woodzy.example/media/products/detail.jpg',
        ])
        lookup = self.request({'page_urls': [product['page_url'] + '/', 'https://other.example/products/میز']})
        self.assertEqual(lookup.json()['products'], [product])
        self.assertFalse(unavailable['availability'])
        self.assertEqual(unavailable['current_price'], 0)
        self.assertEqual(self.request({'page_uniques': ['missing']}).json()['products'], [])

    @override_settings(CURRENCY='IRT')
    def test_toman_catalog_prices_are_not_converted(self):
        result = self.request({'page_uniques': [str(self.product.pk)]}).json()
        self.assertEqual(result['products'][0]['current_price'], 80000)

    def test_page_and_cursor_pagination(self):
        Product.objects.bulk_create([
            Product(title=f'Product {i}', slug=f'row-{i}', sku=f'row-{i}', category=self.product.category, price=100)
            for i in range(101)
        ])
        for sort in ('date_added_desc', 'date_updated_desc'):
            first = self.request({'page': 1, 'sort': sort}).json()
            last = self.request({'page': 2, 'sort': sort}).json()
            self.assertEqual((first['total'], first['max_pages'], len(first['products'])), (103, 2, 100))
            self.assertEqual((last['current_page'], len(last['products'])), (2, 3))
        first = self.request({'sort': 'product_id_desc'}).json()
        last = self.request({'sort': 'product_id_desc', 'cursor': first['next_cursor']}).json()
        ids = [int(row['page_unique']) for batch in (first, last) for row in batch['products']]
        self.assertEqual(len(ids), 103)
        self.assertEqual(ids, sorted(set(ids), reverse=True))
        self.assertIsNone(last['next_cursor'])

    def test_invalid_request_returns_torob_error(self):
        self.assertEqual(self.request({'page': 1}).json(), {'error': 'sort parameter is not provided'})
        for data in (
            {'sort': []}, {'page': True, 'sort': 'date_added_desc'},
            {'sort': 'product_id_desc', 'page': 1}, {'page_urls': []},
            {'page_uniques': [1]}, {'page_uniques': ['1'], 'page': 1},
            {'sort': 'product_id_desc', 'cursor': ''}, '{',
        ):
            response = self.request(data)
            self.assertEqual(response.status_code, 400)
            self.assertIn('error', response.json())
