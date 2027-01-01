import json
import logging
import os
import urllib.error
import urllib.request
from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import serializers
from rest_framework.exceptions import APIException

User = get_user_model()
logger = logging.getLogger(__name__)


class SupabaseUnavailable(APIException):
    status_code = 503
    default_detail = "The sign-in service is unavailable. Please try again shortly."
    default_code = "supabase_unavailable"


def is_supabase_auth_enabled() -> bool:
    url = os.getenv("SUPABASE_URL", "").strip()
    anon_key = os.getenv("SUPABASE_ANON_KEY", "").strip()
    enabled = os.getenv("SUPABASE_AUTH_ENABLED", "False").lower() in ("true", "1", "yes")
    return bool(enabled and url and anon_key)


def authenticate_with_supabase(email: str, password: str) -> dict | None:
    """
    Authenticate email + password against Supabase GoTrue Auth API.
    Returns parsed JSON payload on success, or None if Supabase rejects the credentials.
    Raises SupabaseUnavailable for any other failure (bad API key, rate limit, outage).
    """
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    anon_key = os.getenv("SUPABASE_ANON_KEY", "").strip()
    endpoint = f"{supabase_url}/auth/v1/token?grant_type=password"

    payload = json.dumps({"email": email, "password": password}).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "apikey": anon_key,
            "Authorization": f"Bearer {anon_key}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code == 400:
            return None
        logger.error("Supabase sign-in failed with HTTP %s", exc.code)
        raise SupabaseUnavailable() from exc
    except Exception as exc:
        logger.error("Supabase sign-in failed: %s", type(exc).__name__)
        raise SupabaseUnavailable() from exc
    raise SupabaseUnavailable()


def update_supabase_password(access_token: str, new_password: str) -> None:
    """Set a new password for the Supabase user who owns access_token."""
    req = urllib.request.Request(
        os.getenv("SUPABASE_URL", "").rstrip("/") + "/auth/v1/user",
        data=json.dumps({"password": new_password}).encode("utf-8"),
        method="PUT",
        headers={
            "Content-Type": "application/json",
            "apikey": os.getenv("SUPABASE_ANON_KEY", "").strip(),
            "Authorization": f"Bearer {access_token}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=10):
            return
    except urllib.error.HTTPError as exc:
        if exc.code in (400, 422):
            try:
                body = json.loads(exc.read().decode("utf-8"))
                message = body.get("msg") or body.get("message")
            except Exception:
                message = None
            raise serializers.ValidationError(
                {"new_password": [message or "Supabase rejected the new password."]}
            ) from exc
        logger.error("Supabase password update failed with HTTP %s", exc.code)
        raise SupabaseUnavailable() from exc
    except Exception as exc:
        logger.error("Supabase password update failed: %s", type(exc).__name__)
        raise SupabaseUnavailable() from exc


def resolve_authorized_user_by_identifier(identifier: str):
    """Resolve the single authorized user by username or email."""
    ident = (identifier or "").strip()
    if not ident:
        return None
    return User.objects.filter(Q(username__iexact=ident) | Q(email__iexact=ident)).first()
