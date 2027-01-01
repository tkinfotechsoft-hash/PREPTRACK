from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    ChangePasswordView,
    LoginView,
    LogoutView,
    ProfileView,
    RefreshView,
    SettingsView,
    UserManagementViewSet,
)

user_router = DefaultRouter()
user_router.register("", UserManagementViewSet, basename="user-management")

urlpatterns = [
    path("login/", LoginView.as_view(), name="auth-login"),
    path("refresh/", RefreshView.as_view(), name="auth-refresh"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("profile/", ProfileView.as_view(), name="auth-profile"),
    path("settings/", SettingsView.as_view(), name="auth-settings"),
    path("change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("users/", include(user_router.urls)),
]
