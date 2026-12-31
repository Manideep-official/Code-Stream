"""
Secure 6-digit Email OTP service for MadhuTechSkills.

Supports three purposes:
- verify_email: Confirm learner email ownership after signup
- password_reset: Verify identity before issuing a single-use reset token
- login_otp: Passwordless email OTP sign-in

Security properties:
- CSPRNG 6-digit numeric codes (`secrets.randbelow`)
- Stored only as HMAC-SHA256 digests in Django cache (Redis in production)
- Constant-time comparison (`hmac.compare_digest`)
- 60-second resend cooldown & 5 sends/hour cap per (email, purpose)
- Max 5 failed verification attempts per OTP before automatic lockout
- Single-use: invalidated immediately upon successful verification
"""

import hashlib
import hmac
import logging
import secrets
from django.conf import settings
from django.core.cache import cache
from django.core.mail import send_mail

from core.email_outbox import record_email

logger = logging.getLogger(__name__)

OTP_PURPOSES = ('signup_verify', 'verify_email', 'password_reset', 'login_otp')

OTP_TTL_SECONDS = {
    'signup_verify': 600,   # 10 minutes
    'verify_email': 600,    # 10 minutes
    'password_reset': 600,  # 10 minutes
    'login_otp': 300,       # 5 minutes
}

OTP_COOLDOWN_SECONDS = 60
OTP_MAX_PER_HOUR = 5
OTP_MAX_ATTEMPTS = 5

_PURPOSE_LABELS = {
    'signup_verify': (
        'Your MadhuTechSkills signup verification code',
        'Verify your email to create your account',
        'Enter this one-time code on the registration page to verify your email and finish creating your MadhuTechSkills account.',
    ),
    'verify_email': (
        'Verify your MadhuTechSkills email',
        'Verify your email address',
        'Enter this verification code to confirm your MadhuTechSkills account email.',
    ),
    'password_reset': (
        'Your MadhuTechSkills password reset code',
        'Reset your password',
        'Use this one-time code to continue resetting your MadhuTechSkills password.',
    ),
    'login_otp': (
        'Your MadhuTechSkills sign-in code',
        'Sign in to MadhuTechSkills',
        'Enter this one-time code to sign in to your MadhuTechSkills account.',
    ),
}


def _normalize_email(email: str) -> str:
    return (email or '').strip().lower()


def _otp_key(email: str, purpose: str) -> str:
    return f"otp:code:{purpose}:{_normalize_email(email)}"


def _cooldown_key(email: str, purpose: str) -> str:
    return f"otp:cooldown:{purpose}:{_normalize_email(email)}"


def _hourly_key(email: str, purpose: str) -> str:
    return f"otp:hourly:{purpose}:{_normalize_email(email)}"


def generate_otp() -> str:
    """Generate a cryptographically secure 6-digit numeric OTP."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp(email: str, purpose: str, otp: str) -> str:
    """Compute keyed HMAC-SHA256 digest of an OTP scoped to email + purpose."""
    secret = (getattr(settings, 'SECRET_KEY', '') or 'madhutechskills-otp').encode('utf-8')
    message = f"{_normalize_email(email)}:{purpose}:{str(otp).strip()}".encode('utf-8')
    return hmac.new(secret, message, hashlib.sha256).hexdigest()


def check_send_rate_limit(email: str, purpose: str) -> tuple[bool, int, str]:
    """
    Check resend cooldown (60s) and hourly send limit (5/hr).
    Returns (allowed, retry_after_seconds, reason).
    """
    if cache.get(_cooldown_key(email, purpose)):
        return False, OTP_COOLDOWN_SECONDS, f'Please wait {OTP_COOLDOWN_SECONDS} seconds before requesting another code.'

    hourly_count = int(cache.get(_hourly_key(email, purpose)) or 0)
    if hourly_count >= OTP_MAX_PER_HOUR:
        return False, 3600, 'Too many code requests. Please try again later.'

    return True, 0, 'ok'


def issue_otp(email: str, purpose: str) -> tuple[str, int]:
    """Generate, hash, and store a new OTP in cache with rate-limit markers."""
    ttl = OTP_TTL_SECONDS.get(purpose, 600)
    otp = generate_otp()
    payload = {
        'hash': hash_otp(email, purpose, otp),
        'attempts': 0,
    }
    cache.set(_otp_key(email, purpose), payload, timeout=ttl)
    cache.set(_cooldown_key(email, purpose), True, timeout=OTP_COOLDOWN_SECONDS)

    hkey = _hourly_key(email, purpose)
    hourly_count = int(cache.get(hkey) or 0)
    cache.set(hkey, hourly_count + 1, timeout=3600)
    return otp, ttl


def clear_otp(email: str, purpose: str) -> None:
    """Remove stored OTP and cooldown marker (e.g., if SMTP delivery failed)."""
    cache.delete(_otp_key(email, purpose))
    cache.delete(_cooldown_key(email, purpose))


def verify_otp(email: str, purpose: str, candidate_otp: str) -> tuple[bool, str, int]:
    """
    Verify an OTP candidate against cache.
    Returns (is_valid, status_code, remaining_attempts).
    status_code in {'ok', 'expired', 'invalid', 'max_attempts'}.
    """
    key = _otp_key(email, purpose)
    stored = cache.get(key)
    if not stored or not isinstance(stored, dict):
        return False, 'expired', 0

    attempts = int(stored.get('attempts') or 0)
    if attempts >= OTP_MAX_ATTEMPTS:
        cache.delete(key)
        return False, 'max_attempts', 0

    expected_hash = stored.get('hash', '')
    candidate_hash = hash_otp(email, purpose, candidate_otp)
    if hmac.compare_digest(expected_hash, candidate_hash):
        cache.delete(key)
        cache.delete(_cooldown_key(email, purpose))
        return True, 'ok', OTP_MAX_ATTEMPTS

    attempts += 1
    if attempts >= OTP_MAX_ATTEMPTS:
        cache.delete(key)
        return False, 'max_attempts', 0

    remaining = OTP_MAX_ATTEMPTS - attempts
    stored['attempts'] = attempts
    cache.set(key, stored, timeout=OTP_TTL_SECONDS.get(purpose, 600))
    return False, 'invalid', remaining


def send_otp_email(email: str, purpose: str, otp: str, ttl_seconds: int) -> bool:
    """Record OTP in local dev outbox and deliver a simple plain-text email."""
    normalized = _normalize_email(email)
    subject, heading, intro = _PURPOSE_LABELS.get(purpose, _PURPOSE_LABELS['verify_email'])
    minutes = max(1, ttl_seconds // 60)

    plain_message = (
        f"{heading}\n\n"
        f"{intro}\n\n"
        f"{otp}\n\n"
        f"This code expires in {minutes} minutes and can only be used once.\n"
        f"If you did not request this email, you can safely ignore it.\n\n"
        f"— MadhuTechSkills"
    )

    record_email(
        subject=subject,
        message=plain_message,
        recipient=normalized,
        category=f'otp_{purpose}',
        metadata={'purpose': purpose, 'otp': otp, 'expires_in_seconds': ttl_seconds},
    )

    try:
        send_mail(
            subject=subject,
            message=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[normalized],
            fail_silently=False,
        )
        return True
    except Exception:
        logger.exception("Failed to send %s OTP email to %s", purpose, normalized)
        return False
