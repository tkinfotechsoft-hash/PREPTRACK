from django.db.models import Sum
from rest_framework import serializers
from common.serializers import OwnerFKValidationMixin
from apps.progress.models import StudyLog, TopicProgress
from apps.revisions.models import Revision
from apps.tests.models import TestResult
from .models import DailyGoal


class DailyGoalSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    examination_name = serializers.CharField(source="examination.name", read_only=True, allow_null=True)
    actual_value = serializers.SerializerMethodField()
    progress_percentage = serializers.SerializerMethodField()

    class Meta:
        model = DailyGoal
        fields = [
            "id",
            "examination",
            "examination_name",
            "title",
            "goal_type",
            "target_value",
            "unit",
            "start_date",
            "end_date",
            "status",
            "notes",
            "actual_value",
            "progress_percentage",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_actual_value(self, obj):
        user = obj.user
        s, e = obj.start_date, obj.end_date
        if obj.goal_type in ("daily_study_hours", "weekly_study_hours", "monthly_study_hours"):
            qs = StudyLog.objects.filter(user=user, study_date__gte=s, study_date__lte=e)
            if obj.examination_id:
                qs = qs.filter(examination_id=obj.examination_id)
            mins = qs.aggregate(total=Sum("actual_duration_minutes"))["total"] or 0
            return round(mins / 60.0, 2)
        if obj.goal_type in ("daily_topic_completion", "weekly_syllabus"):
            qs = TopicProgress.objects.filter(
                user=user,
                status__in=["completed", "needs_revision"],
                completion_date__gte=s,
                completion_date__lte=e,
            )
            if obj.examination_id:
                qs = qs.filter(sub_topic__main_topic__subject__examination_id=obj.examination_id)
            return qs.count()
        if obj.goal_type == "monthly_test":
            qs = TestResult.objects.filter(user=user, created_at__date__gte=s, created_at__date__lte=e)
            if obj.examination_id:
                qs = qs.filter(test__examination_id=obj.examination_id)
            return qs.count()
        if obj.goal_type == "revision_target":
            qs = Revision.objects.filter(
                user=user, status="completed", completion_date__gte=s, completion_date__lte=e
            )
            if obj.examination_id:
                qs = qs.filter(examination_id=obj.examination_id)
            return qs.count()
        return 0

    def get_progress_percentage(self, obj):
        actual = self.get_actual_value(obj)
        target = float(obj.target_value or 0)
        if target <= 0:
            return 0.0
        return min(100.0, round((actual / target) * 100.0, 2))
