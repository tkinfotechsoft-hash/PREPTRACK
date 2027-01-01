from datetime import date, time, timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from apps.calendar_app.models import CalendarEvent
from apps.examinations.models import Examination
from apps.revisions.models import Revision
from apps.syllabus.models import MainTopic, Subject, SubTopic
from apps.tests.models import QuestionBank, Test, TestType

User = get_user_model()


class PrepTrackIntegrationTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="aspirant", password="StrongPassword123!")
        self.other_user = User.objects.create_user(username="intruder", password="StrongPassword123!")

        # Login via JWT
        resp = self.client.post("/api/auth/login/", {"username": "aspirant", "password": "StrongPassword123!"})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.token = resp.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token}")

    def test_unauthorized_access_blocked(self):
        self.client.credentials()
        resp = self.client.get("/api/examinations/")
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_shared_erp_data_and_separate_user_profiles(self):
        # Superadmin / user1 creates an examination
        exam = Examination.objects.create(user=self.other_user, name="Shared UPSC Exam")

        # Authenticated user sees the same shared examination
        resp_exam = self.client.get(f"/api/examinations/{exam.id}/")
        self.assertEqual(resp_exam.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_exam.data["name"], "Shared UPSC Exam")

        # Each user has their own separate UserProfile
        prof_aspirant = self.client.get("/api/auth/profile/")
        self.assertEqual(prof_aspirant.data["username"], "aspirant")

        login_other = self.client.post(
            "/api/auth/login/",
            {"username": "intruder", "password": "StrongPassword123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_other.data['access']}")
        prof_other = self.client.get("/api/auth/profile/")
        self.assertEqual(prof_other.data["username"], "intruder")
        self.assertNotEqual(prof_aspirant.data["id"], prof_other.data["id"])

    def test_syllabus_hierarchy_progress_and_revision_workflow(self):
        # 1. Create Exam -> Subject -> MainTopic -> 2 Subtopics
        exam_resp = self.client.post("/api/examinations/", {"name": "UPSC CSE", "category": "UPSC", "exam_date": "2027-05-25"})
        self.assertEqual(exam_resp.status_code, status.HTTP_201_CREATED)
        exam_id = exam_resp.data["id"]

        subj_resp = self.client.post("/api/subjects/", {"examination": exam_id, "name": "Indian Polity"})
        subj_id = subj_resp.data["id"]

        main_resp = self.client.post("/api/main-topics/", {"subject": subj_id, "title": "Fundamental Rights"})
        main_id = main_resp.data["id"]

        sub1 = self.client.post("/api/subtopics/", {"main_topic": main_id, "title": "Right to Equality"}).data
        sub2 = self.client.post("/api/subtopics/", {"main_topic": main_id, "title": "Right to Freedom"}).data

        # 2. Complete sub1 via progress update workflow
        prog_resp = self.client.post(
            "/api/progress/update/",
            {
                "sub_topic": sub1["id"],
                "completion_percentage": 100,
                "actual_duration_minutes": 90,
                "status": "completed",
                "study_date": date.today().isoformat(),
            },
        )
        self.assertEqual(prog_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(prog_resp.data["overall_progress"]["percentage"], 50.0)
        self.assertEqual(prog_resp.data["subject_progress"]["percentage"], 50.0)
        self.assertEqual(prog_resp.data["revisions_generated"], 4)  # 1, 7, 15, 30 days
        self.assertEqual(Revision.objects.filter(user=self.user, sub_topic_id=sub1["id"]).count(), 4)

        # 3. Verify Dashboard reflects updated values
        dash = self.client.get(f"/api/dashboard/summary/?examination={exam_id}")
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(dash.data["kpis"]["overall_percentage"], 50.0)
        self.assertEqual(dash.data["kpis"]["today_actual_hours"], 1.5)
        self.assertEqual(dash.data["kpis"]["completed_topics"], 1)

    def test_study_schedule_overlap_and_calendar_sync(self):
        exam = Examination.objects.create(user=self.user, name="TNPSC Group 1")
        today_str = date.today().isoformat()

        r1 = self.client.post(
            "/api/study-schedules/",
            {
                "examination": str(exam.id),
                "title": "Morning Session",
                "study_date": today_str,
                "start_time": "06:00",
                "end_time": "07:00",
            },
        )
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        sched_id = r1.data["id"]

        # Calendar event synced without duplicates
        self.assertEqual(CalendarEvent.objects.filter(user=self.user, source_id=sched_id).count(), 1)

        # Overlapping schedule returns 409 warning
        r_overlap = self.client.post(
            "/api/study-schedules/",
            {
                "examination": str(exam.id),
                "title": "Overlap",
                "study_date": today_str,
                "start_time": "06:30",
                "end_time": "07:30",
            },
        )
        self.assertEqual(r_overlap.status_code, status.HTTP_409_CONFLICT)

        # Rescheduling updates original calendar event (no duplicate)
        tomorrow_str = (date.today() + timedelta(days=1)).isoformat()
        r_resched = self.client.post(f"/api/study-schedules/{sched_id}/reschedule/", {"study_date": tomorrow_str})
        self.assertEqual(r_resched.status_code, status.HTTP_200_OK)
        self.assertEqual(CalendarEvent.objects.filter(user=self.user, source_id=sched_id).count(), 1)

    def test_test_types_online_mcq_scoring_and_manual_results(self):
        exam = Examination.objects.create(user=self.user, name="SSC CGL")
        tt_resp = self.client.post("/api/test-types/", {"name": "Custom Mock", "default_duration_minutes": 30})
        self.assertEqual(tt_resp.status_code, status.HTTP_201_CREATED)
        tt_id = tt_resp.data["id"]

        # Create Online MCQ test
        test_resp = self.client.post(
            "/api/tests/",
            {
                "name": "Quant Mini Mock",
                "test_type": tt_id,
                "examination": str(exam.id),
                "duration_minutes": 30,
                "maximum_marks": 4,
                "total_questions": 2,
                "marks_per_correct": 2,
                "negative_marks": 0.5,
                "test_mode": "online_mcq",
                "status": "scheduled",
            },
        )
        self.assertEqual(test_resp.status_code, status.HTTP_201_CREATED)
        test_id = test_resp.data["id"]

        # Cannot delete used test type
        del_tt = self.client.delete(f"/api/test-types/{tt_id}/")
        self.assertEqual(del_tt.status_code, status.HTTP_400_BAD_REQUEST)

        # Add 2 questions
        q1 = QuestionBank.objects.create(
            user=self.user, test_id=test_id, examination=exam,
            question_text="2+2=?", option_a="3", option_b="4", option_c="5", option_d="6",
            correct_answer="B", marks=Decimal("2.00"), negative_marks=Decimal("0.50")
        )
        q2 = QuestionBank.objects.create(
            user=self.user, test_id=test_id, examination=exam,
            question_text="3+3=?", option_a="5", option_b="6", option_c="7", option_d="8",
            correct_answer="B", marks=Decimal("2.00"), negative_marks=Decimal("0.50")
        )

        # Start test -> verify correct_answer not exposed
        start_resp = self.client.post(f"/api/tests/{test_id}/start/")
        self.assertEqual(start_resp.status_code, status.HTTP_200_OK)
        self.assertNotIn("correct_answer", start_resp.data["questions"][0])

        # Answer q1 correctly (B) and q2 incorrectly (A)
        self.client.post(f"/api/tests/{test_id}/save-answer/", {"question": str(q1.id), "selected_option": "B"})
        self.client.post(f"/api/tests/{test_id}/save-answer/", {"question": str(q2.id), "selected_option": "A"})

        # Submit -> score should be 2.0 - 0.5 = 1.5 / 4.0 = 37.5%, accuracy = 50%
        sub_resp = self.client.post(f"/api/tests/{test_id}/submit/")
        self.assertEqual(sub_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(float(sub_resp.data["marks_obtained"]), 1.5)
        self.assertEqual(float(sub_resp.data["accuracy_percentage"]), 50.0)

        # Manual result validation failure
        bad_manual = self.client.post(
            "/api/test-results/manual/",
            {
                "test": test_id,
                "total_questions": 10,
                "attempted_count": 8,
                "correct_count": 5,
                "incorrect_count": 2,  # 5+2 != 8
                "unattempted_count": 2,
                "marks_obtained": 10,
                "maximum_marks": 20,
            },
        )
        self.assertEqual(bad_manual.status_code, status.HTTP_400_BAD_REQUEST)

        # Report exports
        for fmt in ("csv", "xlsx", "pdf"):
            exp = self.client.get(f"/api/reports/weekly/?export={fmt}")
            self.assertEqual(exp.status_code, status.HTTP_200_OK)

    def test_cross_user_shared_fk_and_mass_assignment_blocked(self):
        other_exam = Examination.objects.create(user=self.other_user, name="Shared Exam")

        # User can create Subject under shared Examination
        resp_subj = self.client.post(
            "/api/subjects/",
            {"examination": str(other_exam.id), "name": "Shared Polity"},
            format="json",
        )
        self.assertEqual(resp_subj.status_code, status.HTTP_201_CREATED)

        # Attempting to spoof `user` field in examination creation still records self.user
        resp_exam = self.client.post(
            "/api/examinations/",
            {"name": "My Exam", "user": self.other_user.id},
            format="json",
        )
        self.assertEqual(resp_exam.status_code, status.HTTP_201_CREATED)
        created_exam = Examination.objects.get(id=resp_exam.data["id"])
        self.assertEqual(created_exam.user_id, self.user.id)

    def test_jwt_logout_blacklist_and_upload_security(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        # Login & logout blacklists refresh token
        login_resp = self.client.post("/api/auth/login/", {"username": "aspirant", "password": "StrongPassword123!"}, format="json")
        refresh_token = login_resp.data["refresh"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_resp.data['access']}")
        logout_resp = self.client.post("/api/auth/logout/", {"refresh": refresh_token}, format="json")
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

        # Reusing blacklisted refresh token must be rejected
        refresh_resp = self.client.post("/api/auth/refresh/", {"refresh": refresh_token}, format="json")
        self.assertEqual(refresh_resp.status_code, status.HTTP_401_UNAUTHORIZED)

        # Malicious non-image file disguised as .png must be rejected
        fake_img = SimpleUploadedFile("evil.png", b"not-a-real-png-binary", content_type="image/png")
        img_resp = self.client.put("/api/auth/profile/", {"profile_image": fake_img}, format="multipart")
        self.assertEqual(img_resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_csv_formula_injection_sanitized(self):
        from apps.reports.services import _safe_csv_cell
        self.assertEqual(_safe_csv_cell("=CMD()"), "'=CMD()")
        self.assertEqual(_safe_csv_cell("+1+1"), "'+1+1")
        self.assertEqual(_safe_csv_cell("Normal Subject"), "Normal Subject")

    def test_login_with_email_or_username(self):
        self.user.email = "aspirant@preptrack.local"
        self.user.save(update_fields=["email"])
        resp = self.client.post(
            "/api/auth/login/",
            {"username": "aspirant@preptrack.local", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["user"]["username"], "aspirant")

    def test_supabase_auth_provider_wiring(self):
        import os
        from unittest.mock import patch

        self.user.email = "aspirant@preptrack.local"
        self.user.save(update_fields=["email"])

        with patch.dict(
            os.environ,
            {
                "SUPABASE_AUTH_ENABLED": "True",
                "SUPABASE_URL": "https://umaufbvqimtgrpmyrvyb.supabase.co",
                "SUPABASE_ANON_KEY": "test-anon-key",
            },
        ), patch("apps.authentication.serializers.authenticate_with_supabase", return_value={"access_token": "sb-tok"}):
            resp = self.client.post(
                "/api/auth/login/",
                {"username": "aspirant", "password": "AnySupabasePassword123!"},
                format="json",
            )
            self.assertEqual(resp.status_code, status.HTTP_200_OK)
            self.assertEqual(resp.data["auth_provider"], "supabase")
            self.assertIn("access", resp.data)

    def test_user_management_superadmin_only_and_disabled_for_other_users(self):
        # Non-superuser cannot access /api/auth/users/ (403 Forbidden)
        resp_forbidden = self.client.get("/api/auth/users/")
        self.assertEqual(resp_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Non-superuser still has full access to ERP modules
        resp_exams = self.client.get("/api/examinations/")
        self.assertEqual(resp_exams.status_code, status.HTTP_200_OK)

        # Promote self.user to superuser and create a new standard user
        self.user.is_superuser = True
        self.user.save(update_fields=["is_superuser"])

        create_resp = self.client.post(
            "/api/auth/users/",
            {
                "username": "student1",
                "email": "student1@preptrack.local",
                "full_name": "Student One",
                "password": "StudentPassword123!",
            },
            format="json",
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        self.assertFalse(create_resp.data["is_superuser"])

        # New standard user can log in and use ERP, but gets 403 on User Management
        login_student = self.client.post(
            "/api/auth/login/",
            {"username": "student1", "password": "StudentPassword123!"},
            format="json",
        )
        self.assertEqual(login_student.status_code, status.HTTP_200_OK)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_student.data['access']}")
        self.assertEqual(self.client.get("/api/examinations/").status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get("/api/auth/users/").status_code, status.HTTP_403_FORBIDDEN)

        # Even with SUPABASE_AUTH_ENABLED=True and GoTrue returning None, created user can still log in via Supabase PostgreSQL
        import os
        from unittest.mock import patch
        with patch.dict(
            os.environ,
            {"SUPABASE_AUTH_ENABLED": "True", "SUPABASE_URL": "https://example.supabase.co", "SUPABASE_ANON_KEY": "anon"},
        ), patch("apps.authentication.serializers.authenticate_with_supabase", return_value=None):
            login_fallback = self.client.post(
                "/api/auth/login/",
                {"username": "student1", "password": "StudentPassword123!"},
                format="json",
            )
            self.assertEqual(login_fallback.status_code, status.HTTP_200_OK)

    def test_storage_metrics_endpoint(self):
        resp = self.client.get("/api/storage-metrics/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn("database_size_mb", resp.data)
        self.assertIn("tables", resp.data)
        self.assertIn("media_storage", resp.data)
