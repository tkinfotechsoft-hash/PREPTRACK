from rest_framework import serializers
from common.serializers import OwnerFKValidationMixin
from common.validators import validate_image_file
from .models import TestType, Test, QuestionBank, TestAttempt, TestAnswer, TestResult


class TestTypeSerializer(serializers.ModelSerializer):
    usage_count = serializers.IntegerField(source="tests.count", read_only=True)

    class Meta:
        model = TestType
        fields = [
            "id",
            "name",
            "description",
            "default_duration_minutes",
            "default_total_marks",
            "default_question_count",
            "default_negative_marking",
            "default_pass_percentage",
            "is_active",
            "usage_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class TestSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    test_type_name = serializers.CharField(source="test_type.name", read_only=True)
    examination_name = serializers.CharField(source="examination.name", read_only=True)
    subject_name = serializers.CharField(source="subject.name", read_only=True, allow_null=True)
    main_topic_title = serializers.CharField(source="main_topic.title", read_only=True, allow_null=True)
    question_count = serializers.IntegerField(source="questions.count", read_only=True)

    class Meta:
        model = Test
        fields = [
            "id",
            "name",
            "test_type",
            "test_type_name",
            "examination",
            "examination_name",
            "subject",
            "subject_name",
            "main_topic",
            "main_topic_title",
            "related_subtopics",
            "test_date",
            "start_time",
            "duration_minutes",
            "maximum_marks",
            "total_questions",
            "marks_per_correct",
            "negative_marks",
            "pass_percentage",
            "instructions",
            "description",
            "test_mode",
            "status",
            "question_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class QuestionBankSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    subject_name = serializers.CharField(source="subject.name", read_only=True, allow_null=True)

    def validate_question_image(self, value):
        if value:
            validate_image_file(value, max_mb=5)
        return value

    class Meta:
        model = QuestionBank
        fields = [
            "id",
            "test",
            "examination",
            "subject",
            "subject_name",
            "sub_topic",
            "question_text",
            "question_image",
            "difficulty",
            "option_a",
            "option_b",
            "option_c",
            "option_d",
            "correct_answer",
            "explanation",
            "marks",
            "negative_marks",
            "display_order",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class QuestionAttemptSerializer(serializers.ModelSerializer):
    """Serializer used during an active online MCQ attempt — never exposes correct_answer or explanation."""

    class Meta:
        model = QuestionBank
        fields = [
            "id",
            "question_text",
            "question_image",
            "difficulty",
            "option_a",
            "option_b",
            "option_c",
            "option_d",
            "marks",
            "negative_marks",
            "display_order",
        ]


class TestAnswerSerializer(serializers.ModelSerializer):
    class Meta:
        model = TestAnswer
        fields = [
            "id",
            "question",
            "selected_option",
            "is_marked_for_review",
            "is_correct",
            "marks_awarded",
        ]


class TestAttemptSerializer(serializers.ModelSerializer):
    answers = TestAnswerSerializer(many=True, read_only=True)

    class Meta:
        model = TestAttempt
        fields = [
            "id",
            "test",
            "started_at",
            "expires_at",
            "submitted_at",
            "status",
            "time_taken_seconds",
            "answers",
        ]


class TestResultSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    test_name = serializers.CharField(source="test.name", read_only=True)
    test_type_name = serializers.CharField(source="test.test_type.name", read_only=True)
    examination_name = serializers.CharField(source="test.examination.name", read_only=True)
    subject_name = serializers.CharField(source="test.subject.name", read_only=True, allow_null=True)
    test_date = serializers.DateField(source="test.test_date", read_only=True, allow_null=True)

    class Meta:
        model = TestResult
        fields = [
            "id",
            "test",
            "test_name",
            "test_type_name",
            "examination_name",
            "subject_name",
            "test_date",
            "attempt",
            "source_mode",
            "total_questions",
            "attempted_count",
            "correct_count",
            "incorrect_count",
            "unattempted_count",
            "maximum_marks",
            "marks_obtained",
            "score_percentage",
            "accuracy_percentage",
            "time_taken_minutes",
            "difficulty",
            "performance_notes",
            "weak_topics",
            "improvement_areas",
            "modification_history",
            "passed",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class ManualTestResultInputSerializer(serializers.Serializer):
    test = serializers.UUIDField()
    total_questions = serializers.IntegerField(min_value=1)
    attempted_count = serializers.IntegerField(min_value=0)
    correct_count = serializers.IntegerField(min_value=0)
    incorrect_count = serializers.IntegerField(min_value=0)
    unattempted_count = serializers.IntegerField(min_value=0)
    marks_obtained = serializers.DecimalField(max_digits=7, decimal_places=2)
    maximum_marks = serializers.DecimalField(max_digits=7, decimal_places=2, min_value=1)
    time_taken_minutes = serializers.IntegerField(min_value=0, default=0)
    difficulty = serializers.CharField(required=False, allow_blank=True, default="medium")
    performance_notes = serializers.CharField(required=False, allow_blank=True, default="")
    weak_topics = serializers.CharField(required=False, allow_blank=True, default="")
    improvement_areas = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        total = attrs["total_questions"]
        if attrs["correct_count"] + attrs["incorrect_count"] + attrs["unattempted_count"] != total:
            raise serializers.ValidationError(
                "Correct + Incorrect + Unattempted must equal Total Questions."
            )
        if attrs["attempted_count"] != attrs["correct_count"] + attrs["incorrect_count"]:
            raise serializers.ValidationError(
                "Attempted must equal Correct + Incorrect."
            )
        if attrs["marks_obtained"] > attrs["maximum_marks"]:
            raise serializers.ValidationError(
                "Marks obtained cannot exceed maximum marks."
            )
        return attrs
