from rest_framework import serializers
from common.serializers import OwnerFKValidationMixin
from .models import Revision


class RevisionSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    sub_topic_title = serializers.CharField(source="sub_topic.title", read_only=True)
    subject_name = serializers.CharField(source="sub_topic.main_topic.subject.name", read_only=True)
    examination_name = serializers.CharField(source="examination.name", read_only=True)

    class Meta:
        model = Revision
        fields = [
            "id",
            "examination",
            "examination_name",
            "sub_topic",
            "sub_topic_title",
            "subject_name",
            "revision_number",
            "scheduled_date",
            "completion_date",
            "status",
            "actual_duration_minutes",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
