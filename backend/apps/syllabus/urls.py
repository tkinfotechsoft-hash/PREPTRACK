from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    SubjectViewSet,
    MainTopicViewSet,
    SubTopicViewSet,
    SyllabusHierarchyView,
    SyllabusImportView,
)

subject_router = DefaultRouter()
subject_router.register("", SubjectViewSet, basename="subject")

main_topic_router = DefaultRouter()
main_topic_router.register("", MainTopicViewSet, basename="main-topic")

subtopic_router = DefaultRouter()
subtopic_router.register("", SubTopicViewSet, basename="subtopic")

urlpatterns = [
    path("subjects/", include(subject_router.urls)),
    path("main-topics/", include(main_topic_router.urls)),
    path("subtopics/", include(subtopic_router.urls)),
    path("syllabus/hierarchy/", SyllabusHierarchyView.as_view(), name="syllabus-hierarchy"),
    path("syllabus/import/", SyllabusImportView.as_view(), name="syllabus-import"),
]
