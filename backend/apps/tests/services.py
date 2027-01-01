import csv
import io
from datetime import timedelta
from decimal import Decimal
import openpyxl
from django.db import transaction
from django.db.models import Avg, Max, Min, Count
from django.utils import timezone
from apps.tests.models import (
    QuestionBank,
    Test,
    TestAnswer,
    TestAttempt,
    TestResult,
)


@transaction.atomic
def start_test_attempt(user, test: Test) -> TestAttempt:
    # Resume existing in-progress attempt if not expired
    existing = TestAttempt.objects.filter(
        user=user, test=test, status="in_progress"
    ).order_by("-started_at").first()
    if existing:
        if timezone.now() >= existing.expires_at:
            submit_test_attempt(user, test, existing, auto_submit=True)
        else:
            return existing

    now = timezone.now()
    expires_at = now + timedelta(minutes=test.duration_minutes or 60)
    attempt = TestAttempt.objects.create(
        user=user,
        test=test,
        expires_at=expires_at,
        status="in_progress",
    )
    if test.status in ("draft", "scheduled"):
        test.status = "in_progress"
        test.save(update_fields=["status", "updated_at"])
    return attempt


@transaction.atomic
def save_test_answer(
    user,
    test: Test,
    question: QuestionBank,
    selected_option=None,
    is_marked_for_review=None,
):
    attempt = TestAttempt.objects.filter(
        user=user, test=test, status="in_progress"
    ).order_by("-started_at").first()
    if not attempt:
        raise ValueError("No active test attempt found.")
    if timezone.now() >= attempt.expires_at:
        submit_test_attempt(user, test, attempt, auto_submit=True)
        raise ValueError("Test time has expired. Attempt was automatically submitted.")

    answer, _ = TestAnswer.objects.get_or_create(attempt=attempt, question=question)
    if selected_option is not None:
        answer.selected_option = selected_option if selected_option in ("A", "B", "C", "D") else None
    if is_marked_for_review is not None:
        answer.is_marked_for_review = bool(is_marked_for_review)
    answer.save()
    return answer


@transaction.atomic
def submit_test_attempt(user, test: Test, attempt: TestAttempt = None, auto_submit: bool = False) -> TestResult:
    if attempt is None:
        attempt = TestAttempt.objects.filter(
            user=user, test=test, status="in_progress"
        ).order_by("-started_at").first()
    if not attempt:
        raise ValueError("No active test attempt to submit.")
    if attempt.status in ("submitted", "auto_submitted") and hasattr(attempt, "result"):
        return attempt.result

    now = timezone.now()
    if now > attempt.expires_at:
        auto_submit = True

    questions = list(QuestionBank.objects.filter(test=test, user=user))
    answers_map = {a.question_id: a for a in attempt.answers.all()}

    total_questions = len(questions)
    correct_count = 0
    incorrect_count = 0
    unattempted_count = 0
    marks_obtained = Decimal("0.00")
    maximum_marks = Decimal("0.00")

    for q in questions:
        q_marks = q.marks if q.marks is not None else test.marks_per_correct
        q_neg = q.negative_marks if q.negative_marks is not None else test.negative_marks
        maximum_marks += Decimal(str(q_marks))

        ans = answers_map.get(q.id)
        if not ans or not ans.selected_option:
            unattempted_count += 1
            if ans:
                ans.is_correct = None
                ans.marks_awarded = Decimal("0.00")
                ans.save(update_fields=["is_correct", "marks_awarded"])
        elif ans.selected_option == q.correct_answer:
            correct_count += 1
            awarded = Decimal(str(q_marks))
            marks_obtained += awarded
            ans.is_correct = True
            ans.marks_awarded = awarded
            ans.save(update_fields=["is_correct", "marks_awarded"])
        else:
            incorrect_count += 1
            deducted = -Decimal(str(q_neg))
            marks_obtained += deducted
            ans.is_correct = False
            ans.marks_awarded = deducted
            ans.save(update_fields=["is_correct", "marks_awarded"])

    if total_questions == 0:
        maximum_marks = test.maximum_marks

    attempted_count = correct_count + incorrect_count
    score_pct = (marks_obtained / maximum_marks * Decimal("100.00")) if maximum_marks > 0 else Decimal("0.00")
    accuracy_pct = (
        Decimal(correct_count) / Decimal(attempted_count) * Decimal("100.00")
        if attempted_count > 0
        else Decimal("0.00")
    )

    elapsed_seconds = max(0, int((min(now, attempt.expires_at) - attempt.started_at).total_seconds()))
    attempt.submitted_at = now
    attempt.time_taken_seconds = elapsed_seconds
    attempt.status = "auto_submitted" if auto_submit else "submitted"
    attempt.save()

    test.status = "completed"
    test.save(update_fields=["status", "updated_at"])

    result = TestResult.objects.create(
        user=user,
        test=test,
        attempt=attempt,
        source_mode="online_mcq",
        total_questions=total_questions,
        attempted_count=attempted_count,
        correct_count=correct_count,
        incorrect_count=incorrect_count,
        unattempted_count=unattempted_count,
        maximum_marks=maximum_marks,
        marks_obtained=marks_obtained,
        score_percentage=round(score_pct, 2),
        accuracy_percentage=round(accuracy_pct, 2),
        time_taken_minutes=max(1, round(elapsed_seconds / 60)) if elapsed_seconds > 0 else 0,
        passed=score_pct >= test.pass_percentage,
    )
    return result


@transaction.atomic
def bulk_import_questions(user, test: Test, file_obj):
    name = file_obj.name.lower()
    rows = []
    if name.endswith(".csv"):
        decoded = file_obj.read().decode("utf-8-sig")
        rows = list(csv.DictReader(io.StringIO(decoded)))
    elif name.endswith(".xlsx"):
        wb = openpyxl.load_workbook(file_obj, read_only=True)
        ws = wb.active
        headers = [str(c.value or "").strip().lower() for c in next(ws.iter_rows(min_row=1, max_row=1))]
        for r in ws.iter_rows(min_row=2, values_only=True):
            if any(r):
                rows.append(dict(zip(headers, r)))
    else:
        raise ValueError("Unsupported file format.")

    created = 0
    for idx, row in enumerate(rows):
        norm = {str(k).strip().lower(): (str(v).strip() if v is not None else "") for k, v in row.items()}
        q_text = norm.get("question") or norm.get("question_text")
        opt_a = norm.get("option_a") or norm.get("a")
        opt_b = norm.get("option_b") or norm.get("b")
        opt_c = norm.get("option_c") or norm.get("c")
        opt_d = norm.get("option_d") or norm.get("d")
        correct = (norm.get("correct_answer") or norm.get("answer") or "A").upper()[:1]
        if not (q_text and opt_a and opt_b and opt_c and opt_d) or correct not in ("A", "B", "C", "D"):
            continue
        marks = Decimal(norm.get("marks") or str(test.marks_per_correct))
        neg = Decimal(norm.get("negative_marks") or str(test.negative_marks))
        diff = norm.get("difficulty", "medium").lower()
        if diff not in ("easy", "medium", "hard"):
            diff = "medium"

        QuestionBank.objects.create(
            user=user,
            test=test,
            examination=test.examination,
            subject=test.subject,
            question_text=q_text,
            option_a=opt_a,
            option_b=opt_b,
            option_c=opt_c,
            option_d=opt_d,
            correct_answer=correct,
            explanation=norm.get("explanation", ""),
            difficulty=diff,
            marks=marks,
            negative_marks=neg,
            display_order=idx,
        )
        created += 1

    return {"created_questions": created}


def get_test_analytics(user, examination_id=None, subject_id=None, test_type_id=None, date_from=None, date_to=None):
    qs = TestResult.objects.filter(user=user).exclude(
        test__status__in=["draft", "cancelled"]
    ).select_related("test", "test__test_type", "test__subject", "test__examination")

    if examination_id:
        qs = qs.filter(test__examination_id=examination_id)
    if subject_id:
        qs = qs.filter(test__subject_id=subject_id)
    if test_type_id:
        qs = qs.filter(test__test_type_id=test_type_id)
    if date_from:
        qs = qs.filter(created_at__date__gte=date_from)
    if date_to:
        qs = qs.filter(created_at__date__lte=date_to)

    agg = qs.aggregate(
        total_tests=Count("id"),
        avg_score=Avg("score_percentage"),
        highest_score=Max("score_percentage"),
        lowest_score=Min("score_percentage"),
        avg_accuracy=Avg("accuracy_percentage"),
    )

    results_list = list(qs.order_by("created_at"))
    score_trend = [
        {
            "id": str(r.id),
            "test_name": r.test.name,
            "date": (r.test.test_date or r.created_at.date()).isoformat(),
            "score_percentage": float(r.score_percentage),
            "accuracy_percentage": float(r.accuracy_percentage),
            "source_mode": r.source_mode,
            "correct": r.correct_count,
            "incorrect": r.incorrect_count,
            "unattempted": r.unattempted_count,
        }
        for r in results_list
    ]

    # Subject-wise breakdown
    subj_map = {}
    for r in results_list:
        s_name = r.test.subject.name if r.test.subject else "General / Full Syllabus"
        subj_map.setdefault(s_name, []).append(float(r.score_percentage))
    subject_performance = [
        {"subject": k, "average_score": round(sum(v) / len(v), 2), "test_count": len(v)}
        for k, v in subj_map.items()
    ]

    # Test-type breakdown
    type_map = {}
    for r in results_list:
        t_name = r.test.test_type.name
        type_map.setdefault(t_name, []).append(float(r.score_percentage))
    test_type_performance = [
        {"test_type": k, "average_score": round(sum(v) / len(v), 2), "test_count": len(v)}
        for k, v in type_map.items()
    ]

    weak_subjects = sorted([s for s in subject_performance if s["average_score"] < 50], key=lambda x: x["average_score"])

    return {
        "summary": {
            "total_tests_completed": agg["total_tests"] or 0,
            "average_score": round(float(agg["avg_score"] or 0), 2),
            "highest_score": round(float(agg["highest_score"] or 0), 2),
            "lowest_score": round(float(agg["lowest_score"] or 0), 2),
            "average_accuracy": round(float(agg["avg_accuracy"] or 0), 2),
        },
        "score_trend": score_trend,
        "subject_performance": subject_performance,
        "test_type_performance": test_type_performance,
        "weak_subjects": weak_subjects,
    }
