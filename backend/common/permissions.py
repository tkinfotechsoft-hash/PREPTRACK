from rest_framework import permissions


class IsOwner(permissions.BasePermission):
    """Restrict object access strictly to the owning user."""

    def has_object_permission(self, request, view, obj):
        if hasattr(obj, "user"):
            return obj.user == request.user
        return obj == request.user


class IsSuperUser(permissions.BasePermission):
    """Restrict access strictly to superadmin users."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_superuser)
