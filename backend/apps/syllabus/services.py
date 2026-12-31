import csv
import io
from decimal import Decimal
import openpyxl
from django.db import transaction
from apps.syllabus.models import Subject, MainTopic, SubTopic
from apps.progress.models import TopicProgress


def get_subtopic_percentage(sub_topic: SubTopic) -> float:
    """
    Subtopic progress rules:
    - not_started = 0%
    - in_progress = manually updated percentage from TopicProgress
    - completed = 100%
    - needs_revision = 100% syllabus coverage (revision pending)
    """
    if sub_topic.status == "completed" or sub_topic.status == "needs_revision":
        return 100.0
    if sub_topic.status == "not_started":
        return 0.0
    if sub_topic.status == "in_progress":
        progress = getattr(sub_topic, "progress_record", None)
        if progress:
            return float(progress.completion_percentage)
        return 0.0
    return 0.0


def get_main_topic_percentage(main_topic: MainTopic) -> dict:
    active_subs = [
        st for st in main_topic.sub_topics.all() if st.status != "archived"
    ]
    total = len(active_subs)
    if total == 0:
        return {"total_subtopics": 0, "completed_subtopics": 0, "percentage": 0.0}
    completed = sum(1 for st in active_subs if st.status in ("completed", "needs_revision"))
    avg = sum(get_subtopic_percentage(st) for st in active_subs) / total
    return {
        "total_subtopics": total,
        "completed_subtopics": completed,
        "percentage": round(avg, 2),
    }


def get_subject_percentage(subject: Subject) -> dict:
    active_subs = list(
        SubTopic.objects.filter(
            main_topic__subject=subject,
            main_topic__status__in=["active", "completed"],
        )
        .exclude(status="archived")
        .select_related("progress_record")
    )
    total = len(active_subs)
    if total == 0:
        return {"total_subtopics": 0, "completed_subtopics": 0, "pending_subtopics": 0, "percentage": 0.0}
    completed = sum(1 for st in active_subs if st.status in ("completed", "needs_revision"))
    avg = sum(get_subtopic_percentage(st) for st in active_subs) / total
    return {
        "total_subtopics": total,
        "completed_subtopics": completed,
        "pending_subtopics": total - completed,
        "percentage": round(avg, 2),
    }


def get_examination_overall_progress(user, examination_id=None) -> dict:
    qs = SubTopic.objects.filter(
        user=user,
        main_topic__subject__is_archived=False,
        main_topic__subject__is_active=True,
    ).exclude(main_topic__status="archived").exclude(status="archived").select_related("progress_record")

    if examination_id:
        qs = qs.filter(main_topic__subject__examination_id=examination_id)

    subs = list(qs)
    total = len(subs)
    if total == 0:
        return {"total_subtopics": 0, "completed_subtopics": 0, "pending_subtopics": 0, "percentage": 0.0}
    completed = sum(1 for st in subs if st.status in ("completed", "needs_revision"))
    avg = sum(get_subtopic_percentage(st) for st in subs) / total
    return {
        "total_subtopics": total,
        "completed_subtopics": completed,
        "pending_subtopics": total - completed,
        "percentage": round(avg, 2),
    }


@transaction.atomic
def bulk_import_syllabus(user, examination, file_obj):
    """
    Import syllabus rows from CSV or XLSX.
    Expected columns: subject, main_heading, subtopic, estimated_minutes, difficulty, priority
    """
    name = file_obj.name.lower()
    rows = []
    if name.endswith(".csv"):
        decoded = file_obj.read().decode("utf-8-sig")
        reader = csv.DictReader(io.StringIO(decoded))
        rows = list(reader)
    elif name.endswith(".xlsx"):
        wb = openpyxl.load_workbook(file_obj, read_only=True)
        ws = wb.active
        headers = [str(cell.value or "").strip().lower() for cell in next(ws.iter_rows(min_row=1, max_row=1))]
        for r in ws.iter_rows(min_row=2, values_only=True):
            if any(r):
                rows.append(dict(zip(headers, r)))
    else:
        raise ValueError("Unsupported file format. Upload .csv or .xlsx")

    created_subjects = 0
    created_main = 0
    created_sub = 0

    for row in rows:
        norm = {str(k).strip().lower(): (str(v).strip() if v is not None else "") for k, v in row.items()}
        subj_name = norm.get("subject") or norm.get("subject_name")
        main_title = norm.get("main_heading") or norm.get("main_topic") or norm.get("heading")
        sub_title = norm.get("subtopic") or norm.get("sub_topic") or norm.get("topic")
        if not subj_name or not main_title or not sub_title:
            continue

        subject, s_created = Subject.objects.get_or_create(
            user=user,
            examination=examination,
            name=subj_name,
            defaults={"priority": norm.get("priority", "medium") or "medium"},
        )
        if s_created:
            created_subjects += 1

        main_topic, m_created = MainTopic.objects.get_or_create(
            user=user,
            subject=subject,
            title=main_title,
            defaults={"priority": norm.get("priority", "medium") or "medium"},
        )
        if m_created:
            created_main += 1

        est_mins = 60
        try:
            if norm.get("estimated_minutes"):
                est_mins = int(float(norm["estimated_minutes"]))
        except ValueError:
            pass

        difficulty = norm.get("difficulty", "medium").lower()
        if difficulty not in ("easy", "medium", "hard", "very_hard"):
            difficulty = "medium"

        priority = norm.get("priority", "medium").lower()
        if priority not in ("low", "medium", "high", "critical"):
            priority = "medium"

        sub_topic, st_created = SubTopic.objects.get_or_create(
            user=user,
            main_topic=main_topic,
            title=sub_title,
            defaults={
                "estimated_duration_minutes": est_mins,
                "difficulty": difficulty,
                "priority": priority,
                "description": norm.get("description", ""),
            },
        )
        if st_created:
            created_sub += 1
            TopicProgress.objects.get_or_create(user=user, sub_topic=sub_topic)

    return {
        "created_subjects": created_subjects,
        "created_main_topics": created_main,
        "created_subtopics": created_sub,
    }
