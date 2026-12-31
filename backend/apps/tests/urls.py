from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    QuestionBankViewSet,
    TestAttemptResultView,
    TestResultViewSet,
    TestTypeViewSet,
    TestViewSet,
)

test_type_router = DefaultRouter()
test_type_router.register("", TestTypeViewSet, basename="test-type")

test_router = DefaultRouter()
test_router.register("", TestViewSet, basename="test")

question_router = DefaultRouter()
question_router.register("", QuestionBankViewSet, basename="question")

result_router = DefaultRouter()
result_router.register("", TestResultViewSet, basename="test-result")

urlpatterns = [
    path("test-types/", include(test_type_router.urls)),
    path("tests/", include(test_router.urls)),
    path("questions/", include(question_router.urls)),
    path("test-attempts/<uuid:pk>/result/", TestAttemptResultView.as_view(), name="test-attempt-result"),
    path("test-results/", include(result_router.urls)),
]
