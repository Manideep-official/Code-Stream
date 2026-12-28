"""
Admin configuration for Subscriptions app.
"""

from django.contrib import admin
from django.utils.translation import gettext_lazy as _

from .models import SubscriptionPlan, Subscription, SubscriptionEvent


@admin.register(SubscriptionPlan)
class SubscriptionPlanAdmin(admin.ModelAdmin):
    """Admin interface for SubscriptionPlan model."""
    
    list_display = [
        'name', 'interval', 'price', 'currency',
        'is_active', 'is_popular', 'display_order',
        'trial_period_days', 'stripe_price_id',
    ]
    list_filter = ['interval', 'is_active', 'is_popular']
    search_fields = ['name', 'stripe_price_id']
    ordering = ['display_order', 'price']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    """Admin interface for Subscription model."""
    
    list_display = [
        'user', 'plan', 'status', 'current_period_end',
        'cancel_at_period_end', 'stripe_subscription_id',
    ]
    list_filter = ['status', 'plan', 'cancel_at_period_end']
    search_fields = ['user__email', 'stripe_subscription_id', 'stripe_customer_id']
    ordering = ['-created_at']
    readonly_fields = [
        'stripe_subscription_id', 'stripe_customer_id',
        'created_at', 'updated_at',
    ]
    raw_id_fields = ['user', 'plan']
    
    fieldsets = (
        (None, {'fields': ('user', 'plan')}),
        (_('Stripe'), {'fields': ('stripe_subscription_id', 'stripe_customer_id')}),
        (_('Status'), {'fields': ('status', 'current_period_start', 'current_period_end', 'cancel_at_period_end', 'canceled_at')}),
        (_('Trial'), {'fields': ('trial_start', 'trial_end')}),
        (_('Metadata'), {'fields': ('metadata',)}),
        (_('Timestamps'), {'fields': ('created_at', 'updated_at')}),
    )
    
    actions = ['cancel_subscriptions', 'reactivate_subscriptions']
    
    @admin.action(description=_('Cancel selected subscriptions at period end'))
    def cancel_subscriptions(self, request, queryset):
        import stripe
        from django.conf import settings
        from django.core.cache import cache

        stripe_key = getattr(settings, 'STRIPE_SECRET_KEY', '') or ''
        stripe_configured = bool(stripe_key and 'your_' not in stripe_key and stripe_key != 'sk_test_placeholder')
        if stripe_configured:
            stripe.api_key = stripe_key

        count = 0
        for sub in queryset.filter(status__in=['active', 'trialing']):
            try:
                if stripe_configured and not sub.stripe_subscription_id.startswith(('sub_test_', 'sub_local_', 'sub_admin_')):
                    stripe.Subscription.modify(
                        sub.stripe_subscription_id,
                        cancel_at_period_end=True,
                    )
                sub.cancel_at_period_end = True
                sub.save(update_fields=['cancel_at_period_end', 'updated_at'])
                cache.delete(f"user_sub_active_{sub.user.id}")
                count += 1
            except Exception as e:
                self.message_user(request, f"Failed to cancel {sub}: {e}", level='ERROR')
        
        self.message_user(request, f"Canceled {count} subscriptions at period end")
    
    @admin.action(description=_('Reactivate selected subscriptions'))
    def reactivate_subscriptions(self, request, queryset):
        import stripe
        from django.conf import settings
        from django.core.cache import cache

        stripe_key = getattr(settings, 'STRIPE_SECRET_KEY', '') or ''
        stripe_configured = bool(stripe_key and 'your_' not in stripe_key and stripe_key != 'sk_test_placeholder')
        if stripe_configured:
            stripe.api_key = stripe_key

        count = 0
        for sub in queryset.filter(status='active', cancel_at_period_end=True):
            try:
                if stripe_configured and not sub.stripe_subscription_id.startswith(('sub_test_', 'sub_local_', 'sub_admin_')):
                    stripe.Subscription.modify(
                        sub.stripe_subscription_id,
                        cancel_at_period_end=False,
                    )
                sub.cancel_at_period_end = False
                sub.save(update_fields=['cancel_at_period_end', 'updated_at'])
                cache.delete(f"user_sub_active_{sub.user.id}")
                count += 1
            except Exception as e:
                self.message_user(request, f"Failed to reactivate {sub}: {e}", level='ERROR')
        
        self.message_user(request, f"Reactivated {count} subscriptions")


@admin.register(SubscriptionEvent)
class SubscriptionEventAdmin(admin.ModelAdmin):
    """Admin interface for SubscriptionEvent model."""
    
    list_display = [
        'subscription', 'event_type', 'stripe_event_id', 'created_at',
    ]
    list_filter = ['event_type']
    search_fields = ['subscription__user__email', 'stripe_event_id']
    ordering = ['-created_at']
    readonly_fields = [
        'subscription', 'event_type', 'stripe_event_id',
        'description', 'metadata', 'created_at',
    ]
    date_hierarchy = 'created_at'