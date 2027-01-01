from rest_framework import serializers
from common.serializers import OwnerFKValidationMixin
from .models import StudyLog, TopicProgress


class TopicProgressSerializer(serializers.ModelSerializer):
    sub_topic_title = serializers.CharField(source="sub_topic.title", read_only=True)
    main_topic_title = serializers.CharField(source="sub_topic.main_topic.title", read_only=True)
    subject_id = serializers.UUIDField(source="sub_topic.main_topic.subject_id", read_only=True)
    subject_name = serializers.CharField(source="sub_topic.main_topic.subject.name", read_only=True)
    examination_id = serializers.UUIDField(source="sub_topic.main_topic.subject.examination_id", read_only=True)

    class Meta:
        model = TopicProgress
        fields = [
            "id",
            "sub_topic",
            "sub_topic_title",
            "main_topic_title",
            "subject_id",
            "subject_name",
            "examination_id",
            "completion_percentage",
            "status",
            "difficulty_experienced",
            "total_study_minutes",
            "last_studied_date",
            "completion_date",
            "notes",
            "updated_at",
        ]


class StudyLogSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    sub_topic_title = serializers.CharField(source="sub_topic.title", read_only=True, allow_null=True)
    subject_name = serializers.CharField(source="sub_topic.main_topic.subject.name", read_only=True, allow_null=True)
    examination_name = serializers.CharField(source="examination.name", read_only=True)

    class Meta:
        model = StudyLog
        fields = [
            "id",
            "examination",
            "examination_name",
            "sub_topic",
            "sub_topic_title",
            "subject_name",
            "schedule",
            "study_date",
            "actual_duration_minutes",
            "completion_percentage_after",
            "status_after",
            "difficulty_experienced",
            "notes",
            "is_manual_correction",
            "correction_reason",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]
