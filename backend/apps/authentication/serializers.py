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
            sb_data = authenticate_with_supabase(email, password) if email else None
            if sb_data:
                if not user or not user.is_active:
                    raise serializers.ValidationError("User is not authorized for PrepTrack ERP.")
                refresh = RefreshToken.for_user(user)
                return {
                    "refresh": str(refresh),
                    "access": str(refresh.access_token),
                    "auth_provider": "supabase",
                }
            # Fallback to Supabase PostgreSQL auth_user password check for users created via User Management
            if user and user.is_active and user.check_password(password):
                refresh = RefreshToken.for_user(user)
                return {
                    "refresh": str(refresh),
                    "access": str(refresh.access_token),
                    "auth_provider": "supabase_postgres",
                }
            raise serializers.ValidationError("Invalid credentials.")

        if user:
            attrs[self.username_field] = user.username
        data = super().validate(attrs)
        data["auth_provider"] = "supabase_postgres"
        return data


class UserProfileSerializer(OwnerFKValidationMixin, serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    is_superuser = serializers.BooleanField(source="user.is_superuser", read_only=True)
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
            "is_superuser",
            "full_name",
            "email",
            "profile_image",
            "bio",
            "active_examination",
            "active_examination_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "username", "is_superuser", "created_at", "updated_at"]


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


class ManagedUserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="profile.full_name", read_only=True, default="")

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "full_name",
            "is_active",
            "is_superuser",
            "date_joined",
        ]
        read_only_fields = fields


class CreateManagedUserSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    full_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    password = serializers.CharField(min_length=8, write_only=True)

    def validate_username(self, value):
        val = value.strip()
        if User.objects.filter(username__iexact=val).exists():
            raise serializers.ValidationError("A user with this username already exists.")
        return val

    def validate_email(self, value):
        val = value.strip()
        if val and User.objects.filter(email__iexact=val).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return val
