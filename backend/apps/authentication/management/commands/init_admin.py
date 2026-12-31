import os
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from apps.authentication.models import UserProfile, UserSettings

User = get_user_model()


class Command(BaseCommand):
    help = "Initialize the single authorized user account for PrepTrack ERP."

    def handle(self, *args, **options):
        username = os.getenv("ADMIN_USERNAME", "admin")
        email = os.getenv("ADMIN_EMAIL", "admin@preptrack.local")
        password = os.getenv("ADMIN_PASSWORD", "ChangeMe123!")

        user, created = User.objects.get_or_create(
            username=username,
            defaults={
                "email": email,
                "is_staff": True,
                "is_superuser": True,
            },
        )
        if created:
            user.set_password(password)
            user.save()
            self.stdout.write(self.style.SUCCESS(f"Created authorized user '{username}'."))
        else:
            self.stdout.write(self.style.WARNING(f"User '{username}' already exists."))

        UserProfile.objects.get_or_create(
            user=user,
            defaults={"full_name": "PrepTrack Aspirant", "email": email},
        )
        UserSettings.objects.get_or_create(user=user)
        self.stdout.write(self.style.SUCCESS("Profile and UserSettings initialized."))
