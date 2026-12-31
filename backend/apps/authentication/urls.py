from django.urls import path
from .views import (
    ChangePasswordView,
    LoginView,
    LogoutView,
    ProfileView,
    RefreshView,
    SettingsView,
)

urlpatterns = [
    path("login/", LoginView.as_view(), name="auth-login"),
    path("refresh/", RefreshView.as_view(), name="auth-refresh"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("profile/", ProfileView.as_view(), name="auth-profile"),
    path("settings/", SettingsView.as_view(), name="auth-settings"),
    path("change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
]
