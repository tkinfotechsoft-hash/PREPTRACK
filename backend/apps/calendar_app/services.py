from datetime import date, datetime, time
from django.utils import timezone
from apps.calendar_app.models import CalendarEvent


def _make_aware_dt(date_obj, time_obj=None):
    if isinstance(date_obj, str):
        date_obj = date.fromisoformat(date_obj)
    if time_obj is None:
        time_obj = time(9, 0)
    elif isinstance(time_obj, str):
        parts = [int(p) for p in time_obj.split(":")[:3]]
        time_obj = time(*parts)
    naive = datetime.combine(date_obj, time_obj)
    return timezone.make_aware(naive, timezone.get_current_timezone())


def delete_calendar_event_for_source(user, source_type, source_id):
    CalendarEvent.objects.filter(
        user=user, source_type=source_type, source_id=source_id
    ).delete()


def sync_examination_calendar_event(exam):
    if not exam.exam_date:
        delete_calendar_event_for_source(exam.user, "examination", exam.id)
        return None
    start_dt = _make_aware_dt(exam.exam_date, time(9, 0))
    end_dt = _make_aware_dt(exam.exam_date, time(17, 0))
    event, _ = CalendarEvent.objects.update_or_create(
        user=exam.user,
        source_type="examination",
        source_id=exam.id,
        defaults={
            "examination": exam,
            "title": f"Exam: {exam.name}",
            "description": exam.description or "",
            "event_type": "exam_date",
            "start_datetime": start_dt,
            "end_datetime": end_dt,
            "all_day": True,
            "color": "#ef4444",
            "status": exam.status,
        },
    )
    return event


def sync_study_schedule_calendar_event(schedule):
    title = schedule.title or (
        schedule.sub_topic.title if schedule.sub_topic else "Study Session"
    )
    start_dt = _make_aware_dt(schedule.study_date, schedule.start_time)
    end_dt = _make_aware_dt(schedule.study_date, schedule.end_time)
    event, _ = CalendarEvent.objects.update_or_create(
        user=schedule.user,
        source_type="study_schedule",
        source_id=schedule.id,
        defaults={
            "examination": schedule.examination,
            "title": title,
            "description": schedule.description or "",
            "event_type": "study_session",
            "start_datetime": start_dt,
            "end_datetime": end_dt,
            "all_day": False,
            "color": "#7c3aed" if schedule.status != "completed" else "#10b981",
            "status": schedule.status,
        },
    )
    return event


def sync_test_calendar_event(test):
    if not test.test_date or test.status in ("draft", "cancelled"):
        delete_calendar_event_for_source(test.user, "test", test.id)
        return None
    start_t = test.start_time or time(10, 0)
    start_dt = _make_aware_dt(test.test_date, start_t)
    end_dt = start_dt + timezone.timedelta(minutes=test.duration_minutes or 60)
    event_type = "online_test" if test.test_mode == "online_mcq" else "offline_test"
    color = "#06b6d4" if test.test_mode == "online_mcq" else "#3b82f6"
    event, _ = CalendarEvent.objects.update_or_create(
        user=test.user,
        source_type="test",
        source_id=test.id,
        defaults={
            "examination": test.examination,
            "title": f"Test: {test.name}",
            "description": test.description or "",
            "event_type": event_type,
            "start_datetime": start_dt,
            "end_datetime": end_dt,
            "all_day": False,
            "color": color,
            "status": test.status,
        },
    )
    return event


def sync_revision_calendar_event(revision):
    start_dt = _make_aware_dt(revision.scheduled_date, time(18, 0))
    end_dt = _make_aware_dt(revision.scheduled_date, time(19, 0))
    event, _ = CalendarEvent.objects.update_or_create(
        user=revision.user,
        source_type="revision",
        source_id=revision.id,
        defaults={
            "examination": revision.examination,
            "title": f"Rev #{revision.revision_number}: {revision.sub_topic.title}",
            "description": revision.notes or "",
            "event_type": "revision",
            "start_datetime": start_dt,
            "end_datetime": end_dt,
            "all_day": False,
            "color": "#f59e0b" if revision.status != "completed" else "#10b981",
            "status": revision.status,
        },
    )
    return event
