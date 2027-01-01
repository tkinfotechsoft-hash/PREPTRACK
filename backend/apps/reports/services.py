import csv
import io
from datetime import timedelta
from django.db.models import Avg, Sum
from django.utils import timezone
import openpyxl
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from apps.examinations.models import Examination
from apps.progress.models import StudyLog, TopicProgress
from apps.revisions.models import Revision
from apps.study_planner.models import StudySchedule
from apps.syllabus.models import MainTopic, Subject, SubTopic
from apps.syllabus.services import get_examination_overall_progress, get_subject_percentage
from apps.tests.models import Test, TestResult


def compute_study_streak(user) -> int:
    today = timezone.localdate()
    dates = set(
        StudyLog.objects.filter(actual_duration_minutes__gt=0)
        .values_list("study_date", flat=True)
        .distinct()
    )
    streak = 0
    cursor = today
    if cursor not in dates:
        cursor = today - timedelta(days=1)
    while cursor in dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def get_dashboard_summary(user, examination_id=None, target_date=None):
    today = target_date or timezone.localdate()
    if isinstance(today, str):
        from datetime import date
        today = date.fromisoformat(today)

    # Auto-mark overdue schedules
    StudySchedule.objects.filter(status="planned", study_date__lt=today).update(status="overdue")
    Revision.objects.filter(status__in=["pending", "scheduled"], scheduled_date__lt=today).update(status="overdue")

    overall = get_examination_overall_progress(user, examination_id)

    exam_qs = Examination.objects.all()
    subj_qs = Subject.objects.filter(is_archived=False, is_active=True)
    main_qs = MainTopic.objects.exclude(status="archived")
    sched_today = StudySchedule.objects.filter(study_date=today)
    logs_today = StudyLog.objects.filter(study_date=today)
    tests_qs = Test.objects.exclude(status__in=["draft", "cancelled"])
    results_qs = TestResult.objects.exclude(test__status__in=["draft", "cancelled"])
    rev_qs = Revision.objects.exclude(status__in=["completed", "skipped"])
    overdue_sched = StudySchedule.objects.filter(status="overdue")

    if examination_id:
        subj_qs = subj_qs.filter(examination_id=examination_id)
        main_qs = main_qs.filter(subject__examination_id=examination_id)
        sched_today = sched_today.filter(examination_id=examination_id)
        logs_today = logs_today.filter(examination_id=examination_id)
        tests_qs = tests_qs.filter(examination_id=examination_id)
        results_qs = results_qs.filter(test__examination_id=examination_id)
        rev_qs = rev_qs.filter(examination_id=examination_id)
        overdue_sched = overdue_sched.filter(examination_id=examination_id)

    planned_mins = sched_today.aggregate(t=Sum("planned_duration_minutes"))["t"] or 0
    actual_mins = logs_today.aggregate(t=Sum("actual_duration_minutes"))["t"] or 0
    upcoming_tests_count = tests_qs.filter(test_date__gte=today, status="scheduled").count()
    avg_test_score = results_qs.aggregate(a=Avg("score_percentage"))["a"] or 0

    today_plan = [
        {
            "id": str(s.id),
            "title": s.title or (s.sub_topic.title if s.sub_topic else "Study Session"),
            "sub_topic_id": str(s.sub_topic_id) if s.sub_topic_id else None,
            "subject_name": s.subject.name if s.subject else "General",
            "start_time": s.start_time.strftime("%H:%M"),
            "end_time": s.end_time.strftime("%H:%M"),
            "planned_duration_minutes": s.planned_duration_minutes,
            "status": s.status,
            "session_type": s.session_type,
        }
        for s in sched_today.select_related("subject", "sub_topic").order_by("start_time")
    ]

    upcoming_activities = []
    for t in tests_qs.filter(test_date__gte=today, status="scheduled").order_by("test_date")[:5]:
        upcoming_activities.append({"type": "test", "title": t.name, "date": t.test_date.isoformat()})
    for r in rev_qs.filter(scheduled_date__gte=today).select_related("sub_topic").order_by("scheduled_date")[:5]:
        upcoming_activities.append({"type": "revision", "title": f"Rev #{r.revision_number}: {r.sub_topic.title}", "date": r.scheduled_date.isoformat()})
    for e in exam_qs.filter(exam_date__gte=today).exclude(status__in=["completed", "archived"]).order_by("exam_date")[:3]:
        upcoming_activities.append({"type": "exam", "title": e.name, "date": e.exam_date.isoformat()})

    recent_logs = [
        {
            "id": str(l.id),
            "type": "study_log",
            "title": l.sub_topic.title if l.sub_topic else l.examination.name,
            "detail": f"{l.actual_duration_minutes} mins ({l.completion_percentage_after}%)",
            "date": l.study_date.isoformat(),
        }
        for l in StudyLog.objects.all().select_related("sub_topic", "examination").order_by("-created_at")[:5]
    ]
    recent_tests = [
        {
            "id": str(r.id),
            "type": "test_result",
            "title": r.test.name,
            "detail": f"{r.score_percentage}% ({r.marks_obtained}/{r.maximum_marks})",
            "date": r.created_at.date().isoformat(),
        }
        for r in results_qs.select_related("test").order_by("-created_at")[:5]
    ]

    overdue_items = [
        {
            "id": str(s.id),
            "title": s.title or (s.sub_topic.title if s.sub_topic else "Study Session"),
            "subject_name": s.subject.name if s.subject else "General",
            "study_date": s.study_date.isoformat(),
            "type": "study_schedule",
        }
        for s in overdue_sched.select_related("subject", "sub_topic")[:10]
    ]

    return {
        "kpis": {
            "overall_percentage": overall["percentage"],
            "total_examinations": exam_qs.count(),
            "total_subjects": subj_qs.count(),
            "total_main_headings": main_qs.count(),
            "total_subtopics": overall["total_subtopics"],
            "completed_topics": overall["completed_subtopics"],
            "pending_topics": overall["pending_subtopics"],
            "today_planned_hours": round(planned_mins / 60.0, 2),
            "today_actual_hours": round(actual_mins / 60.0, 2),
            "upcoming_tests": upcoming_tests_count,
            "average_test_score": round(float(avg_test_score), 2),
            "revision_pending": rev_qs.count(),
            "study_streak": compute_study_streak(user),
        },
        "today_study_plan": today_plan,
        "upcoming_activities": sorted(upcoming_activities, key=lambda x: x["date"])[:8],
        "recent_activity": (recent_logs + recent_tests)[:8],
        "overdue_activities": overdue_items,
    }


def get_weekly_study_analytics(user, examination_id=None, end_date=None):
    end_d = end_date or timezone.localdate()
    if isinstance(end_d, str):
        from datetime import date
        end_d = date.fromisoformat(end_d)
    start_d = end_d - timedelta(days=6)

    logs = StudyLog.objects.filter(study_date__gte=start_d, study_date__lte=end_d)
    if examination_id:
        logs = logs.filter(examination_id=examination_id)

    day_map = {}
    for i in range(7):
        d = start_d + timedelta(days=i)
        day_map[d.isoformat()] = {"date": d.isoformat(), "day": d.strftime("%a"), "hours": 0.0, "minutes": 0}

    for l in logs:
        k = l.study_date.isoformat()
        if k in day_map:
            day_map[k]["minutes"] += l.actual_duration_minutes
            day_map[k]["hours"] = round(day_map[k]["minutes"] / 60.0, 2)

    return list(day_map.values())


def build_report_data(user, period="daily", examination_id=None, ref_date=None):
    today = ref_date or timezone.localdate()
    if isinstance(today, str):
        from datetime import date
        today = date.fromisoformat(today)

    if period == "daily":
        start_d, end_d = today, today
    elif period == "weekly":
        start_d = today - timedelta(days=6)
        end_d = today
    else:  # monthly
        start_d = today.replace(day=1)
        end_d = today

    logs = StudyLog.objects.filter(study_date__gte=start_d, study_date__lte=end_d)
    scheds = StudySchedule.objects.filter(study_date__gte=start_d, study_date__lte=end_d)
    results = TestResult.objects.filter(created_at__date__gte=start_d, created_at__date__lte=end_d).exclude(
        test__status__in=["draft", "cancelled"]
    )
    revs = Revision.objects.filter(completion_date__gte=start_d, completion_date__lte=end_d, status="completed")
    topics_completed = TopicProgress.objects.filter(
        completion_date__gte=start_d, completion_date__lte=end_d, status__in=["completed", "needs_revision"]
    )

    if examination_id:
        logs = logs.filter(examination_id=examination_id)
        scheds = scheds.filter(examination_id=examination_id)
        results = results.filter(test__examination_id=examination_id)
        revs = revs.filter(examination_id=examination_id)
        topics_completed = topics_completed.filter(sub_topic__main_topic__subject__examination_id=examination_id)

    actual_mins = logs.aggregate(t=Sum("actual_duration_minutes"))["t"] or 0
    planned_mins = scheds.aggregate(t=Sum("planned_duration_minutes"))["t"] or 0
    avg_score = results.aggregate(a=Avg("score_percentage"))["a"] or 0

    subj_qs = Subject.objects.filter(is_archived=False, is_active=True)
    if examination_id:
        subj_qs = subj_qs.filter(examination_id=examination_id)
    subject_breakdown = [
        {"subject": s.name, **get_subject_percentage(s)} for s in subj_qs
    ]

    return {
        "period": period,
        "start_date": start_d.isoformat(),
        "end_date": end_d.isoformat(),
        "planned_topics": scheds.count(),
        "completed_topics": topics_completed.count(),
        "planned_study_hours": round(planned_mins / 60.0, 2),
        "actual_study_hours": round(actual_mins / 60.0, 2),
        "tests_completed": results.count(),
        "average_test_score": round(float(avg_score), 2),
        "revisions_completed": revs.count(),
        "study_streak": compute_study_streak(user),
        "daily_breakdown": get_weekly_study_analytics(user, examination_id, end_d),
        "subject_breakdown": subject_breakdown,
    }


def _safe_csv_cell(val):
    s = str(val)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


def export_report_csv(report_data: dict) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["PrepTrack ERP Report", report_data["period"].upper()])
    writer.writerow(["Date Range", f"{report_data['start_date']} to {report_data['end_date']}"])
    writer.writerow([])
    writer.writerow(["Metric", "Value"])
    for k in [
        "planned_topics",
        "completed_topics",
        "planned_study_hours",
        "actual_study_hours",
        "tests_completed",
        "average_test_score",
        "revisions_completed",
        "study_streak",
    ]:
        writer.writerow([k.replace("_", " ").title(), report_data[k]])
    writer.writerow([])
    writer.writerow(["Subject", "Total Subtopics", "Completed", "Pending", "Percentage"])
    for s in report_data["subject_breakdown"]:
        writer.writerow([_safe_csv_cell(s["subject"]), s["total_subtopics"], s["completed_subtopics"], s["pending_subtopics"], f"{s['percentage']}%"])
    return buf.getvalue().encode("utf-8")


def export_report_xlsx(report_data: dict) -> bytes:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Summary"
    ws.append(["PrepTrack ERP Report", report_data["period"].upper()])
    ws.append(["Date Range", f"{report_data['start_date']} to {report_data['end_date']}"])
    ws.append([])
    ws.append(["Metric", "Value"])
    for k in [
        "planned_topics",
        "completed_topics",
        "planned_study_hours",
        "actual_study_hours",
        "tests_completed",
        "average_test_score",
        "revisions_completed",
        "study_streak",
    ]:
        ws.append([k.replace("_", " ").title(), report_data[k]])

    ws2 = wb.create_sheet("Subjects")
    ws2.append(["Subject", "Total Subtopics", "Completed", "Pending", "Percentage"])
    for s in report_data["subject_breakdown"]:
        ws2.append([s["subject"], s["total_subtopics"], s["completed_subtopics"], s["pending_subtopics"], s["percentage"]])

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def export_report_pdf(report_data: dict) -> bytes:
    buf = io.BytesIO()
    p = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    y = height - 50
    p.setFont("Helvetica-Bold", 16)
    p.drawString(50, y, f"PrepTrack ERP - {report_data['period'].title()} Report")
    y -= 22
    p.setFont("Helvetica", 10)
    p.drawString(50, y, f"Period: {report_data['start_date']} to {report_data['end_date']}")
    y -= 30

    p.setFont("Helvetica-Bold", 12)
    p.drawString(50, y, "Key Metrics")
    y -= 18
    p.setFont("Helvetica", 10)
    for k in [
        "planned_topics",
        "completed_topics",
        "planned_study_hours",
        "actual_study_hours",
        "tests_completed",
        "average_test_score",
        "revisions_completed",
        "study_streak",
    ]:
        p.drawString(60, y, f"{k.replace('_', ' ').title()}: {report_data[k]}")
        y -= 16

    y -= 16
    p.setFont("Helvetica-Bold", 12)
    p.drawString(50, y, "Subject-wise Progress")
    y -= 18
    p.setFont("Helvetica", 10)
    for s in report_data["subject_breakdown"]:
        if y < 60:
            p.showPage()
            y = height - 50
        p.drawString(60, y, f"{s['subject']}: {s['percentage']}% ({s['completed_subtopics']}/{s['total_subtopics']} topics)")
        y -= 16

    p.showPage()
    p.save()
    return buf.getvalue()


def get_supabase_storage_metrics() -> dict:
    """Fetch live PostgreSQL / Supabase database size, per-table metrics, and media/bucket usage."""
    import json
    import os
    import urllib.request
    from django.conf import settings as django_settings
    from django.db import connection

    vendor = connection.vendor
    db_size_bytes = 0
    tables = []

    erp_tables = {
        "auth_user", "profiles", "user_settings", "examinations", "subjects",
        "main_topics", "sub_topics", "study_schedules", "study_logs", "topic_progress",
        "test_types", "tests", "question_bank", "test_attempts", "test_answers",
        "test_results", "revisions", "calendar_events", "daily_goals", "notes", "notifications",
    }

    if vendor == "postgresql":
        with connection.cursor() as cur:
            cur.execute("SELECT pg_database_size(current_database())")
            db_size_bytes = int(cur.fetchone()[0] or 0)
            cur.execute(
                """
                SELECT
                    relname,
                    n_live_tup,
                    pg_total_relation_size(relid) AS total_bytes
                FROM pg_stat_user_tables
                WHERE schemaname = 'public'
                ORDER BY pg_total_relation_size(relid) DESC, relname ASC
                """
            )
            for name, rows, size_b in cur.fetchall():
                if name in erp_tables:
                    tables.append(
                        {
                            "table": name,
                            "rows": int(rows or 0),
                            "size_bytes": int(size_b or 0),
                            "size_kb": round((size_b or 0) / 1024.0, 2),
                        }
                    )
    else:
        db_path = django_settings.DATABASES["default"].get("NAME")
        if db_path and str(db_path) != ":memory:" and os.path.exists(db_path):
            db_size_bytes = os.path.getsize(db_path)
        for model, tbl in [
            (Examination, "examinations"),
            (Subject, "subjects"),
            (MainTopic, "main_topics"),
            (SubTopic, "sub_topics"),
            (StudySchedule, "study_schedules"),
            (StudyLog, "study_logs"),
            (Test, "tests"),
            (TestResult, "test_results"),
            (Revision, "revisions"),
        ]:
            tables.append({"table": tbl, "rows": model.objects.count(), "size_bytes": 0, "size_kb": 0.0})

    # Local media directory usage
    media_files = 0
    media_bytes = 0
    media_root = str(django_settings.MEDIA_ROOT)
    if os.path.isdir(media_root):
        for root, _, files in os.walk(media_root):
            for fname in files:
                media_files += 1
                try:
                    media_bytes += os.path.getsize(os.path.join(root, fname))
                except OSError:
                    pass

    # Optional Supabase Storage buckets check
    buckets = []
    sb_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    sb_key = os.getenv("SUPABASE_ANON_KEY", "").strip()
    if sb_url and sb_key:
        try:
            req = urllib.request.Request(
                f"{sb_url}/storage/v1/bucket",
                headers={"apikey": sb_key, "Authorization": f"Bearer {sb_key}"},
            )
            with urllib.request.urlopen(req, timeout=6) as resp:
                if resp.status == 200:
                    raw_buckets = json.loads(resp.read().decode("utf-8"))
                    buckets = [
                        {"id": b.get("id"), "name": b.get("name"), "public": bool(b.get("public"))}
                        for b in raw_buckets
                    ]
        except Exception:
            buckets = []

    quota_mb = 500.0  # Supabase PostgreSQL free-tier reference
    db_size_mb = round(db_size_bytes / (1024.0 * 1024.0), 2)

    return {
        "database_engine": vendor,
        "database_size_bytes": db_size_bytes,
        "database_size_mb": db_size_mb,
        "database_quota_mb": quota_mb,
        "database_usage_percentage": min(100.0, round((db_size_mb / quota_mb) * 100.0, 2)),
        "total_tables": len(tables),
        "total_rows": sum(t["rows"] for t in tables),
        "tables": tables,
        "media_storage": {
            "file_count": media_files,
            "size_bytes": media_bytes,
            "size_kb": round(media_bytes / 1024.0, 2),
        },
        "supabase_buckets": buckets,
    }
