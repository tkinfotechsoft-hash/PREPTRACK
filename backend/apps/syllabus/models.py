from django.contrib.auth import get_user_model
from django.db import models
from common.models import TimeStampedUUIDModel
from apps.examinations.models import Examination

User = get_user_model()

PRIORITY_CHOICES = [
    ("low", "Low"),
    ("medium", "Medium"),
    ("high", "High"),
    ("critical", "Critical"),
]


class Subject(TimeStampedUUIDModel):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="subjects")
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name="subjects")
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default="medium")
    display_order = models.PositiveIntegerField(default=0, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_archived = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "subjects"
        ordering = ["display_order", "name"]
        indexes = [
            models.Index(fields=["user", "examination", "is_active"]),
        ]

    def __str__(self):
        return f"{self.examination.name} - {self.name}"


class MainTopic(TimeStampedUUIDModel):
    STATUS_CHOICES = [
        ("active", "Active"),
        ("completed", "Completed"),
        ("archived", "Archived"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="main_topics")
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name="main_topics")
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    estimated_study_hours = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default="medium")
    display_order = models.PositiveIntegerField(default=0, db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active", db_index=True)

    class Meta:
        db_table = "main_topics"
        ordering = ["display_order", "title"]
        indexes = [
            models.Index(fields=["user", "subject", "status"]),
        ]

    def __str__(self):
        return f"{self.subject.name} > {self.title}"


class SubTopic(TimeStampedUUIDModel):
    DIFFICULTY_CHOICES = [
        ("easy", "Easy"),
        ("medium", "Medium"),
        ("hard", "Hard"),
        ("very_hard", "Very Hard"),
    ]
    STATUS_CHOICES = [
        ("not_started", "Not Started"),
        ("in_progress", "In Progress"),
        ("completed", "Completed"),
        ("needs_revision", "Needs Revision"),
        ("archived", "Archived"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sub_topics")
    main_topic = models.ForeignKey(MainTopic, on_delete=models.CASCADE, related_name="sub_topics")
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    estimated_duration_minutes = models.PositiveIntegerField(default=60)
    difficulty = models.CharField(max_length=20, choices=DIFFICULTY_CHOICES, default="medium")
    priority = models.CharField(max_length=20, choices=PRIORITY_CHOICES, default="medium")
    display_order = models.PositiveIntegerField(default=0, db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="not_started", db_index=True)

    class Meta:
        db_table = "sub_topics"
        ordering = ["display_order", "title"]
        indexes = [
            models.Index(fields=["user", "main_topic", "status"]),
        ]

    def __str__(self):
        return self.title
