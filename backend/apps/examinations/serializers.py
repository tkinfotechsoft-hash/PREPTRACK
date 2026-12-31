from rest_framework import serializers
from .models import Examination


class ExaminationSerializer(serializers.ModelSerializer):
    subject_count = serializers.IntegerField(source="subjects.count", read_only=True)

    class Meta:
        model = Examination
        fields = [
            "id",
            "name",
            "category",
            "description",
            "exam_date",
            "preparation_start_date",
            "target_date",
            "syllabus_description",
            "status",
            "notes",
            "subject_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
