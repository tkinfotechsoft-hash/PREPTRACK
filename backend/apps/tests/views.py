from decimal import Decimal
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from common.permissions import IsOwner
from common.validators import validate_file_size, validate_import_extension
from apps.calendar_app.services import sync_test_calendar_event, delete_calendar_event_for_source
from .models import TestType, Test, QuestionBank, TestAttempt, TestResult
from .serializers import (
    ManualTestResultInputSerializer,
    QuestionAttemptSerializer,
    QuestionBankSerializer,
    TestAttemptSerializer,
    TestResultSerializer,
    TestSerializer,
    TestTypeSerializer,
)
from .services import (
    bulk_import_questions,
    get_test_analytics,
    save_test_answer,
    start_test_attempt,
    submit_test_attempt,
)


class TestTypeViewSet(viewsets.ModelViewSet):
    serializer_class = TestTypeSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["is_active"]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "created_at"]

    def get_queryset(self):
        return TestType.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def destroy(self, request, *args, **kwargs):
        test_type = self.get_object()
        if test_type.tests.exists():
            return Response(
                {
                    "detail": "This test type is already used by existing tests and cannot be permanently deleted. Deactivate it instead."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


class TestViewSet(viewsets.ModelViewSet):
    serializer_class = TestSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["test_type", "examination", "subject", "status", "test_mode", "test_date"]
    search_fields = ["name", "description"]
    ordering_fields = ["test_date", "created_at", "name"]

    def get_queryset(self):
        qs = Test.objects.filter(user=self.request.user).select_related(
            "test_type", "examination", "subject", "main_topic"
        )
        date_from = self.request.query_params.get("date_from")
        date_to = self.request.query_params.get("date_to")
        if date_from:
            qs = qs.filter(test_date__gte=date_from)
        if date_to:
            qs = qs.filter(test_date__lte=date_to)
        return qs

    def perform_create(self, serializer):
        test = serializer.save(user=self.request.user)
        sync_test_calendar_event(test)

    def perform_update(self, serializer):
        test = serializer.save()
        sync_test_calendar_event(test)

    def perform_destroy(self, instance):
        delete_calendar_event_for_source(instance.user, "test", instance.id)
        instance.delete()

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        orig = self.get_object()
        dup = Test.objects.create(
            user=request.user,
            test_type=orig.test_type,
            examination=orig.examination,
            subject=orig.subject,
            main_topic=orig.main_topic,
            name=f"{orig.name} (Copy)",
            test_date=orig.test_date,
            start_time=orig.start_time,
            duration_minutes=orig.duration_minutes,
            maximum_marks=orig.maximum_marks,
            total_questions=orig.total_questions,
            marks_per_correct=orig.marks_per_correct,
            negative_marks=orig.negative_marks,
            pass_percentage=orig.pass_percentage,
            instructions=orig.instructions,
            description=orig.description,
            test_mode=orig.test_mode,
            status="draft",
        )
        dup.related_subtopics.set(orig.related_subtopics.all())
        return Response(TestSerializer(dup).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        test = self.get_object()
        if test.test_mode != "online_mcq":
            return Response(
                {"detail": "Only Online MCQ tests can be started in the MCQ engine."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        attempt = start_test_attempt(request.user, test)
        questions = QuestionBank.objects.filter(test=test).order_by("display_order", "created_at")
        return Response(
            {
                "attempt": TestAttemptSerializer(attempt).data,
                "questions": QuestionAttemptSerializer(questions, many=True).data,
                "server_time": timezone.now().isoformat(),
            }
        )

    @action(detail=True, methods=["post"], url_path="save-answer")
    def save_answer(self, request, pk=None):
        test = self.get_object()
        question_id = request.data.get("question")
        question = QuestionBank.objects.filter(id=question_id, test=test, user=request.user).first()
        if not question:
            return Response({"detail": "Question not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            answer = save_test_answer(
                request.user,
                test,
                question,
                selected_option=request.data.get("selected_option") if "selected_option" in request.data else None,
                is_marked_for_review=request.data.get("is_marked_for_review"),
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(
            {
                "question": str(answer.question_id),
                "selected_option": answer.selected_option,
                "is_marked_for_review": answer.is_marked_for_review,
            }
        )

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        test = self.get_object()
        try:
            result = submit_test_attempt(request.user, test)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(TestResultSerializer(result).data, status=status.HTTP_200_OK)


class QuestionBankViewSet(viewsets.ModelViewSet):
    serializer_class = QuestionBankSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["test", "examination", "subject", "sub_topic", "difficulty"]
    search_fields = ["question_text", "explanation"]
    ordering_fields = ["display_order", "created_at"]

    def get_queryset(self):
        return QuestionBank.objects.filter(user=self.request.user).select_related("subject", "test")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=False, methods=["post"], url_path="import")
    def bulk_import(self, request):
        test_id = request.data.get("test")
        file_obj = request.FILES.get("file")
        if not test_id or not file_obj:
            return Response({"detail": "Both 'test' and 'file' are required."}, status=status.HTTP_400_BAD_REQUEST)
        validate_file_size(file_obj, max_mb=5)
        validate_import_extension(file_obj)
        test = Test.objects.filter(id=test_id, user=request.user).first()
        if not test:
            return Response({"detail": "Test not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            res = bulk_import_questions(request.user, test, file_obj)
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(res, status=status.HTTP_201_CREATED)


class TestAttemptResultView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        attempt = TestAttempt.objects.filter(id=pk, user=request.user).select_related("test").first()
        if not attempt:
            return Response({"detail": "Attempt not found."}, status=status.HTTP_404_NOT_FOUND)
        if attempt.status == "in_progress":
            return Response({"detail": "Attempt is still in progress."}, status=status.HTTP_400_BAD_REQUEST)
        result = getattr(attempt, "result", None)
        questions = QuestionBank.objects.filter(test=attempt.test).order_by("display_order", "created_at")
        answers = {str(a.question_id): a for a in attempt.answers.all()}
        review = []
        for q in questions:
            a = answers.get(str(q.id))
            review.append(
                {
                    "question": QuestionBankSerializer(q).data,
                    "selected_option": a.selected_option if a else None,
                    "is_correct": a.is_correct if a else None,
                    "marks_awarded": float(a.marks_awarded) if a else 0.0,
                }
            )
        return Response(
            {
                "result": TestResultSerializer(result).data if result else None,
                "review": review,
            }
        )


class TestResultViewSet(viewsets.ModelViewSet):
    serializer_class = TestResultSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["test", "test__examination", "test__subject", "test__test_type", "source_mode", "passed"]
    search_fields = ["test__name", "performance_notes", "weak_topics"]
    ordering_fields = ["created_at", "score_percentage", "accuracy_percentage"]

    def get_queryset(self):
        return TestResult.objects.filter(user=self.request.user).exclude(
            test__status__in=["draft", "cancelled"]
        ).select_related("test", "test__test_type", "test__examination", "test__subject")

    @action(detail=False, methods=["post"], url_path="manual")
    def enter_manual(self, request):
        serializer = ManualTestResultInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        test = Test.objects.filter(id=d["test"], user=request.user).first()
        if not test:
            return Response({"detail": "Test not found."}, status=status.HTTP_404_NOT_FOUND)

        max_marks = Decimal(str(d["maximum_marks"]))
        obtained = Decimal(str(d["marks_obtained"]))
        score_pct = (obtained / max_marks * Decimal("100.00")) if max_marks > 0 else Decimal("0.00")
        attempted = d["attempted_count"]
        accuracy_pct = (
            Decimal(d["correct_count"]) / Decimal(attempted) * Decimal("100.00")
            if attempted > 0
            else Decimal("0.00")
        )

        result = TestResult.objects.create(
            user=request.user,
            test=test,
            source_mode="manual_offline",
            total_questions=d["total_questions"],
            attempted_count=attempted,
            correct_count=d["correct_count"],
            incorrect_count=d["incorrect_count"],
            unattempted_count=d["unattempted_count"],
            maximum_marks=max_marks,
            marks_obtained=obtained,
            score_percentage=round(score_pct, 2),
            accuracy_percentage=round(accuracy_pct, 2),
            time_taken_minutes=d["time_taken_minutes"],
            difficulty=d["difficulty"],
            performance_notes=d["performance_notes"],
            weak_topics=d["weak_topics"],
            improvement_areas=d["improvement_areas"],
            passed=score_pct >= test.pass_percentage,
        )
        test.status = "completed"
        test.save(update_fields=["status", "updated_at"])
        sync_test_calendar_event(test)
        return Response(TestResultSerializer(result).data, status=status.HTTP_201_CREATED)

    def perform_update(self, serializer):
        instance = self.get_object()
        history = list(instance.modification_history or [])
        history.append(
            {
                "modified_at": timezone.now().isoformat(),
                "previous_marks": float(instance.marks_obtained),
                "previous_score_percentage": float(instance.score_percentage),
            }
        )
        max_m = Decimal(str(serializer.validated_data.get("maximum_marks", instance.maximum_marks)))
        obt_m = Decimal(str(serializer.validated_data.get("marks_obtained", instance.marks_obtained)))
        score_pct = (obt_m / max_m * Decimal("100.00")) if max_m > 0 else Decimal("0.00")
        correct = serializer.validated_data.get("correct_count", instance.correct_count)
        attempted = serializer.validated_data.get("attempted_count", instance.attempted_count)
        acc_pct = (Decimal(correct) / Decimal(attempted) * Decimal("100.00")) if attempted > 0 else Decimal("0.00")

        serializer.save(
            modification_history=history,
            score_percentage=round(score_pct, 2),
            accuracy_percentage=round(acc_pct, 2),
            passed=score_pct >= instance.test.pass_percentage,
        )

    @action(detail=False, methods=["get"])
    def analytics(self, request):
        data = get_test_analytics(
            request.user,
            examination_id=request.query_params.get("examination"),
            subject_id=request.query_params.get("subject"),
            test_type_id=request.query_params.get("test_type"),
            date_from=request.query_params.get("date_from"),
            date_to=request.query_params.get("date_to"),
        )
        return Response(data)
