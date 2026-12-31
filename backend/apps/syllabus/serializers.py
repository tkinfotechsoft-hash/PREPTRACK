from rest_framework import serializers
from common.serializers import OwnerFKValidationMixin
from .models import Subject, MainTopic, SubTopic
from .services import get_subtopic_percentage, get_main_topic_percentage, get_subject_percentage


class SubTopicSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    completion_percentage = serializers.SerializerMethodField()
    subject_id = serializers.UUIDField(source="main_topic.subject_id", read_only=True)
    subject_name = serializers.CharField(source="main_topic.subject.name", read_only=True)
    main_topic_title = serializers.CharField(source="main_topic.title", read_only=True)
    examination_id = serializers.UUIDField(source="main_topic.subject.examination_id", read_only=True)

    class Meta:
        model = SubTopic
        fields = [
            "id",
            "main_topic",
            "main_topic_title",
            "subject_id",
            "subject_name",
            "examination_id",
            "title",
            "description",
            "estimated_duration_minutes",
            "difficulty",
            "priority",
            "display_order",
            "status",
            "completion_percentage",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_completion_percentage(self, obj):
        return get_subtopic_percentage(obj)


class MainTopicSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    sub_topics = SubTopicSerializer(many=True, read_only=True)
    progress_summary = serializers.SerializerMethodField()
    subject_name = serializers.CharField(source="subject.name", read_only=True)

    class Meta:
        model = MainTopic
        fields = [
            "id",
            "subject",
            "subject_name",
            "title",
            "description",
            "estimated_study_hours",
            "priority",
            "display_order",
            "status",
            "progress_summary",
            "sub_topics",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_progress_summary(self, obj):
        return get_main_topic_percentage(obj)


class SubjectSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    progress_summary = serializers.SerializerMethodField()
    examination_name = serializers.CharField(source="examination.name", read_only=True)
    is_active = serializers.BooleanField(default=True)

    class Meta:
        model = Subject
        fields = [
            "id",
            "examination",
            "examination_name",
            "name",
            "description",
            "priority",
            "display_order",
            "is_active",
            "is_archived",
            "progress_summary",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_progress_summary(self, obj):
        return get_subject_percentage(obj)
