"""
Signals for Users app.
"""

from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import User
from .tasks import send_email_verification


@receiver(post_save, sender=User)
def user_created(sender, instance, created, **kwargs):
    """
    Post-creation hook for new users.

    Note: Email verification uses 6-digit OTPs issued directly in AuthViewSet.register()
    so we do not send a duplicate legacy link email here.
    """
    if created and not instance.is_email_verified:
        return