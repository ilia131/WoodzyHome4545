"""Passwordless login with a one-time SMS code (request → verify → JWT pair, same as password login)."""
import hashlib
import hmac
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import generics, serializers
from rest_framework.exceptions import PermissionDenied, Throttled, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from core.admin_api import audit
from core.sms import SmsUnavailable, require_sms, send_login_code
from .api import SessionLoginSerializer
from .models import PhoneChallenge, User
from .recovery import valid_phone

CODE_LENGTH = 5
RESEND_SECONDS = 60
INVALID = 'کد واردشده نادرست یا منقضی است.'


def code_hash(phone, code):
    return hmac.new(settings.SECRET_KEY.encode(), f'otp:{phone}:{code}'.encode(), hashlib.sha256).hexdigest()


class OtpRequestSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=32, validators=[valid_phone])


class OtpRequestResultSerializer(serializers.Serializer):
    expires_in = serializers.IntegerField()
    resend_in = serializers.IntegerField()
    code_length = serializers.IntegerField()


class OtpVerifySerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=32, validators=[valid_phone])
    code = serializers.RegexField(r'^[0-9۰-۹]{4,8}$', max_length=8)


class OtpTokensSerializer(serializers.Serializer):
    refresh = serializers.CharField()
    access = serializers.CharField()
    created = serializers.BooleanField(help_text='True when this login created the account.')


class PublicOtp(generics.GenericAPIView):
    authentication_classes = []
    permission_classes = [AllowAny]


class OtpRequest(PublicOtp):
    serializer_class = OtpRequestSerializer
    throttle_scope = 'otp_request'

    @extend_schema(responses={202: OtpRequestResultSerializer, 429: None, 503: None})
    def post(self, request):
        require_sms()
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        phone = valid_phone(data.validated_data['phone'])
        now = timezone.now()
        with transaction.atomic():
            recent = PhoneChallenge.objects.select_for_update().filter(
                phone=phone, consumed_at__isnull=True, created_at__gt=now - timedelta(seconds=RESEND_SECONDS)).first()
            if recent:
                raise Throttled(wait=RESEND_SECONDS - int((now - recent.created_at).total_seconds()))
            if PhoneChallenge.objects.filter(phone=phone, created_at__gt=now - timedelta(hours=1)).count() >= 8:
                raise Throttled(wait=3600)
            code = ''.join(secrets.choice('0123456789') for _ in range(CODE_LENGTH))
            PhoneChallenge.objects.filter(phone=phone, consumed_at__isnull=True).update(consumed_at=now)
            PhoneChallenge.objects.create(phone=phone, code_hash=code_hash(phone, code),
                                          expires_at=now + timedelta(seconds=settings.OTP_TTL_SECONDS))
        if not send_login_code(phone, code):
            raise SmsUnavailable()
        return Response({'expires_in': settings.OTP_TTL_SECONDS, 'resend_in': RESEND_SECONDS, 'code_length': CODE_LENGTH},
                        status=202)


def _ascii_digits(value):
    return value.translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹', '0123456789'))


class OtpVerify(PublicOtp):
    serializer_class = OtpVerifySerializer
    throttle_scope = 'otp_verify'

    @extend_schema(responses={200: OtpTokensSerializer, 400: None, 403: None})
    def post(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        phone = valid_phone(data.validated_data['phone'])
        code = _ascii_digits(data.validated_data['code'])
        now = timezone.now()
        with transaction.atomic():
            challenge = PhoneChallenge.objects.select_for_update().filter(
                phone=phone, consumed_at__isnull=True, expires_at__gt=now).first()
            if challenge is None or challenge.attempts >= settings.OTP_MAX_ATTEMPTS:
                raise ValidationError({'code': [INVALID]})
            if not hmac.compare_digest(challenge.code_hash, code_hash(phone, code)):
                challenge.attempts += 1
                challenge.save(update_fields=['attempts'])
                return Response({'code': [INVALID]}, status=400)
            challenge.consumed_at = now
            challenge.save(update_fields=['consumed_at'])
            user, created = self.account(phone, now)
        if user.is_staff:
            # Staff keep password sign-in so a SIM swap alone cannot open the admin.
            raise PermissionDenied('Staff accounts must sign in with their password.')
        if not user.is_active:
            raise PermissionDenied('This account is inactive.')
        refresh = SessionLoginSerializer.get_token(user)
        audit(user, 'otp_login', user, metadata={'created': created})
        return Response({'refresh': str(refresh), 'access': str(refresh.access_token), 'created': created})

    @staticmethod
    def account(phone, now):
        user = User.objects.select_for_update().filter(phone=phone).first()
        created = False
        if user is None:
            try:
                with transaction.atomic():
                    user = User.objects.create_user(phone, None)
                    created = True
            except IntegrityError:
                user = User.objects.select_for_update().get(phone=phone)
        if user.phone_verified_at is None:
            user.phone_verified_at = now
            user.save(update_fields=['phone_verified_at'])
        return user, created
