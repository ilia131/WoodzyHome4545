from unittest.mock import patch

from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from .models import PhoneChallenge, User

REQUEST, VERIFY = '/api/v1/auth/otp/request/', '/api/v1/auth/otp/verify/'


@override_settings(SMS_BACKEND='console')
class OtpTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.sent = []
        patcher = patch('accounts.otp.send_login_code', side_effect=lambda phone, code: self.sent.append(code) or True)
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_new_phone_registers_and_receives_tokens(self):
        response = self.client.post(REQUEST, {'phone': '۰۹۱۲۱۲۳۴۵۶۷'}, format='json')
        self.assertEqual(response.status_code, 202)
        self.assertEqual(self.client.post(REQUEST, {'phone': '09121234567'}, format='json').status_code, 429)
        self.assertNotIn(self.sent[0], PhoneChallenge.objects.get().code_hash)
        result = self.client.post(VERIFY, {'phone': '09121234567', 'code': self.sent[0]}, format='json')
        self.assertEqual(result.status_code, 200)
        self.assertTrue(result.data['created'])
        user = User.objects.get(phone='+989121234567')
        self.assertIsNotNone(user.phone_verified_at)
        self.assertFalse(user.has_usable_password())
        self.assertEqual(AccessToken(result.data['access'])['user_id'], str(user.pk))
        self.assertEqual(self.client.post(VERIFY, {'phone': '09121234567', 'code': self.sent[0]}, format='json').status_code, 400)
        me = self.client.get('/api/v1/auth/me/', HTTP_AUTHORIZATION='Bearer ' + result.data['access'])
        self.assertEqual(me.status_code, 200)

    def test_wrong_codes_lock_the_challenge(self):
        user = User.objects.create_user('09121234567', 'a-strong-passphrase-1')
        self.client.post(REQUEST, {'phone': '09121234567'}, format='json')
        wrong = '00000' if self.sent[0] != '00000' else '11111'
        for _ in range(5):
            self.assertEqual(self.client.post(VERIFY, {'phone': '09121234567', 'code': wrong}, format='json').status_code, 400)
        self.assertEqual(self.client.post(VERIFY, {'phone': '09121234567', 'code': self.sent[0]}, format='json').status_code, 400)
        self.assertTrue(User.objects.get(pk=user.pk).has_usable_password())

    def test_existing_customer_logs_in_but_staff_must_use_password(self):
        User.objects.create_user('09121234567', 'a-strong-passphrase-1')
        self.client.post(REQUEST, {'phone': '09121234567'}, format='json')
        result = self.client.post(VERIFY, {'phone': '09121234567', 'code': self.sent[-1]}, format='json')
        self.assertEqual((result.status_code, result.data['created']), (200, False))
        User.objects.create_user('09121234568', 'a-strong-passphrase-1', is_staff=True)
        self.client.post(REQUEST, {'phone': '09121234568'}, format='json')
        self.assertEqual(self.client.post(VERIFY, {'phone': '09121234568', 'code': self.sent[-1]}, format='json').status_code, 403)

    @override_settings(SMS_BACKEND='disabled')
    def test_disabled_sms_is_unavailable(self):
        self.assertEqual(self.client.post(REQUEST, {'phone': '09121234567'}, format='json').status_code, 503)
