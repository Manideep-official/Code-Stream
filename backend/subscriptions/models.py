"""
Subscription models for CodeStream.

Handles subscription plans, user subscriptions, and Stripe synchronization.
"""

from datetime import datetime, timezone as dt_timezone
from django.db import models
from django.conf import settings
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class SubscriptionPlan(models.Model):
    """
    Subscription plan definition (synchronized with Stripe).
    """
    
    class Interval(models.TextChoices):
        MONTH = 'month', _('Monthly')
        YEAR = 'year', _('Annual')
    
    name = models.CharField(_('name'), max_length=100)
    stripe_price_id = models.CharField(
        _('Stripe Price ID'),
        max_length=100,
        unique=True,
        help_text=_('Stripe Price ID for this plan')
    )
    interval = models.CharField(
        _('billing interval'),
        max_length=10,
        choices=Interval.choices,
        default=Interval.MONTH,
    )
    price = models.DecimalField(
        _('price'),
        max_digits=10,
        decimal_places=2,
        help_text=_('Price in INR')
    )
    currency = models.CharField(_('currency'), max_length=3, default='INR')
    
    # Features
    features = models.JSONField(
        _('features'),
        default=list,
        blank=True,
        help_text=_('List of feature identifiers included in this plan')
    )
    
    # Display
    description = models.TextField(_('description'), blank=True)
    is_active = models.BooleanField(_('active'), default=True)
    is_popular = models.BooleanField(_('popular'), default=False)
    display_order = models.PositiveIntegerField(_('display order'), default=0)
    
    # Trial
    trial_period_days = models.PositiveIntegerField(_('trial period (days)'), default=0)
    
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)
    
    class Meta:
        db_table = 'subscription_plans'
        verbose_name = _('subscription plan')
        verbose_name_plural = _('subscription plans')
        ordering = ['display_order', 'price']
        indexes = [
            models.Index(fields=['is_active', 'interval']),
        ]
    
    def __str__(self):
        symbol = '₹' if (self.currency or '').upper() == 'INR' else '$'
        return f"{self.name} ({self.get_interval_display()}) - {symbol}{self.price}"


class Subscription(models.Model):
    """
    User subscription linked to Stripe subscription.
    """
    
    class Status(models.TextChoices):
        TRIALING = 'trialing', _('Trialing')
        ACTIVE = 'active', _('Active')
        PAST_DUE = 'past_due', _('Past Due')
        CANCELED = 'canceled', _('Canceled')
        UNPAID = 'unpaid', _('Unpaid')
        INCOMPLETE = 'incomplete', _('Incomplete')
        INCOMPLETE_EXPIRED = 'incomplete_expired', _('Incomplete Expired')
        PAUSED = 'paused', _('Paused')
    
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='subscriptions',
        verbose_name=_('user')
    )
    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.PROTECT,
        related_name='subscriptions',
        verbose_name=_('plan')
    )
    
    # Stripe identifiers
    stripe_subscription_id = models.CharField(
        _('Stripe subscription ID'),
        max_length=100,
        unique=True,
        db_index=True,
    )
    stripe_customer_id = models.CharField(
        _('Stripe customer ID'),
        max_length=100,
        db_index=True,
    )
    
    # Status
    status = models.CharField(
        _('status'),
        max_length=20,
        choices=Status.choices,
        default=Status.INCOMPLETE,
        db_index=True,
    )
    
    # Period
    current_period_start = models.DateTimeField(_('current period start'))
    current_period_end = models.DateTimeField(_('current period end'), db_index=True)
    
    # Cancellation
    cancel_at_period_end = models.BooleanField(_('cancel at period end'), default=False)
    canceled_at = models.DateTimeField(_('canceled at'), null=True, blank=True)
    
    # Trial
    trial_start = models.DateTimeField(_('trial start'), null=True, blank=True)
    trial_end = models.DateTimeField(_('trial end'), null=True, blank=True)
    
    # Metadata
    metadata = models.JSONField(_('metadata'), default=dict, blank=True)
    
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)
    
    class Meta:
        db_table = 'subscriptions'
        verbose_name = _('subscription')
        verbose_name_plural = _('subscriptions')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['stripe_subscription_id']),
            models.Index(fields=['stripe_customer_id']),
            models.Index(fields=['current_period_end', 'status']),
        ]
    
    def __str__(self):
        return f"{self.user.email} - {self.plan.name} ({self.status})"
    
    @property
    def is_active(self):
        """Check if subscription is currently active."""
        return self.status in [self.Status.ACTIVE, self.Status.TRIALING]
    
    @property
    def is_valid(self):
        """Check if subscription is valid (active and not expired)."""
        if not self.is_active:
            return False
        return self.current_period_end > timezone.now()
    
    @property
    def days_remaining(self):
        """Get days remaining in current period."""
        if self.current_period_end <= timezone.now():
            return 0
        delta = self.current_period_end - timezone.now()
        return delta.days
    
    @property
    def is_on_trial(self):
        """Check if subscription is in trial period."""
        return self.status == self.Status.TRIALING and self.trial_end and self.trial_end > timezone.now()
    
    def sync_from_stripe(self, stripe_subscription):
        """
        Update subscription from Stripe subscription object.
        """
        self.status = stripe_subscription.status
        self.current_period_start = datetime.fromtimestamp(
            stripe_subscription.current_period_start, tz=dt_timezone.utc
        )
        self.current_period_end = datetime.fromtimestamp(
            stripe_subscription.current_period_end, tz=dt_timezone.utc
        )
        self.cancel_at_period_end = stripe_subscription.cancel_at_period_end
        
        if stripe_subscription.canceled_at:
            self.canceled_at = datetime.fromtimestamp(
                stripe_subscription.canceled_at, tz=dt_timezone.utc
            )
        
        if stripe_subscription.trial_start:
            self.trial_start = datetime.fromtimestamp(
                stripe_subscription.trial_start, tz=dt_timezone.utc
            )
        if stripe_subscription.trial_end:
            self.trial_end = datetime.fromtimestamp(
                stripe_subscription.trial_end, tz=dt_timezone.utc
            )
        
        self.metadata = dict(stripe_subscription.metadata) if stripe_subscription.metadata else {}
        self.save(update_fields=[
            'status', 'current_period_start', 'current_period_end',
            'cancel_at_period_end', 'canceled_at', 'trial_start', 'trial_end',
            'metadata', 'updated_at'
        ])
        
        # Invalidate user's subscription cache
        from django.core.cache import cache
        cache.delete(f"user_sub_active_{self.user.id}")


class SubscriptionEvent(models.Model):
    """
    Audit log for subscription events (webhooks, manual changes).
    """
    
    class EventType(models.TextChoices):
        CREATED = 'created', _('Created')
        UPDATED = 'updated', _('Updated')
        CANCELED = 'canceled', _('Canceled')
        RENEWED = 'renewed', _('Renewed')
        PAYMENT_FAILED = 'payment_failed', _('Payment Failed')
        PAYMENT_SUCCEEDED = 'payment_succeeded', _('Payment Succeeded')
        TRIAL_STARTED = 'trial_started', _('Trial Started')
        TRIAL_ENDED = 'trial_ended', _('Trial Ended')
    
    subscription = models.ForeignKey(
        Subscription,
        on_delete=models.CASCADE,
        related_name='events',
        verbose_name=_('subscription')
    )
    event_type = models.CharField(
        _('event type'),
        max_length=30,
        choices=EventType.choices,
    )
    stripe_event_id = models.CharField(
        _('Stripe event ID'),
        max_length=100,
        blank=True,
    )
    description = models.TextField(_('description'), blank=True)
    metadata = models.JSONField(_('metadata'), default=dict, blank=True)
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    
    class Meta:
        db_table = 'subscription_events'
        verbose_name = _('subscription event')
        verbose_name_plural = _('subscription events')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['subscription', 'created_at']),
            models.Index(fields=['stripe_event_id']),
        ]
    
    def __str__(self):
        return f"{self.subscription} - {self.event_type} at {self.created_at}"