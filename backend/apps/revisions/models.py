from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel
from apps.examinations.models import Examination
from apps.syllabus.models import SubTopic

User = get_user_model()


class Revision(TimeStampedUUIDModel):
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("scheduled", "Scheduled"),
        ("completed", "Completed"),
        ("overdue", "Overdue"),
        ("skipped", "Skipped"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="revisions")
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name="revisions")
    sub_topic = models.ForeignKey(SubTopic, on_delete=models.CASCADE, related_name="revisions")
    revision_number = models.PositiveIntegerField(default=1)
    scheduled_date = models.DateField(db_index=True)
    completion_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending", db_index=True)
    actual_duration_minutes = models.PositiveIntegerField(default=0)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "revisions"
        ordering = ["scheduled_date", "revision_number"]
        indexes = [
            models.Index(fields=["user", "scheduled_date", "status"]),
            models.Index(fields=["user", "sub_topic"]),
        ]

    def __str__(self):
        return f"Rev #{self.revision_number} - {self.sub_topic.title} ({self.scheduled_date})"
