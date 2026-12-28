"""
Signals for Subscriptions app.
"""

from django.db.models.signals import pre_save, post_save
from django.dispatch import receiver

from .models import Subscription
from .tasks import send_subscription_canceled_notification


@receiver(pre_save, sender=Subscription)
def capture_previous_subscription_state(sender, instance, **kwargs):
    """Track prior status/cancel_at_period_end so emails fire only on actual transitions."""
    if not instance.pk:
        instance._prev_cancel_at_period_end = False
        instance._prev_status = None
        return
    prev = Subscription.objects.filter(pk=instance.pk).values('status', 'cancel_at_period_end').first()
    instance._prev_cancel_at_period_end = prev['cancel_at_period_end'] if prev else False
    instance._prev_status = prev['status'] if prev else None


@receiver(post_save, sender=Subscription)
def subscription_status_changed(sender, instance, created, **kwargs):
    """Notify user once when a subscription transitions to canceled or cancel_at_period_end."""
    if created:
        return
    prev_cancel = getattr(instance, '_prev_cancel_at_period_end', False)
    prev_status = getattr(instance, '_prev_status', None)

    newly_scheduled_cancel = instance.cancel_at_period_end and not prev_cancel
    newly_canceled = (
        instance.status == Subscription.Status.CANCELED
        and prev_status != Subscription.Status.CANCELED
    )
    if newly_scheduled_cancel or newly_canceled:
        send_subscription_canceled_notification.delay(instance.user.id)
