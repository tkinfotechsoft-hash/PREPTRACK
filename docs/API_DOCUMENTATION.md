# PrepTrack ERP - REST API Documentation

Base URL: `/api/`
Authentication: `Authorization: Bearer <access_token>` (JWT)

## Authentication
- `POST /api/auth/login/` — Obtain JWT access & refresh tokens + user profile & settings
- `POST /api/auth/refresh/` — Refresh access token
- `POST /api/auth/logout/` — Blacklist refresh token
- `GET / PUT /api/auth/profile/` — Get or update profile
- `GET / PUT /api/auth/settings/` — Get or update user settings
- `POST /api/auth/change-password/` — Change password

## Examinations & Syllabus
- `GET / POST /api/examinations/`, `PUT / DELETE /api/examinations/{id}/`, `POST /api/examinations/{id}/set-active/`
- `GET / POST /api/subjects/`, `PUT / DELETE /api/subjects/{id}/`, `POST /api/subjects/reorder/`
- `GET / POST /api/main-topics/`, `PUT / DELETE /api/main-topics/{id}/`, `POST /api/main-topics/reorder/`
- `GET / POST /api/subtopics/`, `PUT / DELETE /api/subtopics/{id}/`, `POST /api/subtopics/reorder/`
- `GET /api/syllabus/hierarchy/?examination=<id>` — Full 3-level tree with backend-calculated percentages
- `POST /api/syllabus/import/` — Bulk CSV/XLSX syllabus import

## Study Planner & Progress
- `GET / POST /api/study-schedules/`, `PUT / DELETE /api/study-schedules/{id}/`
- `POST /api/study-schedules/{id}/reschedule/`, `duplicate/`, `mark-status/`
- `GET /api/progress/`, `POST /api/progress/update/`, `GET /api/progress/subject-summary/`, `GET /api/progress/overall-summary/`
- `GET / POST /api/study-logs/`, `PUT /api/study-logs/{id}/`

## Tests & Online MCQ Engine
- `GET / POST /api/test-types/`, `PUT / DELETE /api/test-types/{id}/`
- `GET / POST /api/tests/`, `GET / PUT / DELETE /api/tests/{id}/`, `POST /api/tests/{id}/duplicate/`
- `GET / POST /api/questions/`, `POST /api/questions/import/`
- `POST /api/tests/{id}/start/`, `save-answer/`, `submit/`
- `GET /api/test-attempts/{id}/result/`
- `GET /api/test-results/`, `POST /api/test-results/manual/`, `PUT /api/test-results/{id}/`, `GET /api/test-results/analytics/`

## Calendar, Revisions, Productivity & Reports
- `GET / POST /api/calendar/events/`, `PUT / DELETE /api/calendar/events/{id}/`
- `GET / POST /api/revisions/`, `PUT / DELETE /api/revisions/{id}/`, `POST /api/revisions/{id}/complete/`, `GET /api/revisions/summary/`
- `GET / POST /api/goals/`, `PUT / DELETE /api/goals/{id}/`
- `GET / POST /api/notes/`, `PUT / DELETE /api/notes/{id}/`, `POST /api/notes/{id}/toggle-pin/`, `toggle-archive/`
- `GET /api/notifications/`, `POST /api/notifications/{id}/mark-read/`, `POST /api/notifications/mark-all-read/`
- `GET /api/dashboard/summary/`, `weekly-analytics/`, `subject-progress/`, `test-performance/`
- `GET /api/reports/{daily|weekly|monthly}/?export={pdf|xlsx|csv}`
- `GET /api/search/?q=<query>`, `GET /api/backup/`
