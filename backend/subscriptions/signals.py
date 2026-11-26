"""
Signals for Subscriptions app.
"""

from django.db.models.signals import post_save
from django.dispatch import receiver
from django.conf import settings

from .models import Subscription
from .tasks import send_subscription_canceled_notification


@receiver(post_save, sender=Subscription)
def subscription_status_changed(sender, instance, created, **kwargs):
    """
    Handle subscription status changes.
    """
    if not created and instance.status == 'canceled' and instance.cancel_at_period_end:
        # Subscription was canceled (not at period end)
        send_subscription_canceled_notification.delay(instance.user.id)