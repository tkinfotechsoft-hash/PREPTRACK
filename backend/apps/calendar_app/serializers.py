from rest_framework import serializers
from common.serializers import OwnerFKValidationMixin
from .models import CalendarEvent


class CalendarEventSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    examination_name = serializers.CharField(source="examination.name", read_only=True, allow_null=True)

    class Meta:
        model = CalendarEvent
        fields = [
            "id",
            "examination",
            "examination_name",
            "title",
            "description",
            "event_type",
            "start_datetime",
            "end_datetime",
            "all_day",
            "color",
            "status",
            "source_type",
            "source_id",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
