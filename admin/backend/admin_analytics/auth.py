"""
Private owner-only 2FA OTP authentication for the admin analytics endpoint.

Security properties:
- Strictly locked to a single Gmail address (`settings.PRIVATE_ANALYTICS_ADMIN_EMAIL`,
  default `kallamadhu10@gmail.com`).
- Reuses CSPRNG 6-digit OTPs stored only as HMAC-SHA256 digests in cache,
  constant-time verification, 60s cooldown, 5/hr send limit, 5-attempt lockout,
  and single-use deletion on success.
- Issues opaque high-entropy session tokens stored in Django cache (Redis in prod),
  completely isolated from regular learner/admin JWTs.
"""

import hmac
import hashlib
import logging
import secrets
from datetime import datetime, timezone as dt_timezone

from django.conf import settings
from django.core.cache import cache
from django.core.mail import send_mail

from core.email_outbox import record_email

logger = logging.getLogger(__name__)

ANALYTICS_OTP_TTL_SECONDS = 300       # 5 minutes
ANALYTICS_COOLDOWN_SECONDS = 60
ANALYTICS_MAX_PER_HOUR = 5
ANALYTICS_MAX_ATTEMPTS = 5
ANALYTICS_COOKIE_NAME = 'mts_analytics_session'
ANALYTICS_HEADER_NAME = 'HTTP_X_ANALYTICS_TOKEN'

_OTP_PURPOSE = 'private_admin_analytics_2fa'


def get_authorized_admin_email() -> str:
    return (getattr(settings, 'PRIVATE_ANALYTICS_ADMIN_EMAIL', 'kallamadhu10@gmail.com') or '').strip().lower()


def get_session_ttl_seconds() -> int:
    return int(getattr(settings, 'PRIVATE_ANALYTICS_SESSION_TTL_SECONDS', 1800) or 1800)


def normalize_email(email: str) -> str:
    return (email or '').strip().lower()


def is_authorized_admin_email(email: str) -> bool:
    authorized = get_authorized_admin_email()
    candidate = normalize_email(email)
    if not authorized or not candidate:
        return False
    return hmac.compare_digest(candidate, authorized)


def _otp_key(email: str) -> str:
    return f"priv_analytics:otp:{normalize_email(email)}"


def _cooldown_key(email: str) -> str:
    return f"priv_analytics:cooldown:{normalize_email(email)}"


def _hourly_key(email: str) -> str:
    return f"priv_analytics:hourly:{normalize_email(email)}"


def _session_key(token: str) -> str:
    token_digest = hashlib.sha256(token.encode('utf-8')).hexdigest()
    return f"priv_analytics:session:{token_digest}"


def _hash_otp(email: str, otp: str) -> str:
    secret = (getattr(settings, 'SECRET_KEY', '') or 'mts-private-analytics').encode('utf-8')
    message = f"{_OTP_PURPOSE}:{normalize_email(email)}:{str(otp).strip()}".encode('utf-8')
    return hmac.new(secret, message, hashlib.sha256).hexdigest()


def check_rate_limit(email: str) -> tuple[bool, int, str]:
    if cache.get(_cooldown_key(email)):
        return False, ANALYTICS_COOLDOWN_SECONDS, f'Please wait {ANALYTICS_COOLDOWN_SECONDS} seconds before requesting another code.'

    hourly_count = int(cache.get(_hourly_key(email)) or 0)
    if hourly_count >= ANALYTICS_MAX_PER_HOUR:
        return False, 3600, 'Too many 2FA requests. Please try again later.'

    return True, 0, 'ok'


def issue_admin_otp(email: str) -> tuple[str, int]:
    otp = f"{secrets.randbelow(1_000_000):06d}"
    cache.set(
        _otp_key(email),
        {'hash': _hash_otp(email, otp), 'attempts': 0},
        timeout=ANALYTICS_OTP_TTL_SECONDS,
    )
    cache.set(_cooldown_key(email), True, timeout=ANALYTICS_COOLDOWN_SECONDS)

    hkey = _hourly_key(email)
    hourly_count = int(cache.get(hkey) or 0)
    cache.set(hkey, hourly_count + 1, timeout=3600)
    return otp, ANALYTICS_OTP_TTL_SECONDS


def clear_admin_otp(email: str) -> None:
    cache.delete(_otp_key(email))
    cache.delete(_cooldown_key(email))


def verify_admin_otp(email: str, candidate_otp: str) -> tuple[bool, str, int]:
    key = _otp_key(email)
    stored = cache.get(key)
    if not stored or not isinstance(stored, dict):
        return False, 'expired', 0

    attempts = int(stored.get('attempts') or 0)
    if attempts >= ANALYTICS_MAX_ATTEMPTS:
        cache.delete(key)
        return False, 'max_attempts', 0

    expected_hash = stored.get('hash', '')
    candidate_hash = _hash_otp(email, candidate_otp)
    if hmac.compare_digest(expected_hash, candidate_hash):
        cache.delete(key)
        cache.delete(_cooldown_key(email))
        return True, 'ok', ANALYTICS_MAX_ATTEMPTS

    attempts += 1
    if attempts >= ANALYTICS_MAX_ATTEMPTS:
        cache.delete(key)
        return False, 'max_attempts', 0

    remaining = ANALYTICS_MAX_ATTEMPTS - attempts
    stored['attempts'] = attempts
    cache.set(key, stored, timeout=ANALYTICS_OTP_TTL_SECONDS)
    return False, 'invalid', remaining


def send_admin_otp_email(email: str, otp: str, ttl_seconds: int) -> bool:
    normalized = normalize_email(email)
    minutes = max(1, ttl_seconds // 60)
    subject = 'MadhuTechSkills Private Analytics 2FA Code'
    message = (
        f"MadhuTechSkills Private Admin Analytics — 2FA Verification\n\n"
        f"Your one-time access code:\n\n"
        f"{otp}\n\n"
        f"This code expires in {minutes} minutes and can only be used once.\n"
        f"If you did not request access, ignore this email and review your security settings.\n\n"
        f"— MadhuTechSkills"
    )

    record_email(
        subject=subject,
        message=message,
        recipient=normalized,
        category=_OTP_PURPOSE,
        metadata={'purpose': _OTP_PURPOSE, 'otp': otp, 'expires_in_seconds': ttl_seconds},
    )

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[normalized],
            fail_silently=False,
        )
        return True
    except Exception:
        logger.exception("Failed to send private analytics 2FA OTP to %s", normalized)
        return False


def create_analytics_session(email: str, ip_address: str = '') -> tuple[str, int]:
    """Create an opaque private analytics session stored hashed in cache."""
    token = secrets.token_urlsafe(48)
    ttl = get_session_ttl_seconds()
    now_iso = datetime.now(dt_timezone.utc).isoformat()
    cache.set(
        _session_key(token),
        {
            'email': normalize_email(email),
            'ip': ip_address or '',
            'created_at': now_iso,
        },
        timeout=ttl,
    )
    return token, ttl


def get_analytics_session(token: str) -> dict | None:
    if not token or len(token) < 20:
        return None
    session = cache.get(_session_key(token))
    if not session or not isinstance(session, dict):
        return None
    if not is_authorized_admin_email(session.get('email', '')):
        cache.delete(_session_key(token))
        return None
    return session


def revoke_analytics_session(token: str) -> None:
    if token:
        cache.delete(_session_key(token))


def extract_session_token(request) -> str:
    header_token = (request.META.get(ANALYTICS_HEADER_NAME) or '').strip()
    if header_token:
        return header_token
    cookie_token = (request.COOKIES.get(ANALYTICS_COOKIE_NAME) or '').strip()
    return cookie_token
