from datetime import timedelta
from django.utils import timezone
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from common.permissions import IsOwner
from apps.examinations.models import Examination
from apps.revisions.models import Revision
from apps.study_planner.models import StudySchedule
from apps.tests.models import Test
from .models import Notification
from .serializers import NotificationSerializer


def generate_live_notifications(user):
    today = timezone.localdate()
    # Upcoming exams in next 7 days
    for exam in Examination.objects.filter(
        user=user, exam_date__gte=today, exam_date__lte=today + timedelta(days=7)
    ).exclude(status__in=["completed", "archived"]):
        key = f"exam-{exam.id}-{today}"
        Notification.objects.get_or_create(
            user=user,
            source_key=key,
            defaults={
                "title": f"Upcoming Exam: {exam.name}",
                "message": f"Scheduled on {exam.exam_date}.",
                "notification_type": "exam_date",
                "link_url": "/examinations",
            },
        )
    # Revisions due today
    due_revs = Revision.objects.filter(user=user, scheduled_date=today).exclude(
        status__in=["completed", "skipped"]
    ).count()
    if due_revs > 0:
        Notification.objects.get_or_create(
            user=user,
            source_key=f"rev-due-{today}",
            defaults={
                "title": f"{due_revs} Revision(s) Due Today",
                "message": "Complete your scheduled revisions to retain concepts.",
                "notification_type": "revision_due",
                "link_url": "/revisions",
            },
        )
    # Overdue study schedules
    overdue_count = StudySchedule.objects.filter(user=user, status="overdue").count()
    if overdue_count > 0:
        Notification.objects.get_or_create(
            user=user,
            source_key=f"overdue-sched-{today}",
            defaults={
                "title": f"{overdue_count} Overdue Study Session(s)",
                "message": "Review and reschedule your pending study sessions.",
                "notification_type": "overdue_topic",
                "link_url": "/study-planner",
            },
        )
    # Upcoming tests today/tomorrow
    for t in Test.objects.filter(
        user=user, test_date__gte=today, test_date__lte=today + timedelta(days=1), status="scheduled"
    ):
        Notification.objects.get_or_create(
            user=user,
            source_key=f"test-{t.id}-{today}",
            defaults={
                "title": f"Upcoming Test: {t.name}",
                "message": f"Scheduled for {t.test_date}.",
                "notification_type": "upcoming_test",
                "link_url": "/tests",
            },
        )


class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["is_read", "notification_type"]

    def get_queryset(self):
        generate_live_notifications(self.request.user)
        return Notification.objects.filter(user=self.request.user)

    @action(detail=True, methods=["post"], url_path="mark-read")
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save(update_fields=["is_read", "updated_at"])
        return Response(NotificationSerializer(notif).data)

    @action(detail=False, methods=["post"], url_path="mark-all-read")
    def mark_all_read(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"detail": "All notifications marked as read."})
