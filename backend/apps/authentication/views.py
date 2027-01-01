from django.contrib.auth import get_user_model, update_session_auth_hash
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from common.permissions import IsSuperUser
from .models import UserProfile, UserSettings
from .serializers import (
    ChangePasswordSerializer,
    CreateManagedUserSerializer,
    EmailOrUsernameTokenObtainPairSerializer,
    ManagedUserSerializer,
    UserProfileSerializer,
    UserSettingsSerializer,
)
from .supabase_auth import create_supabase_auth_user


def _get_or_create_profile_and_settings(user):
    profile, _ = UserProfile.objects.get_or_create(
        user=user, defaults={"email": user.email or "", "full_name": user.get_full_name() or user.username}
    )
    user_settings, _ = UserSettings.objects.get_or_create(user=user)
    return profile, user_settings


class LoginView(TokenObtainPairView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "login"
    serializer_class = EmailOrUsernameTokenObtainPairSerializer

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            from django.contrib.auth import get_user_model
            from django.db.models import Q
            User = get_user_model()
            identifier = (request.data.get("username") or "").strip()
            user = User.objects.filter(
                Q(username__iexact=identifier) | Q(email__iexact=identifier)
            ).first()
            if user:
                profile, user_settings = _get_or_create_profile_and_settings(user)
                response.data["user"] = {
                    "id": user.id,
                    "username": user.username,
                    "profile": UserProfileSerializer(profile).data,
                    "settings": UserSettingsSerializer(user_settings).data,
                }
        return response


class RefreshView(TokenRefreshView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "login"


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        return Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        profile, _ = _get_or_create_profile_and_settings(self.request.user)
        return profile

    def perform_update(self, serializer):
        profile = serializer.save()
        if profile.email and profile.email != self.request.user.email:
            self.request.user.email = profile.email
            self.request.user.save(update_fields=["email"])


class SettingsView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSettingsSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        _, user_settings = _get_or_create_profile_and_settings(self.request.user)
        return user_settings


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save()
        update_session_auth_hash(request, user)
        return Response({"detail": "Password updated successfully."}, status=status.HTTP_200_OK)


class UserManagementViewSet(viewsets.GenericViewSet):
    """Superadmin-only User Management: list and add standard users."""

    permission_classes = [IsSuperUser]
    serializer_class = ManagedUserSerializer

    def get_queryset(self):
        return get_user_model().objects.all().select_related("profile").order_by("-date_joined")

    def list(self, request):
        users = self.get_queryset()
        return Response(ManagedUserSerializer(users, many=True).data)

    def create(self, request):
        serializer = CreateManagedUserSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        User = get_user_model()
        user = User.objects.create_user(
            username=d["username"],
            email=d["email"],
            password=d["password"],
            is_staff=False,
            is_superuser=False,
            is_active=True,
        )
        UserProfile.objects.get_or_create(
            user=user,
            defaults={"full_name": d["full_name"] or d["username"], "email": d["email"]},
        )
        UserSettings.objects.get_or_create(user=user)
        if d["email"]:
            create_supabase_auth_user(d["email"], d["password"])
        return Response(ManagedUserSerializer(user).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="toggle-active")
    def toggle_active(self, request, pk=None):
        user = self.get_queryset().filter(pk=pk).first()
        if not user:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        if user.id == request.user.id:
            return Response({"detail": "Cannot deactivate your own superadmin account."}, status=status.HTTP_400_BAD_REQUEST)
        user.is_active = not user.is_active
        user.save(update_fields=["is_active"])
        return Response(ManagedUserSerializer(user).data)
