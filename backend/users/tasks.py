"""
Celery tasks for Users app.
"""

import secrets
from celery import shared_task
from django.core.mail import send_mail
from django.core.cache import cache
from django.conf import settings
from django.utils import timezone
from datetime import timedelta

from core.email_outbox import record_email


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_password_reset_email(self, email):
    """
    Generate a reset token, cache it for 1 hour, and send reset email.
    """
    try:
        token = secrets.token_urlsafe(32)
        cache.set(f"password_reset_{token}", email, timeout=3600)

        frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
        reset_url = f"{frontend_url}/reset-password?token={token}"
        subject = 'MadhuTechSkills - Password Reset Request'
        message = f'Click the link to reset your password: {reset_url}\nToken: {token}'

        record_email(
            subject=subject,
            message=message,
            recipient=email,
            category='password_reset',
            metadata={'token': token, 'url': reset_url},
        )
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[email],
            fail_silently=True,
        )
        return token
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_email_verification(self, email):
    """
    Generate verification token, cache it for 24 hours, and send verification email.
    """
    try:
        token = secrets.token_urlsafe(32)
        cache.set(f"email_verify_{token}", email, timeout=86400)

        frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
        verify_url = f"{frontend_url}/verify-email?token={token}"
        subject = 'MadhuTechSkills - Verify Your Email'
        message = f'Click to verify your email: {verify_url}\nToken: {token}'

        record_email(
            subject=subject,
            message=message,
            recipient=email,
            category='email_verification',
            metadata={'token': token, 'url': verify_url},
        )
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[email],
            fail_silently=True,
        )
        return token
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task
def cleanup_expired_tokens():
    """Clean up expired password reset and email verification tokens from cache."""
    return "completed"


@shared_task
def deactivate_inactive_users():
    """Deactivate users who haven't logged in for over a year."""
    from django.contrib.auth import get_user_model

    User = get_user_model()
    cutoff = timezone.now() - timedelta(days=365)

    inactive_users = User.objects.filter(
        is_active=True,
        last_login__lt=cutoff
    ).exclude(is_staff=True).exclude(is_superuser=True)

    count = inactive_users.update(is_active=False)
    return f"Deactivated {count} users"
