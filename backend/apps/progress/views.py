from rest_framework import generics, permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from common.permissions import IsOwner
from apps.study_planner.models import StudySchedule
from apps.syllabus.models import Subject, SubTopic
from apps.syllabus.services import get_examination_overall_progress, get_subject_percentage
from .models import StudyLog, TopicProgress
from .serializers import StudyLogSerializer, TopicProgressSerializer
from .services import record_progress_update


class TopicProgressListView(generics.ListAPIView):
    serializer_class = TopicProgressSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ["status", "sub_topic__main_topic__subject", "sub_topic__main_topic__subject__examination"]
    search_fields = ["sub_topic__title", "notes"]

    def get_queryset(self):
        return TopicProgress.objects.filter(user=self.request.user).select_related(
            "sub_topic", "sub_topic__main_topic", "sub_topic__main_topic__subject"
        )


class ProgressUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        sub_topic_id = request.data.get("sub_topic")
        if not sub_topic_id:
            return Response({"detail": "sub_topic is required."}, status=status.HTTP_400_BAD_REQUEST)
        sub_topic = SubTopic.objects.filter(id=sub_topic_id, user=request.user).select_related(
            "main_topic__subject__examination"
        ).first()
        if not sub_topic:
            return Response({"detail": "Subtopic not found."}, status=status.HTTP_404_NOT_FOUND)

        schedule = None
        schedule_id = request.data.get("schedule")
        if schedule_id:
            schedule = StudySchedule.objects.filter(id=schedule_id, user=request.user).first()

        result = record_progress_update(
            user=request.user,
            sub_topic=sub_topic,
            completion_percentage=request.data.get("completion_percentage", 0),
            actual_duration_minutes=request.data.get("actual_duration_minutes", 0),
            status=request.data.get("status", "in_progress"),
            difficulty_experienced=request.data.get("difficulty_experienced", "medium"),
            notes=request.data.get("notes", ""),
            study_date=request.data.get("study_date"),
            completion_date=request.data.get("completion_date"),
            schedule=schedule,
            is_manual_correction=bool(request.data.get("is_manual_correction", False)),
            correction_reason=request.data.get("correction_reason", ""),
        )
        return Response(result, status=status.HTTP_200_OK)


class SubjectSummaryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        examination_id = request.query_params.get("examination")
        qs = Subject.objects.filter(user=request.user, is_archived=False, is_active=True)
        if examination_id:
            qs = qs.filter(examination_id=examination_id)
        data = []
        for subj in qs:
            summary = get_subject_percentage(subj)
            data.append(
                {
                    "subject_id": str(subj.id),
                    "subject_name": subj.name,
                    "examination_id": str(subj.examination_id),
                    **summary,
                }
            )
        return Response(data)


class OverallSummaryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        examination_id = request.query_params.get("examination")
        return Response(get_examination_overall_progress(request.user, examination_id))


class StudyLogViewSet(viewsets.ModelViewSet):
    serializer_class = StudyLogSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["examination", "sub_topic", "study_date", "status_after"]
    search_fields = ["notes", "sub_topic__title"]
    ordering_fields = ["study_date", "created_at", "actual_duration_minutes"]

    def get_queryset(self):
        return StudyLog.objects.filter(user=self.request.user).select_related(
            "examination", "sub_topic", "sub_topic__main_topic__subject"
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
