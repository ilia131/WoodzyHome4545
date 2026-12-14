from orders.models import CartItem
from reviews.models import Review
from core.test_catalog import CatalogTestCase
from .models import Product, ProductSpec


class StorefrontFieldTests(CatalogTestCase):
    def test_material_specs_low_stock_and_variants(self):
        Product.objects.filter(pk=self.product.pk).update(material='چوب راش', wood_type='راش', lead_time_days=7,
                                                          variant_group='table', variant_size='۱۰۰')
        sibling = Product.objects.create(title='میز بزرگ', slug='میز-بزرگ', sku='TABLE-2', category=self.category,
                                         short_description='x', description='x', price='150.00', stock=20,
                                         variant_group='table', variant_size='۱۲۰', wood_type='گردو')
        ProductSpec.objects.create(product=self.product, name='ارتفاع', value='۴۵ سانتی‌متر')
        data = self.client.get(self.path).data
        self.assertEqual((data['material'], data['wood_type'], data['lead_time_days']), ('چوب راش', 'راش', 7))
        self.assertEqual(data['stock_remaining'], 4)
        self.assertEqual(data['specs'], [{'name': 'ارتفاع', 'value': '۴۵ سانتی‌متر'}])
        self.assertEqual({row['slug'] for row in data['variants']}, {self.product.slug, sibling.slug})
        listed = {row['slug']: row for row in self.client.get('/api/v1/products/').data['results']}
        self.assertIsNone(listed[sibling.slug]['stock_remaining'])

    def test_wood_and_on_sale_filters(self):
        Product.objects.filter(pk=self.product.pk).update(wood_type='راش')
        Product.objects.create(title='شلف', slug='شلف', sku='SHELF', category=self.category, short_description='x',
                               description='x', price='50.00', stock=2, wood_type='گردو')
        slugs = lambda **query: [row['slug'] for row in self.client.get('/api/v1/products/', query).data['results']]
        self.assertEqual(slugs(wood_type='راش'), [self.product.slug])
        self.assertEqual(set(slugs(wood_type='راش,گردو')), {self.product.slug, 'شلف'})
        self.assertEqual(slugs(on_sale='true'), [self.product.slug])
        self.assertEqual(slugs(on_sale='false'), ['شلف'])

    def test_category_counts_include_subcategories(self):
        rows = {row['slug']: row for row in self.client.get('/api/v1/categories/').data['results']}
        self.assertEqual(rows[self.root.slug]['product_count'], 1)
        self.assertEqual(rows[self.category.slug]['product_count'], 1)
        Product.objects.filter(pk=self.product.pk).update(is_active=False)
        rows = {row['slug']: row for row in self.client.get('/api/v1/categories/').data['results']}
        self.assertEqual(rows[self.root.slug]['product_count'], 0)

    def test_cart_lines_expose_slug_and_image_and_reviews_expose_first_name(self):
        customer = self.user(first_name='مریم')
        CartItem.objects.create(user=customer, product=self.product, quantity=1)
        self.client.force_authenticate(customer)
        line = self.client.get('/api/v1/cart/').data['results'][0]
        self.assertEqual(line['product_slug'], self.product.slug)
        self.assertIsNone(line['product_main_image'])
        Review.objects.create(user=customer, product=self.product, rating=5, title='عالی', comment='خوب بود', is_approved=True)
        review = self.client.get(f'/api/v1/products/{self.product.pk}/reviews/').data['results'][0]
        self.assertEqual(review['author_name'], 'مریم')
