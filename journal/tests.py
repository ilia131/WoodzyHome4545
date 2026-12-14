from datetime import timedelta

from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Article


@override_settings(SITE_URL='https://store.example')
class JournalTests(APITestCase):
    def test_only_published_articles_are_listed_and_in_sitemap(self):
        Article.objects.create(title='منتشرشده', slug='live', excerpt='خلاصه', body='## عنوان\n\n' + 'کلمه ' * 450, is_published=True)
        Article.objects.create(title='پیش‌نویس', slug='draft', excerpt='خلاصه', body='متن')
        Article.objects.create(title='آینده', slug='future', excerpt='خلاصه', body='متن', is_published=True,
                               published_at=timezone.now() + timedelta(days=1))
        listed = self.client.get('/api/v1/articles/').data
        self.assertEqual([row['slug'] for row in listed['results']], ['live'])
        self.assertEqual(listed['results'][0]['read_minutes'], 3)
        self.assertEqual(self.client.get('/api/v1/articles/draft/').status_code, 404)
        self.assertIn('## عنوان', self.client.get('/api/v1/articles/live/').data['body'])
        sitemap = self.client.get('/sitemap.xml').content.decode()
        self.assertIn('https://store.example/journal/live', sitemap)
        self.assertIn('https://store.example/custom-order', sitemap)
        self.assertNotIn('/journal/draft', sitemap)

    def test_seed_command_creates_drafts_once(self):
        call_command('seed_journal', stdout=open('/dev/null', 'w'))
        call_command('seed_journal', stdout=open('/dev/null', 'w'))
        self.assertEqual(Article.objects.count(), 3)
        self.assertFalse(Article.objects.filter(is_published=True).exists())
