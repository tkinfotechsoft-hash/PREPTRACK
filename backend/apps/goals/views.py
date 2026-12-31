from django.utils import timezone
from rest_framework import permissions, viewsets
from common.permissions import IsOwner
from .models import DailyGoal
from .serializers import DailyGoalSerializer


class DailyGoalViewSet(viewsets.ModelViewSet):
    serializer_class = DailyGoalSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["examination", "goal_type", "status"]
    search_fields = ["title", "notes"]
    ordering_fields = ["start_date", "end_date", "created_at"]

    def get_queryset(self):
        return DailyGoal.objects.filter(user=self.request.user).select_related("examination")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
