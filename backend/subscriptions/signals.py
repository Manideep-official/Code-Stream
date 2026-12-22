"""
Signals for Subscriptions app.
"""

from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import Subscription
from .tasks import send_subscription_canceled_notification


@receiver(post_save, sender=Subscription)
def subscription_status_changed(sender, instance, created, **kwargs):
    """
    Notify user when subscription is scheduled for cancellation or canceled.
    """
    update_fields = kwargs.get('update_fields')
    if created:
        return
    if update_fields and 'cancel_at_period_end' in update_fields and instance.cancel_at_period_end:
        send_subscription_canceled_notification.delay(instance.user.id)
    elif update_fields and 'status' in update_fields and instance.status == Subscription.Status.CANCELED:
        send_subscription_canceled_notification.delay(instance.user.id)
