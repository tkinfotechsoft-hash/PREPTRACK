from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel

User = get_user_model()


class Notification(TimeStampedUUIDModel):
    TYPE_CHOICES = [
        ("study_target", "Study Target"),
        ("upcoming_test", "Upcoming Test"),
        ("revision_due", "Revision Due"),
        ("overdue_topic", "Overdue Topic"),
        ("missed_schedule", "Missed Schedule"),
        ("goal_completed", "Goal Completed"),
        ("exam_date", "Examination Date"),
        ("system", "System"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(max_length=30, choices=TYPE_CHOICES, default="system", db_index=True)
    is_read = models.BooleanField(default=False, db_index=True)
    link_url = models.CharField(max_length=255, blank=True)
    source_key = models.CharField(max_length=120, blank=True, db_index=True)

    class Meta:
        db_table = "notifications"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "is_read"]),
        ]

    def __str__(self):
        return self.title
