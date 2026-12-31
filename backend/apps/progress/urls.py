from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    TopicProgressListView,
    ProgressUpdateView,
    SubjectSummaryView,
    OverallSummaryView,
    StudyLogViewSet,
)

log_router = DefaultRouter()
log_router.register("", StudyLogViewSet, basename="study-log")

urlpatterns = [
    path("progress/", TopicProgressListView.as_view(), name="progress-list"),
    path("progress/update/", ProgressUpdateView.as_view(), name="progress-update"),
    path("progress/subject-summary/", SubjectSummaryView.as_view(), name="progress-subject-summary"),
    path("progress/overall-summary/", OverallSummaryView.as_view(), name="progress-overall-summary"),
    path("study-logs/", include(log_router.urls)),
]
