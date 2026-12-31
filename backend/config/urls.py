from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    return Response({"status": "ok", "service": "PrepTrack ERP API"})


urlpatterns = [
    path("", health_check, name="root-health"),
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/auth/", include("apps.authentication.urls")),
    path("api/examinations/", include("apps.examinations.urls")),
    path("api/", include("apps.syllabus.urls")),
    path("api/study-schedules/", include("apps.study_planner.urls")),
    path("api/", include("apps.progress.urls")),
    path("api/", include("apps.tests.urls")),
    path("api/revisions/", include("apps.revisions.urls")),
    path("api/calendar/", include("apps.calendar_app.urls")),
    path("api/goals/", include("apps.goals.urls")),
    path("api/notes/", include("apps.notes.urls")),
    path("api/notifications/", include("apps.notifications.urls")),
    path("api/", include("apps.reports.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
