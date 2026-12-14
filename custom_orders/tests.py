from io import BytesIO

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from accounts.models import User
from .models import CustomOrderRequest

URL = '/api/v1/custom-orders/'
DATA = {'name': 'سارا', 'phone': '09121234567', 'city': 'تهران', 'product_type': 'میز ناهارخوری', 'wood': 'گردو',
        'finish': 'طبیعی', 'width_cm': 180, 'depth_cm': 90, 'height_cm': 75, 'quantity': 1,
        'description': 'میز شش نفره با لبه طبیعی'}


def image():
    buffer = BytesIO()
    Image.new('RGB', (10, 10), 'brown').save(buffer, 'JPEG')
    return SimpleUploadedFile('ref.jpg', buffer.getvalue(), content_type='image/jpeg')


@override_settings(MEDIA_ROOT='/tmp/woodzy-test-media')
class CustomOrderTests(APITestCase):
    def setUp(self):
        cache.clear()

    def test_guest_submits_with_images_and_owner_sees_it_by_phone(self):
        response = self.client.post(URL, {**DATA, 'images': [image(), image()]}, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        item = CustomOrderRequest.objects.get()
        self.assertEqual((item.phone, item.stage, item.attachments.count()), ('+989121234567', 'submitted', 2))
        self.assertEqual(self.client.get(URL).status_code, 401)
        owner = User.objects.create_user('09121234567')
        self.client.force_authenticate(owner)
        self.assertEqual(self.client.get(URL).data['count'], 1)
        self.client.force_authenticate(User.objects.create_user('09121234568'))
        self.assertEqual(self.client.get(URL).data['count'], 0)

    def test_validation_and_read_only_staff_fields(self):
        bad = self.client.post(URL, {**DATA, 'width_cm': 5, 'phone': '123', 'description': 'کوتاه'}, format='json')
        self.assertEqual(bad.status_code, 400)
        self.assertTrue({'width_cm', 'phone', 'description'} <= set(bad.data))
        ok = self.client.post(URL, {**DATA, 'stage': 'closed', 'quote_min': 1}, format='json')
        self.assertEqual((ok.data['stage'], ok.data['quote_min']), ('submitted', None))

    def test_staff_moves_stage_and_quotes(self):
        item_id = self.client.post(URL, DATA, format='json').data['id']
        staff = User.objects.create_user('09121234569', is_staff=True, is_superuser=True)
        self.client.force_authenticate(staff)
        url = f'/api/v1/admin/custom-orders/{item_id}/'
        self.assertEqual(self.client.patch(url, {'quote_min': 10, 'quote_max': 5}, format='json').status_code, 400)
        response = self.client.patch(url, {'stage': 'design', 'quote_min': 10, 'quote_max': 20, 'customer_note': 'رندر ارسال شد',
                                           'name': 'تغییر'}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual((response.data['stage'], response.data['name']), ('design', 'سارا'))
        self.client.force_authenticate(User.objects.create_user('09121234560'))
        self.assertEqual(self.client.get(url).status_code, 403)
