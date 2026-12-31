from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import DailyGoalViewSet

router = DefaultRouter()
router.register("", DailyGoalViewSet, basename="goal")

urlpatterns = [
    path("", include(router.urls)),
]
