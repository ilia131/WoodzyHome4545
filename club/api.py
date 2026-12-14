from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework import generics, serializers
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import ClubLevel
from .services import club_status


class LevelSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClubLevel
        fields = ('id', 'name', 'min_points', 'perks')


class ClubStatusSerializer(serializers.Serializer):
    points = serializers.IntegerField()
    point_unit = serializers.IntegerField(help_text='Paid order amount, in the store currency, that earns one point.')
    currency = serializers.CharField()
    level = LevelSerializer(allow_null=True)
    next_level = LevelSerializer(allow_null=True)
    points_to_next = serializers.IntegerField(allow_null=True)
    levels = LevelSerializer(many=True)


class ClubLevels(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = LevelSerializer
    pagination_class = None
    queryset = ClubLevel.objects.all()


class ClubStatus(generics.GenericAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ClubStatusSerializer

    @extend_schema(responses={200: ClubStatusSerializer})
    def get(self, request):
        data = {**club_status(request.user), 'point_unit': settings.CLUB_POINT_UNIT, 'currency': settings.CURRENCY}
        response = Response(self.get_serializer(data).data)
        response['Cache-Control'] = 'private, no-store'
        return response
