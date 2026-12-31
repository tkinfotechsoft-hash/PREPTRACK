from django.utils import timezone
from rest_framework import permissions, viewsets
from common.permissions import IsOwner
from apps.examinations.models import Examination
from apps.revisions.models import Revision
from apps.study_planner.models import StudySchedule
from apps.tests.models import Test
from .models import CalendarEvent
from .serializers import CalendarEventSerializer


class CalendarEventViewSet(viewsets.ModelViewSet):
    serializer_class = CalendarEventSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["examination", "event_type", "source_type", "status"]
    search_fields = ["title", "description"]

    def get_queryset(self):
        qs = CalendarEvent.objects.filter(user=self.request.user).select_related("examination")
        start = self.request.query_params.get("start")
        end = self.request.query_params.get("end")
        if start:
            qs = qs.filter(end_datetime__gte=start)
        if end:
            qs = qs.filter(start_datetime__lte=end)
        return qs

    def perform_create(self, serializer):
        serializer.save(user=self.request.user, source_type="custom")

    def perform_update(self, serializer):
        event = serializer.save()
        # Sync rescheduling back to original source record
        local_start = timezone.localtime(event.start_datetime)
        local_end = timezone.localtime(event.end_datetime)
        if event.source_id:
            if event.source_type == "study_schedule":
                StudySchedule.objects.filter(id=event.source_id, user=event.user).update(
                    study_date=local_start.date(),
                    start_time=local_start.time().replace(microsecond=0),
                    end_time=local_end.time().replace(microsecond=0),
                )
            elif event.source_type == "revision":
                Revision.objects.filter(id=event.source_id, user=event.user).update(
                    scheduled_date=local_start.date()
                )
            elif event.source_type == "test":
                Test.objects.filter(id=event.source_id, user=event.user).update(
                    test_date=local_start.date(),
                    start_time=local_start.time().replace(microsecond=0),
                )
            elif event.source_type == "examination":
                Examination.objects.filter(id=event.source_id, user=event.user).update(
                    exam_date=local_start.date()
                )
