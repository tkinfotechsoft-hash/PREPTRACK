from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from common.serializers import OwnerFKValidationMixin
from common.validators import validate_image_file
from .models import UserProfile, UserSettings

User = get_user_model()


class EmailOrUsernameTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Allow login using either username or email wired to the same Supabase user."""

    def validate(self, attrs):
        identifier = (attrs.get(self.username_field) or "").strip()
        if identifier:
            user = User.objects.filter(
                Q(username__iexact=identifier) | Q(email__iexact=identifier)
            ).first()
            if user:
                attrs[self.username_field] = user.username
        return super().validate(attrs)


class UserProfileSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    active_examination_name = serializers.CharField(
        source="active_examination.name", read_only=True, allow_null=True
    )

    def validate_profile_image(self, value):
        if value:
            validate_image_file(value, max_mb=5)
        return value

    class Meta:
        model = UserProfile
        fields = [
            "id",
            "username",
            "full_name",
            "email",
            "profile_image",
            "bio",
            "active_examination",
            "active_examination_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "username", "created_at", "updated_at"]


class UserSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserSettings
        fields = [
            "id",
            "daily_study_target_hours",
            "preferred_start_time",
            "preferred_end_time",
            "study_days",
            "default_session_duration_minutes",
            "revision_intervals",
            "auto_revision_suggestions",
            "theme_mode",
            "timezone",
            "date_format",
            "week_start_day",
            "browser_notifications_enabled",
            "notify_study_targets",
            "notify_upcoming_tests",
            "notify_revisions_due",
            "notify_overdue_topics",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True, write_only=True)
    new_password = serializers.CharField(required=True, min_length=8, write_only=True)

    def validate_old_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value
