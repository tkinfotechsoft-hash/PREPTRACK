from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from common.serializers import OwnerFKValidationMixin
from common.validators import validate_image_file
from .models import UserProfile, UserSettings
from .supabase_auth import (
    authenticate_with_supabase,
    is_supabase_auth_enabled,
    resolve_authorized_user_by_identifier,
    update_supabase_password,
)

User = get_user_model()


class EmailOrUsernameTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Allow login using either username or email wired to the same user.
    When SUPABASE_AUTH_ENABLED=True (with SUPABASE_URL + SUPABASE_ANON_KEY),
    authenticates credentials against Supabase Auth (GoTrue) and issues
    application JWT tokens for the single authorized user.
    """

    def validate(self, attrs):
        identifier = (attrs.get(self.username_field) or "").strip()
        password = attrs.get("password") or ""
        user = resolve_authorized_user_by_identifier(identifier)

        if is_supabase_auth_enabled():
            email = user.email if user and user.email else (identifier if "@" in identifier else "")
            if not email:
                raise serializers.ValidationError("No email is configured for this username.")
            sb_data = authenticate_with_supabase(email, password)
            if not sb_data:
                raise serializers.ValidationError("Invalid Supabase credentials.")
            if not user or not user.is_active:
                raise serializers.ValidationError("User is not authorized for PrepTrack ERP.")
            refresh = RefreshToken.for_user(user)
            return {
                "refresh": str(refresh),
                "access": str(refresh.access_token),
                "auth_provider": "supabase",
            }

        if user:
            attrs[self.username_field] = user.username
        data = super().validate(attrs)
        data["auth_provider"] = "supabase_postgres"
        return data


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
        if is_supabase_auth_enabled():
            session = authenticate_with_supabase(user.email, value) if user.email else None
            if not session:
                raise serializers.ValidationError("Current password is incorrect.")
            self.supabase_access_token = session["access_token"]
        elif not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def save(self):
        user = self.context["request"].user
        new_password = self.validated_data["new_password"]
        if is_supabase_auth_enabled():
            update_supabase_password(self.supabase_access_token, new_password)
        else:
            user.set_password(new_password)
            user.save()
