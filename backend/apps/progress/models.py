from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel
from apps.examinations.models import Examination
from apps.syllabus.models import SubTopic
from apps.study_planner.models import StudySchedule

User = get_user_model()


class TopicProgress(TimeStampedUUIDModel):
    STATUS_CHOICES = [
        ("not_started", "Not Started"),
        ("in_progress", "In Progress"),
        ("completed", "Completed"),
        ("needs_revision", "Needs Revision"),
        ("skipped", "Skipped"),
    ]
    DIFFICULTY_CHOICES = [
        ("easy", "Easy"),
        ("medium", "Medium"),
        ("hard", "Hard"),
        ("very_hard", "Very Hard"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="topic_progress_records")
    sub_topic = models.OneToOneField(SubTopic, on_delete=models.CASCADE, related_name="progress_record")
    completion_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="not_started", db_index=True)
    difficulty_experienced = models.CharField(max_length=20, choices=DIFFICULTY_CHOICES, default="medium")
    total_study_minutes = models.PositiveIntegerField(default=0)
    last_studied_date = models.DateField(null=True, blank=True)
    completion_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "topic_progress"
        indexes = [
            models.Index(fields=["user", "status"]),
        ]

    def __str__(self):
        return f"{self.sub_topic.title}: {self.completion_percentage}%"


class StudyLog(TimeStampedUUIDModel):
    STATUS_CHOICES = TopicProgress.STATUS_CHOICES
    DIFFICULTY_CHOICES = TopicProgress.DIFFICULTY_CHOICES

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="study_logs")
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name="study_logs")
    sub_topic = models.ForeignKey(SubTopic, on_delete=models.SET_NULL, null=True, blank=True, related_name="study_logs")
    schedule = models.ForeignKey(StudySchedule, on_delete=models.SET_NULL, null=True, blank=True, related_name="study_logs")
    study_date = models.DateField(db_index=True)
    actual_duration_minutes = models.PositiveIntegerField(default=0)
    completion_percentage_after = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    status_after = models.CharField(max_length=20, choices=STATUS_CHOICES, default="in_progress")
    difficulty_experienced = models.CharField(max_length=20, choices=DIFFICULTY_CHOICES, default="medium")
    notes = models.TextField(blank=True)
    is_manual_correction = models.BooleanField(default=False)
    correction_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        db_table = "study_logs"
        ordering = ["-study_date", "-created_at"]
        indexes = [
            models.Index(fields=["user", "study_date"]),
            models.Index(fields=["user", "examination", "study_date"]),
        ]

    def __str__(self):
        return f"Log({self.study_date}, {self.actual_duration_minutes}m)"
