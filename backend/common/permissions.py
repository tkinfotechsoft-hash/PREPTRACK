from rest_framework import permissions


class IsOwner(permissions.BasePermission):
    """Restrict object access strictly to the owning user."""

    def has_object_permission(self, request, view, obj):
        if hasattr(obj, "user"):
            return obj.user == request.user
        return obj == request.user
