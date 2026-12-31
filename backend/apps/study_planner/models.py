from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel
from apps.examinations.models import Examination
from apps.syllabus.models import Subject, MainTopic, SubTopic, PRIORITY_CHOICES

User = get_user_model()


class StudySchedule(TimeStampedUUIDModel):
    SESSION_TYPE_CHOICES = [
        ("new_learning", "New Learning"),
        ("revision", "Revision"),
        ("practice", "Practice"),
        ("test_preparation", "Test Preparation"),
        ("reading", "Reading"),
        ("current_affairs", "Current Affairs"),
    ]
    STATUS_CHOICES = [
        ("planned", "Planned"),
        ("completed", "Completed"),
        ("partial", "Partially Completed"),
        ("skipped", "Skipped"),
        ("overdue", "Overdue"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="study_schedules")
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name="study_schedules")
    subject = models.ForeignKey(Subject, on_delete=models.SET_NULL, null=True, blank=True, related_name="study_schedules")
    main_topic = models.ForeignKey(MainTopic, on_delete=models.SET_NULL, null=True, blank=True, related_name="study_schedules")
    sub_topic = models.ForeignKey(SubTopic, on_delete=models.SET_NULL, null=True, blank=True, related_name="study_schedules")
    title = models.CharField(max_length=255, blank=True)
    study_date = models.DateField(db_index=True)
    start_time = models.TimeField()
    end_time = models.TimeField()
    planned_duration_minutes = models.PositiveIntegerField(default=60)
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default="medium")
    session_type = models.CharField(max_length=30, choices=SESSION_TYPE_CHOICES, default="new_learning")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="planned", db_index=True)
    description = models.TextField(blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "study_schedules"
        ordering = ["study_date", "start_time"]
        indexes = [
            models.Index(fields=["user", "study_date", "status"]),
            models.Index(fields=["user", "examination", "study_date"]),
        ]

    def __str__(self):
        return f"{self.study_date} {self.start_time} - {self.title or (self.sub_topic.title if self.sub_topic else 'Study')}"
