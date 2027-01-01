from django.urls import path
from .views import (
    DashboardSubjectProgressView,
    DashboardSummaryView,
    DashboardTestPerformanceView,
    DashboardWeeklyAnalyticsView,
    DataBackupView,
    GlobalSearchView,
    ReportView,
    StorageMetricsView,
)

urlpatterns = [
    path("dashboard/summary/", DashboardSummaryView.as_view(), name="dashboard-summary"),
    path("dashboard/weekly-analytics/", DashboardWeeklyAnalyticsView.as_view(), name="dashboard-weekly"),
    path("dashboard/subject-progress/", DashboardSubjectProgressView.as_view(), name="dashboard-subjects"),
    path("dashboard/test-performance/", DashboardTestPerformanceView.as_view(), name="dashboard-tests"),
    path("reports/<str:period>/", ReportView.as_view(), name="reports-detail"),
    path("search/", GlobalSearchView.as_view(), name="global-search"),
    path("backup/", DataBackupView.as_view(), name="data-backup"),
    path("storage-metrics/", StorageMetricsView.as_view(), name="storage-metrics"),
]
