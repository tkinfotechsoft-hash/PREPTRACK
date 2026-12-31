from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from common.permissions import IsOwner
from .models import Note
from .serializers import NoteSerializer


class NoteViewSet(viewsets.ModelViewSet):
    serializer_class = NoteSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    filterset_fields = ["examination", "subject", "main_topic", "sub_topic", "is_pinned", "is_archived"]
    search_fields = ["title", "content"]
    ordering_fields = ["updated_at", "created_at", "is_pinned"]

    def get_queryset(self):
        return Note.objects.filter(user=self.request.user).select_related(
            "examination", "subject", "main_topic", "sub_topic"
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=["post"], url_path="toggle-pin")
    def toggle_pin(self, request, pk=None):
        note = self.get_object()
        note.is_pinned = not note.is_pinned
        note.save(update_fields=["is_pinned", "updated_at"])
        return Response(NoteSerializer(note).data)

    @action(detail=True, methods=["post"], url_path="toggle-archive")
    def toggle_archive(self, request, pk=None):
        note = self.get_object()
        note.is_archived = not note.is_archived
        note.save(update_fields=["is_archived", "updated_at"])
        return Response(NoteSerializer(note).data)
