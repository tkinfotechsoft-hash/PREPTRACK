from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel

User = get_user_model()


class Examination(TimeStampedUUIDModel):
    STATUS_CHOICES = [
        ("planning", "Planning"),
        ("preparing", "Preparing"),
        ("completed", "Completed"),
        ("archived", "Archived"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="examinations")
    name = models.CharField(max_length=200)
    category = models.CharField(max_length=100, blank=True)  # e.g., UPSC, TNPSC, SSC, Banking
    description = models.TextField(blank=True)
    exam_date = models.DateField(null=True, blank=True, db_index=True)
    preparation_start_date = models.DateField(null=True, blank=True)
    target_date = models.DateField(null=True, blank=True)
    syllabus_description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="preparing", db_index=True)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "examinations"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "status"]),
        ]

    def __str__(self):
        return self.name
