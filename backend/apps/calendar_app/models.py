from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel
from apps.examinations.models import Examination

User = get_user_model()


class CalendarEvent(TimeStampedUUIDModel):
    EVENT_TYPE_CHOICES = [
        ("study_session", "Study Session"),
        ("revision", "Revision"),
        ("online_test", "Online Test"),
        ("offline_test", "Offline Test"),
        ("exam_date", "Examination Date"),
        ("personal_goal", "Personal Goal"),
        ("custom", "Custom Activity"),
    ]
    SOURCE_TYPE_CHOICES = [
        ("study_schedule", "Study Schedule"),
        ("revision", "Revision"),
        ("test", "Test"),
        ("examination", "Examination"),
        ("goal", "Goal"),
        ("custom", "Custom"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="calendar_events")
    examination = models.ForeignKey(Examination, on_delete=models.SET_NULL, null=True, blank=True, related_name="calendar_events")
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    event_type = models.CharField(max_length=30, choices=EVENT_TYPE_CHOICES, default="custom", db_index=True)
    start_datetime = models.DateTimeField(db_index=True)
    end_datetime = models.DateTimeField()
    all_day = models.BooleanField(default=False)
    color = models.CharField(max_length=20, default="#7c3aed")
    status = models.CharField(max_length=30, default="scheduled")

    # Source record linkage to prevent duplicates and sync updates
    source_type = models.CharField(max_length=30, choices=SOURCE_TYPE_CHOICES, default="custom", db_index=True)
    source_id = models.UUIDField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "calendar_events"
        ordering = ["start_datetime"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "source_type", "source_id"],
                condition=models.Q(source_id__isnull=False),
                name="unique_calendar_source_record",
            )
        ]
        indexes = [
            models.Index(fields=["user", "start_datetime", "event_type"]),
        ]

    def __str__(self):
        return f"{self.title} ({self.start_datetime})"
