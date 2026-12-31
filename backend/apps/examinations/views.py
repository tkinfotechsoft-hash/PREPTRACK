from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from common.permissions import IsOwner
from apps.authentication.models import UserProfile
from apps.calendar_app.services import sync_examination_calendar_event, delete_calendar_event_for_source
from .models import Examination
from .serializers import ExaminationSerializer


class ExaminationViewSet(viewsets.ModelViewSet):
    serializer_class = ExaminationSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["status", "category"]
    search_fields = ["name", "category", "description"]
    ordering_fields = ["exam_date", "created_at", "name"]

    def get_queryset(self):
        return Examination.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        exam = serializer.save(user=self.request.user)
        sync_examination_calendar_event(exam)
        profile, _ = UserProfile.objects.get_or_create(user=self.request.user)
        if not profile.active_examination:
            profile.active_examination = exam
            profile.save(update_fields=["active_examination"])

    def perform_update(self, serializer):
        exam = serializer.save()
        sync_examination_calendar_event(exam)

    def perform_destroy(self, instance):
        delete_calendar_event_for_source(instance.user, "examination", instance.id)
        instance.delete()

    @action(detail=True, methods=["post"], url_path="set-active")
    def set_active(self, request, pk=None):
        exam = self.get_object()
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        profile.active_examination = exam
        profile.save(update_fields=["active_examination"])
        return Response({"active_examination": str(exam.id), "name": exam.name}, status=status.HTTP_200_OK)
