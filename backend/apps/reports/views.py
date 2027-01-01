from django.core import serializers as django_serializers
from django.http import HttpResponse
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.examinations.models import Examination
from apps.notes.models import Note
from apps.syllabus.models import MainTopic, Subject, SubTopic
from apps.syllabus.services import get_subject_percentage
from apps.tests.models import Test
from apps.tests.services import get_test_analytics
from .services import (
    build_report_data,
    export_report_csv,
    export_report_pdf,
    export_report_xlsx,
    get_dashboard_summary,
    get_supabase_storage_metrics,
    get_weekly_study_analytics,
)


class DashboardSummaryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        exam_id = request.query_params.get("examination")
        target_date = request.query_params.get("date")
        return Response(get_dashboard_summary(request.user, exam_id, target_date))


class DashboardWeeklyAnalyticsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        exam_id = request.query_params.get("examination")
        end_date = request.query_params.get("date")
        return Response(get_weekly_study_analytics(request.user, exam_id, end_date))


class DashboardSubjectProgressView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        exam_id = request.query_params.get("examination")
        qs = Subject.objects.filter(is_archived=False, is_active=True)
        if exam_id:
            qs = qs.filter(examination_id=exam_id)
        data = [{"subject_id": str(s.id), "subject_name": s.name, **get_subject_percentage(s)} for s in qs]
        return Response(data)


class DashboardTestPerformanceView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        exam_id = request.query_params.get("examination")
        analytics = get_test_analytics(request.user, examination_id=exam_id)
        return Response(analytics["score_trend"])


class ReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, period):
        if period not in ("daily", "weekly", "monthly"):
            return Response({"detail": "Invalid report period."}, status=status.HTTP_400_BAD_REQUEST)
        exam_id = request.query_params.get("examination")
        ref_date = request.query_params.get("date")
        export_fmt = request.query_params.get("export")
        data = build_report_data(request.user, period, exam_id, ref_date)

        if export_fmt == "csv":
            content = export_report_csv(data)
            resp = HttpResponse(content, content_type="text/csv")
            resp["Content-Disposition"] = f'attachment; filename="preptrack_{period}_report.csv"'
            return resp
        if export_fmt == "xlsx":
            content = export_report_xlsx(data)
            resp = HttpResponse(
                content,
                content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
            resp["Content-Disposition"] = f'attachment; filename="preptrack_{period}_report.xlsx"'
            return resp
        if export_fmt == "pdf":
            content = export_report_pdf(data)
            resp = HttpResponse(content, content_type="application/pdf")
            resp["Content-Disposition"] = f'attachment; filename="preptrack_{period}_report.pdf"'
            return resp
        return Response(data)


class GlobalSearchView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        q = request.query_params.get("q", "").strip()
        if not q:
            return Response({"results": []})
        results = []
        for e in Examination.objects.filter(name__icontains=q)[:5]:
            results.append({"type": "examination", "id": str(e.id), "title": e.name, "url": "/examinations"})
        for s in Subject.objects.filter(name__icontains=q)[:5]:
            results.append({"type": "subject", "id": str(s.id), "title": s.name, "url": "/syllabus"})
        for st in SubTopic.objects.filter(title__icontains=q)[:5]:
            results.append({"type": "subtopic", "id": str(st.id), "title": st.title, "url": "/syllabus"})
        for t in Test.objects.filter(name__icontains=q)[:5]:
            results.append({"type": "test", "id": str(t.id), "title": t.name, "url": "/tests"})
        for n in Note.objects.filter(title__icontains=q)[:5]:
            results.append({"type": "note", "id": str(n.id), "title": n.title, "url": "/notes"})
        return Response({"results": results})


class DataBackupView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        objs = (
            list(Examination.objects.all())
            + list(Subject.objects.all())
            + list(MainTopic.objects.all())
            + list(SubTopic.objects.all())
            + list(Note.objects.all())
        )
        payload = django_serializers.serialize("json", objs)
        resp = HttpResponse(payload, content_type="application/json")
        resp["Content-Disposition"] = 'attachment; filename="preptrack_backup.json"'
        return resp


class StorageMetricsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(get_supabase_storage_metrics())
