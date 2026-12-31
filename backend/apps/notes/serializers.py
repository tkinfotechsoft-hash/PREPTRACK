from rest_framework import serializers
from common.serializers import OwnerFKValidationMixin
from .models import Note


class NoteSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    examination_name = serializers.CharField(source="examination.name", read_only=True, allow_null=True)
    subject_name = serializers.CharField(source="subject.name", read_only=True, allow_null=True)
    main_topic_title = serializers.CharField(source="main_topic.title", read_only=True, allow_null=True)
    sub_topic_title = serializers.CharField(source="sub_topic.title", read_only=True, allow_null=True)

    class Meta:
        model = Note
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
            "content",
            "tags",
            "is_pinned",
            "is_archived",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
