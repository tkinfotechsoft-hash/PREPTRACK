from django.contrib.auth import update_session_auth_hash
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .models import UserProfile, UserSettings
from .serializers import (
    ChangePasswordSerializer,
    EmailOrUsernameTokenObtainPairSerializer,
    UserProfileSerializer,
    UserSettingsSerializer,
)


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
