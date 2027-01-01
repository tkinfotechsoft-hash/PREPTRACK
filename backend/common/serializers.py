from rest_framework import serializers


class OwnerFKValidationMixin:
    """
    Mixin hook for serializer-level validation.
    In shared-workspace mode, all authorized users share ERP study data
    while keeping UserProfile and UserSettings strictly per-user.
    """

    pass
