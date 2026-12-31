from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from common.permissions import IsOwner
from apps.calendar_app.services import (
    sync_study_schedule_calendar_event,
    delete_calendar_event_for_source,
)
from .models import StudySchedule
from .serializers import StudyScheduleSerializer


class StudyScheduleViewSet(viewsets.ModelViewSet):
    serializer_class = StudyScheduleSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["examination", "subject", "sub_topic", "study_date", "status", "session_type", "priority"]
    search_fields = ["title", "description", "notes", "sub_topic__title"]
    ordering_fields = ["study_date", "start_time", "priority", "created_at"]

    def get_queryset(self):
        # Auto-mark past planned schedules as overdue without marking them completed
        today = timezone.localdate()
        StudySchedule.objects.filter(
            user=self.request.user,
            status="planned",
            study_date__lt=today,
        ).update(status="overdue")
        qs = StudySchedule.objects.filter(user=self.request.user).select_related(
            "examination", "subject", "main_topic", "sub_topic"
        )
        date_from = self.request.query_params.get("date_from")
        date_to = self.request.query_params.get("date_to")
        if date_from:
            qs = qs.filter(study_date__gte=date_from)
        if date_to:
            qs = qs.filter(study_date__lte=date_to)
        return qs

    def _find_overlaps(self, user, study_date, start_time, end_time, exclude_id=None):
        qs = StudySchedule.objects.filter(
            user=user,
            study_date=study_date,
            start_time__lt=end_time,
            end_time__gt=start_time,
        ).exclude(status="skipped")
        if exclude_id:
            qs = qs.exclude(id=exclude_id)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        overlaps = self._find_overlaps(
            request.user, data["study_date"], data["start_time"], data["end_time"]
        )
        allow_overlap = str(request.data.get("allow_overlap", "false")).lower() == "true"
        if overlaps.exists() and not allow_overlap:
            return Response(
                {
                    "warning": True,
                    "overlap": True,
                    "message": "This session overlaps with an existing scheduled session.",
                    "conflicting_sessions": StudyScheduleSerializer(overlaps, many=True).data,
                },
                status=status.HTTP_409_CONFLICT,
            )
        schedule = serializer.save(user=request.user)
        sync_study_schedule_calendar_event(schedule)
        headers = self.get_success_headers(serializer.data)
        return Response(StudyScheduleSerializer(schedule).data, status=status.HTTP_201_CREATED, headers=headers)

    def perform_update(self, serializer):
        schedule = serializer.save()
        sync_study_schedule_calendar_event(schedule)

    def perform_destroy(self, instance):
        delete_calendar_event_for_source(instance.user, "study_schedule", instance.id)
        instance.delete()

    @action(detail=True, methods=["post"])
    def reschedule(self, request, pk=None):
        schedule = self.get_object()
        new_date = request.data.get("study_date")
        new_start = request.data.get("start_time") or schedule.start_time
        new_end = request.data.get("end_time") or schedule.end_time
        if not new_date:
            return Response({"detail": "study_date is required."}, status=status.HTTP_400_BAD_REQUEST)
        schedule.study_date = new_date
        schedule.start_time = new_start
        schedule.end_time = new_end
        if schedule.status == "overdue":
            schedule.status = "planned"
        schedule.save()
        sync_study_schedule_calendar_event(schedule)
        return Response(StudyScheduleSerializer(schedule).data)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        schedule = self.get_object()
        new_date = request.data.get("study_date") or schedule.study_date
        dup = StudySchedule.objects.create(
            user=request.user,
            examination=schedule.examination,
            subject=schedule.subject,
            main_topic=schedule.main_topic,
            sub_topic=schedule.sub_topic,
            title=schedule.title,
            study_date=new_date,
            start_time=schedule.start_time,
            end_time=schedule.end_time,
            planned_duration_minutes=schedule.planned_duration_minutes,
            priority=schedule.priority,
            session_type=schedule.session_type,
            status="planned",
            description=schedule.description,
            notes=schedule.notes,
        )
        sync_study_schedule_calendar_event(dup)
        return Response(StudyScheduleSerializer(dup).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="mark-status")
    def mark_status(self, request, pk=None):
        schedule = self.get_object()
        new_status = request.data.get("status")
        if new_status not in ("planned", "completed", "partial", "skipped", "overdue"):
            return Response({"detail": "Invalid status."}, status=status.HTTP_400_BAD_REQUEST)
        schedule.status = new_status
        schedule.save(update_fields=["status", "updated_at"])
        sync_study_schedule_calendar_event(schedule)
        return Response(StudyScheduleSerializer(schedule).data)
