# PrepTrack ERP

A production-ready, single-user personal competitive examination preparation ERP built with **React + TypeScript + Vite (PWA)**, **Django + Django REST Framework + Simple JWT**, and **Supabase PostgreSQL**.

## Features & Modules

1. **Authentication & Security**: Single-user JWT authentication (`access` + `refresh` with rotation & blacklisting), no public registration, strict `IsOwner` data isolation, password change, profile & settings.
2. **Dashboard**: Fully dynamic KPI cards, circular syllabus progress, subject-wise progress, today's study plan with quick completion, weekly study bar chart, test performance trend line chart, upcoming/recent/overdue activity feeds.
3. **My Examinations**: Multi-exam support (UPSC, TNPSC, SSC, Banking, custom) with active examination switching.
4. **Syllabus Management**: 3-level hierarchy (Subject → Main Heading → Subtopic), backend-calculated progress percentages, safe deletion/archiving, drag/order support, and CSV/Excel bulk import.
5. **Study Planner**: Daily/Weekly/Monthly views, overlap detection warning, automatic overdue marking, duplicate & reschedule with calendar sync.
6. **Daily Progress Monitoring**: Separate immutable `StudyLog` history, manual correction audit flags, offline queue with auto-sync, automatic 1/7/15/30-day revision scheduling on topic completion.
7. **Test Type Master & Test Management**: Dynamic `GET /api/test-types/` dropdown, Online MCQ & Manual/Offline tests, CSV/Excel question import.
8. **Online MCQ Engine**: Persistent `TestAttempt`, server-side timer validation, auto-save answers, mark for review, auto-submit on expiry, positive & negative marking, accuracy calculation.
9. **Test History & Analytics**: Score trend, subject-wise & test-type performance, weak subjects, online vs manual result distinction.
10. **Calendar Management**: FullCalendar (Monthly, Weekly, Daily, Agenda/List) synced with source records (`Asia/Kolkata` default).
11. **Revision Management, Goals & Targets, Personal Notes, Reports & Analytics (PDF/Excel/CSV), Notifications, Settings & JSON Backup**.
12. **Mobile-First & PWA**: Responsive from `320px` to `1920px+`, bottom navigation + drawer on mobile, installable PWA with service worker and offline progress queueing.

---

## Local Setup

### 1. Backend (Django)

```bash
cd backend
python -m venv venv
# Windows:
.\venv\Scripts\activate
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py init_admin
python manage.py runserver
```

Default admin credentials are read from `.env` (`ADMIN_USERNAME`, `ADMIN_PASSWORD`).

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

---

## Testing

### Backend Integration Tests
```bash
cd backend
.\venv\Scripts\python.exe manage.py test apps.reports
```

### Frontend Unit Tests & Production Build
```bash
cd frontend
npm test
npm run build
```

---

## Production Deployment

### 1. Supabase (PostgreSQL)
1. Create a Supabase project and copy the PostgreSQL connection string (`DATABASE_URL`).
2. Ensure SSL is enabled (`DEBUG=False` enables `ssl_require=True` automatically in `config/settings.py`).
3. Run `python manage.py migrate` and `python manage.py init_admin` against the production `DATABASE_URL`.

### 2. Render (Django Backend)
- Root Directory: `backend`
- Build Command: `./build.sh`
- Start Command: `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT`
- Environment Variables: `SECRET_KEY`, `DEBUG=False`, `DATABASE_URL`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `DEFAULT_TIME_ZONE=Asia/Kolkata`, `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

### 3. Vercel (React Frontend)
- Root Directory: `frontend`
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment Variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
- `frontend/vercel.json` handles SPA client-side routing rewrites.

---

## Documentation
- [Database ER Diagram & Schema](docs/DATABASE_ER_DIAGRAM.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)

## Known Limitations & Pending Configuration
- **Production Deployment**: Live Supabase, Render, and Vercel deployments require your target account credentials and environment variables (`DATABASE_URL`, `SECRET_KEY`, `VITE_API_BASE_URL`). Local SQLite fallback (`USE_SQLITE_FALLBACK=True`) is enabled for local development/testing.
- **Email / Push Providers**: In-app notifications and optional browser `Notification` API alerts are implemented; external SMTP email or Web Push VAPID providers are not configured.
