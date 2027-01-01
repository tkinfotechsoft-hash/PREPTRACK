import json
import os
import urllib.error
import urllib.request
from django.contrib.auth import get_user_model
from django.db.models import Q

User = get_user_model()


def is_supabase_auth_enabled() -> bool:
    url = os.getenv("SUPABASE_URL", "").strip()
    anon_key = os.getenv("SUPABASE_ANON_KEY", "").strip()
    enabled = os.getenv("SUPABASE_AUTH_ENABLED", "False").lower() in ("true", "1", "yes")
    return bool(enabled and url and anon_key)


def authenticate_with_supabase(email: str, password: str) -> dict | None:
    """
    Authenticate email + password against Supabase GoTrue Auth API.
    Returns parsed JSON payload on success, or None if invalid credentials.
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
    except urllib.error.HTTPError:
        return None
    except Exception:
        return None
    return None


def resolve_authorized_user_by_identifier(identifier: str):
    """Resolve the single authorized user by username or email."""
    ident = (identifier or "").strip()
    if not ident:
        return None
    return User.objects.filter(Q(username__iexact=ident) | Q(email__iexact=ident)).first()


def create_supabase_auth_user(email: str, password: str) -> bool:
    """Create a confirmed user in Supabase Auth when SUPABASE_URL + secret key are configured."""
    if not is_supabase_auth_enabled() or not email:
        return False
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_ANON_KEY", "").strip()
    endpoint = f"{supabase_url}/auth/v1/admin/users"
    body = json.dumps({"email": email, "password": password, "email_confirm": True}).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "apikey": key,
            "Authorization": f"Bearer {key}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status in (200, 201)
    except Exception:
        return False
