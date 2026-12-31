from django.conf import settings
from django.db import models
from common.models import TimeStampedUUIDModel


class UserProfile(TimeStampedUUIDModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    full_name = models.CharField(max_length=150, blank=True)
    email = models.EmailField(blank=True)
    profile_image = models.ImageField(upload_to="profiles/", null=True, blank=True)
    bio = models.TextField(blank=True)
    active_examination = models.ForeignKey(
        "examinations.Examination",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="active_for_profiles",
    )

    class Meta:
        db_table = "profiles"

    def __str__(self):
        return self.full_name or self.user.username


class UserSettings(TimeStampedUUIDModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="settings",
    )
    # Study Preferences
    daily_study_target_hours = models.DecimalField(max_digits=4, decimal_places=2, default=6.0)
    preferred_start_time = models.TimeField(default="06:00")
    preferred_end_time = models.TimeField(default="22:00")
    study_days = models.JSONField(default=list)  # e.g. ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]
    default_session_duration_minutes = models.PositiveIntegerField(default=60)

    # Revision Preferences
    revision_intervals = models.JSONField(default=list)  # e.g. [1, 7, 15, 30]
    auto_revision_suggestions = models.BooleanField(default=True)

    # Appearance
    theme_mode = models.CharField(
        max_length=20,
        choices=[("dark", "Dark"), ("light", "Light"), ("system", "System")],
        default="dark",
    )

    # Localization
    timezone = models.CharField(max_length=64, default="Asia/Kolkata")
    date_format = models.CharField(max_length=32, default="DD/MM/YYYY")
    week_start_day = models.CharField(
        max_length=16,
        choices=[("Monday", "Monday"), ("Sunday", "Sunday")],
        default="Monday",
    )

    # Notifications
    browser_notifications_enabled = models.BooleanField(default=False)
    notify_study_targets = models.BooleanField(default=True)
    notify_upcoming_tests = models.BooleanField(default=True)
    notify_revisions_due = models.BooleanField(default=True)
    notify_overdue_topics = models.BooleanField(default=True)

    class Meta:
        db_table = "user_settings"

    def save(self, *args, **kwargs):
        if not self.study_days:
            self.study_days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        if not self.revision_intervals:
            self.revision_intervals = [1, 7, 15, 30]
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Settings({self.user.username})"
