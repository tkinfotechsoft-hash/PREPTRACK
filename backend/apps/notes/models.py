from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel
from apps.examinations.models import Examination
from apps.syllabus.models import Subject, MainTopic, SubTopic

User = get_user_model()


class Note(TimeStampedUUIDModel):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notes")
    examination = models.ForeignKey(Examination, on_delete=models.SET_NULL, null=True, blank=True, related_name="notes_list")
    subject = models.ForeignKey(Subject, on_delete=models.SET_NULL, null=True, blank=True, related_name="notes")
    main_topic = models.ForeignKey(MainTopic, on_delete=models.SET_NULL, null=True, blank=True, related_name="notes")
    sub_topic = models.ForeignKey(SubTopic, on_delete=models.SET_NULL, null=True, blank=True, related_name="notes")

    title = models.CharField(max_length=255)
    content = models.TextField()
    tags = models.JSONField(default=list)
    is_pinned = models.BooleanField(default=False, db_index=True)
    is_archived = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "notes"
        ordering = ["-is_pinned", "-updated_at"]
        indexes = [
            models.Index(fields=["user", "is_pinned", "is_archived"]),
        ]

    def __str__(self):
        return self.title
