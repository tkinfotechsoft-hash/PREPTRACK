from rest_framework import serializers


class OwnerFKValidationMixin:
    """
    Prevent cross-user IDOR by ensuring every related model instance
    referenced in a serializer belongs to request.user.
    """

    def validate(self, attrs):
        attrs = super().validate(attrs)
        request = self.context.get("request") if hasattr(self, "context") else None
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return attrs

        for field_name, value in attrs.items():
            if value is None:
                continue
            if isinstance(value, list):
                for item in value:
                    if hasattr(item, "user_id") and item.user_id != user.id:
                        raise serializers.ValidationError(
                            {field_name: "Referenced record does not belong to the authenticated user."}
                        )
            elif hasattr(value, "user_id") and value.user_id != user.id:
                raise serializers.ValidationError(
                    {field_name: "Referenced record does not belong to the authenticated user."}
                )
        return attrs
