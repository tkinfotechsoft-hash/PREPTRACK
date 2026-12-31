from datetime import datetime
from rest_framework import serializers
from common.serializers import OwnerFKValidationMixin
from .models import StudySchedule


class StudyScheduleSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    examination_name = serializers.CharField(source="examination.name", read_only=True)
    subject_name = serializers.CharField(source="subject.name", read_only=True, allow_null=True)
    main_topic_title = serializers.CharField(source="main_topic.title", read_only=True, allow_null=True)
    sub_topic_title = serializers.CharField(source="sub_topic.title", read_only=True, allow_null=True)

    class Meta:
        model = StudySchedule
        fields = [
            "id",
            "examination",
            "examination_name",
            "subject",
            "subject_name",
            "main_topic",
            "main_topic_title",
            "sub_topic",
            "sub_topic_title",
            "title",
            "study_date",
            "start_time",
            "end_time",
            "planned_duration_minutes",
            "priority",
            "session_type",
            "status",
            "description",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, attrs):
        start_time = attrs.get("start_time") or getattr(self.instance, "start_time", None)
        end_time = attrs.get("end_time") or getattr(self.instance, "end_time", None)
        if start_time and end_time and end_time <= start_time:
            raise serializers.ValidationError({"end_time": "End time must be after start time."})
        if start_time and end_time and not attrs.get("planned_duration_minutes"):
            delta = datetime.combine(datetime.today(), end_time) - datetime.combine(datetime.today(), start_time)
            attrs["planned_duration_minutes"] = max(1, int(delta.total_seconds() // 60))
        return attrs
