from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel
from apps.examinations.models import Examination

User = get_user_model()


class DailyGoal(TimeStampedUUIDModel):
    GOAL_TYPE_CHOICES = [
        ("daily_study_hours", "Daily Study-Hour Target"),
        ("weekly_study_hours", "Weekly Study-Hour Target"),
        ("monthly_study_hours", "Monthly Study-Hour Target"),
        ("daily_topic_completion", "Daily Topic-Completion Target"),
        ("weekly_syllabus", "Weekly Syllabus Target"),
        ("monthly_test", "Monthly Test Target"),
        ("revision_target", "Revision Target"),
    ]
    STATUS_CHOICES = [
        ("active", "Active"),
        ("achieved", "Achieved"),
        ("missed", "Missed"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="goals")
    examination = models.ForeignKey(Examination, on_delete=models.SET_NULL, null=True, blank=True, related_name="goals")
    title = models.CharField(max_length=200)
    goal_type = models.CharField(max_length=30, choices=GOAL_TYPE_CHOICES, db_index=True)
    target_value = models.DecimalField(max_digits=8, decimal_places=2)
    unit = models.CharField(max_length=30, default="hours")
    start_date = models.DateField(db_index=True)
    end_date = models.DateField(db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "daily_goals"
        ordering = ["-start_date"]
        indexes = [
            models.Index(fields=["user", "start_date", "end_date"]),
        ]

    def __str__(self):
        return f"{self.title} ({self.target_value} {self.unit})"
