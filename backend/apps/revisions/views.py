from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from common.permissions import IsOwner
from apps.calendar_app.services import sync_revision_calendar_event, delete_calendar_event_for_source
from .models import Revision
from .serializers import RevisionSerializer


class RevisionViewSet(viewsets.ModelViewSet):
    serializer_class = RevisionSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["examination", "sub_topic", "status", "scheduled_date"]
    search_fields = ["sub_topic__title", "notes"]
    ordering_fields = ["scheduled_date", "revision_number", "created_at"]

    def get_queryset(self):
        today = timezone.localdate()
        Revision.objects.filter(
            user=self.request.user,
            status__in=["pending", "scheduled"],
            scheduled_date__lt=today,
        ).update(status="overdue")
        return Revision.objects.filter(user=self.request.user).select_related(
            "examination", "sub_topic", "sub_topic__main_topic__subject"
        )

    def perform_create(self, serializer):
        rev = serializer.save(user=self.request.user)
        sync_revision_calendar_event(rev)

    def perform_update(self, serializer):
        rev = serializer.save()
        sync_revision_calendar_event(rev)

    def perform_destroy(self, instance):
        delete_calendar_event_for_source(instance.user, "revision", instance.id)
        instance.delete()

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        rev = self.get_object()
        rev.status = "completed"
        rev.completion_date = request.data.get("completion_date") or timezone.localdate()
        rev.actual_duration_minutes = int(request.data.get("actual_duration_minutes", rev.actual_duration_minutes or 30))
        if "notes" in request.data:
            rev.notes = request.data["notes"]
        rev.save()
        sync_revision_calendar_event(rev)
        if rev.sub_topic.status == "needs_revision":
            rev.sub_topic.status = "completed"
            rev.sub_topic.save(update_fields=["status", "updated_at"])
        return Response(RevisionSerializer(rev).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        today = timezone.localdate()
        qs = self.get_queryset()
        total = qs.count()
        completed = qs.filter(status="completed").count()
        due_today = qs.filter(scheduled_date=today).exclude(status__in=["completed", "skipped"]).count()
        overdue = qs.filter(status="overdue").count()
        upcoming = qs.filter(scheduled_date__gt=today).exclude(status__in=["completed", "skipped"]).count()
        return Response(
            {
                "total": total,
                "completed": completed,
                "due_today": due_today,
                "overdue": overdue,
                "upcoming": upcoming,
                "completion_percentage": round((completed / total * 100), 2) if total > 0 else 0.0,
            }
        )
