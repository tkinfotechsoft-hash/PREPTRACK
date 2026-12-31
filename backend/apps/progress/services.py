from datetime import date, timedelta
from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from apps.authentication.models import UserSettings
from apps.calendar_app.services import (
    sync_revision_calendar_event,
    sync_study_schedule_calendar_event,
)
from apps.progress.models import StudyLog, TopicProgress
from apps.revisions.models import Revision
from apps.study_planner.models import StudySchedule
from apps.syllabus.models import SubTopic
from apps.syllabus.services import (
    get_examination_overall_progress,
    get_main_topic_percentage,
    get_subject_percentage,
)


@transaction.atomic
def record_progress_update(
    *,
    user,
    sub_topic: SubTopic,
    completion_percentage,
    actual_duration_minutes: int,
    status: str,
    difficulty_experienced: str = "medium",
    notes: str = "",
    study_date=None,
    completion_date=None,
    schedule: StudySchedule = None,
    is_manual_correction: bool = False,
    correction_reason: str = "",
):
    """
    Full progress update workflow:
    1. Save separate StudyLog (never overwrite historical logs)
    2. Update TopicProgress & SubTopic status
    3. Update linked StudySchedule if provided
    4. Generate revision recommendations if completed and auto_revision_suggestions enabled
    5. Recalculate main heading, subject, and overall examination progress
    """
    today = timezone.localdate()
    if isinstance(study_date, str) and study_date:
        study_date = date.fromisoformat(study_date)
    else:
        study_date = study_date or today
    if isinstance(completion_date, str) and completion_date:
        completion_date = date.fromisoformat(completion_date)
    pct = Decimal(str(completion_percentage))

    if status == "completed":
        pct = Decimal("100.00")
        completion_date = completion_date or study_date
    elif status == "needs_revision":
        pct = Decimal("100.00")
    elif status == "not_started":
        pct = Decimal("0.00")

    examination = sub_topic.main_topic.subject.examination

    study_log = StudyLog.objects.create(
        user=user,
        examination=examination,
        sub_topic=sub_topic,
        schedule=schedule,
        study_date=study_date,
        actual_duration_minutes=max(0, int(actual_duration_minutes)),
        completion_percentage_after=pct,
        status_after=status,
        difficulty_experienced=difficulty_experienced,
        notes=notes,
        is_manual_correction=is_manual_correction,
        correction_reason=correction_reason,
    )

    topic_progress, _ = TopicProgress.objects.get_or_create(
        user=user,
        sub_topic=sub_topic,
    )
    topic_progress.completion_percentage = pct
    topic_progress.status = status
    topic_progress.difficulty_experienced = difficulty_experienced
    topic_progress.total_study_minutes += max(0, int(actual_duration_minutes))
    topic_progress.last_studied_date = study_date
    if completion_date:
        topic_progress.completion_date = completion_date
    if notes:
        topic_progress.notes = notes
    topic_progress.save()

    # Sync SubTopic status
    if status in ("not_started", "in_progress", "completed", "needs_revision"):
        sub_topic.status = status
        sub_topic.save(update_fields=["status", "updated_at"])

    # Sync linked schedule if provided
    if schedule:
        if status in ("completed", "needs_revision"):
            schedule.status = "completed"
        elif status == "skipped":
            schedule.status = "skipped"
        else:
            schedule.status = "partial"
        schedule.save(update_fields=["status", "updated_at"])
        sync_study_schedule_calendar_event(schedule)

    # Generate revision recommendations when completed
    created_revisions = []
    if status == "completed":
        user_settings, _ = UserSettings.objects.get_or_create(user=user)
        if user_settings.auto_revision_suggestions:
            intervals = user_settings.revision_intervals or [1, 7, 15, 30]
            base_date = completion_date or study_date
            for idx, days in enumerate(intervals, start=1):
                rev_date = base_date + timedelta(days=int(days))
                exists = Revision.objects.filter(
                    user=user,
                    sub_topic=sub_topic,
                    revision_number=idx,
                ).exists()
                if not exists:
                    rev = Revision.objects.create(
                        user=user,
                        examination=examination,
                        sub_topic=sub_topic,
                        revision_number=idx,
                        scheduled_date=rev_date,
                        status="pending",
                        notes=f"Auto-scheduled {days} day(s) after completion.",
                    )
                    sync_revision_calendar_event(rev)
                    created_revisions.append(rev)

    main_progress = get_main_topic_percentage(sub_topic.main_topic)
    subject_progress = get_subject_percentage(sub_topic.main_topic.subject)
    overall_progress = get_examination_overall_progress(user, examination.id)

    return {
        "study_log_id": str(study_log.id),
        "topic_progress": {
            "sub_topic_id": str(sub_topic.id),
            "completion_percentage": float(topic_progress.completion_percentage),
            "status": topic_progress.status,
            "total_study_minutes": topic_progress.total_study_minutes,
        },
        "main_topic_progress": main_progress,
        "subject_progress": subject_progress,
        "overall_progress": overall_progress,
        "revisions_generated": len(created_revisions),
    }
