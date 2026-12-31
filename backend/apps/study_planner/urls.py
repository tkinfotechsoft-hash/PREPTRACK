from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import StudyScheduleViewSet

router = DefaultRouter()
router.register("", StudyScheduleViewSet, basename="study-schedule")

urlpatterns = [
    path("", include(router.urls)),
]
