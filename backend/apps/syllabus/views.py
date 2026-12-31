from django.db import transaction
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from common.permissions import IsOwner
from common.validators import validate_file_size, validate_import_extension
from apps.examinations.models import Examination
from apps.progress.models import TopicProgress, StudyLog
from .models import Subject, MainTopic, SubTopic
from .serializers import SubjectSerializer, MainTopicSerializer, SubTopicSerializer
from .services import bulk_import_syllabus, get_examination_overall_progress


class SubjectViewSet(viewsets.ModelViewSet):
    serializer_class = SubjectSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["examination", "is_active", "is_archived", "priority"]
    search_fields = ["name", "description"]
    ordering_fields = ["display_order", "name", "created_at"]

    def get_queryset(self):
        return Subject.objects.filter(user=self.request.user).select_related("examination")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def destroy(self, request, *args, **kwargs):
        subject = self.get_object()
        # Safe deletion: archive if study logs or test history exist
        has_logs = StudyLog.objects.filter(sub_topic__main_topic__subject=subject).exists()
        if has_logs:
            subject.is_archived = True
            subject.is_active = False
            subject.save(update_fields=["is_archived", "is_active"])
            return Response(
                {"detail": "Subject has existing study logs; archived safely instead of deleting.", "archived": True},
                status=status.HTTP_200_OK,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=["post"], url_path="reorder")
    def reorder(self, request):
        ids = request.data.get("ordered_ids", [])
        with transaction.atomic():
            for idx, item_id in enumerate(ids):
                Subject.objects.filter(id=item_id, user=request.user).update(display_order=idx)
        return Response({"detail": "Subjects reordered."})


class MainTopicViewSet(viewsets.ModelViewSet):
    serializer_class = MainTopicSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["subject", "subject__examination", "status", "priority"]
    search_fields = ["title", "description"]
    ordering_fields = ["display_order", "title", "created_at"]

    def get_queryset(self):
        return MainTopic.objects.filter(user=self.request.user).select_related("subject").prefetch_related(
            "sub_topics", "sub_topics__progress_record"
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def destroy(self, request, *args, **kwargs):
        main_topic = self.get_object()
        has_logs = StudyLog.objects.filter(sub_topic__main_topic=main_topic).exists()
        if has_logs:
            main_topic.status = "archived"
            main_topic.save(update_fields=["status"])
            return Response(
                {"detail": "Main heading has existing study logs; archived safely.", "archived": True},
                status=status.HTTP_200_OK,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=["post"], url_path="reorder")
    def reorder(self, request):
        ids = request.data.get("ordered_ids", [])
        with transaction.atomic():
            for idx, item_id in enumerate(ids):
                MainTopic.objects.filter(id=item_id, user=request.user).update(display_order=idx)
        return Response({"detail": "Main topics reordered."})


class SubTopicViewSet(viewsets.ModelViewSet):
    serializer_class = SubTopicSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["main_topic", "main_topic__subject", "main_topic__subject__examination", "status", "difficulty", "priority"]
    search_fields = ["title", "description"]
    ordering_fields = ["display_order", "title", "created_at"]

    def get_queryset(self):
        return SubTopic.objects.filter(user=self.request.user).select_related(
            "main_topic", "main_topic__subject", "progress_record"
        )

    def perform_create(self, serializer):
        sub_topic = serializer.save(user=self.request.user)
        TopicProgress.objects.get_or_create(user=self.request.user, sub_topic=sub_topic)

    def destroy(self, request, *args, **kwargs):
        sub_topic = self.get_object()
        has_logs = StudyLog.objects.filter(sub_topic=sub_topic).exists()
        if has_logs:
            sub_topic.status = "archived"
            sub_topic.save(update_fields=["status"])
            return Response(
                {"detail": "Subtopic has existing study logs; archived safely.", "archived": True},
                status=status.HTTP_200_OK,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=["post"], url_path="reorder")
    def reorder(self, request):
        ids = request.data.get("ordered_ids", [])
        with transaction.atomic():
            for idx, item_id in enumerate(ids):
                SubTopic.objects.filter(id=item_id, user=request.user).update(display_order=idx)
        return Response({"detail": "Subtopics reordered."})


class SyllabusHierarchyView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        examination_id = request.query_params.get("examination")
        subjects_qs = Subject.objects.filter(user=request.user).select_related("examination")
        if examination_id:
            subjects_qs = subjects_qs.filter(examination_id=examination_id)

        include_archived = request.query_params.get("include_archived", "false").lower() == "true"
        if not include_archived:
            subjects_qs = subjects_qs.filter(is_archived=False)

        hierarchy = []
        for subj in subjects_qs:
            subj_data = SubjectSerializer(subj).data
            main_qs = subj.main_topics.all().prefetch_related("sub_topics", "sub_topics__progress_record")
            if not include_archived:
                main_qs = main_qs.exclude(status="archived")
            main_list = []
            for mt in main_qs:
                mt_data = MainTopicSerializer(mt).data
                if not include_archived:
                    mt_data["sub_topics"] = [st for st in mt_data["sub_topics"] if st["status"] != "archived"]
                main_list.append(mt_data)
            subj_data["main_topics"] = main_list
            hierarchy.append(subj_data)

        overall = get_examination_overall_progress(request.user, examination_id)
        return Response({"overall_progress": overall, "subjects": hierarchy})


class SyllabusImportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        examination_id = request.data.get("examination")
        file_obj = request.FILES.get("file")
        if not examination_id or not file_obj:
            return Response(
                {"detail": "Both 'examination' and 'file' are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        validate_file_size(file_obj, max_mb=5)
        validate_import_extension(file_obj)
        exam = Examination.objects.filter(id=examination_id, user=request.user).first()
        if not exam:
            return Response({"detail": "Examination not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            result = bulk_import_syllabus(request.user, exam, file_obj)
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(result, status=status.HTTP_201_CREATED)
