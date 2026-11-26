"""
Signals for Users app.
"""

from django.db.models.signals import post_save
from django.dispatch import receiver
from django.conf import settings
from django.core.mail import send_mail

from .models import User
from .tasks import send_email_verification


@receiver(post_save, sender=User)
def user_created(sender, instance, created, **kwargs):
    """
    Send welcome email and verification when user is created.
    """
    if created and not instance.is_email_verified:
        # Send verification email asynchronously
        send_email_verification.delay(instance.email)
        
        # In production, you might also:
        # - Create Stripe customer
        # - Send welcome email with onboarding info
        # - Set up default preferences