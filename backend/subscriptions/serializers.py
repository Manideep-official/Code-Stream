"""
Serializers for Subscriptions app.
"""

from urllib.parse import urlparse
from django.conf import settings
from rest_framework import serializers
from django.utils.translation import gettext_lazy as _

from .models import SubscriptionPlan, Subscription, SubscriptionEvent


def _validate_frontend_url(value: str) -> str:
    """Restrict checkout/portal redirect URLs to the configured FRONTEND_URL origin."""
    parsed = urlparse(value)
    allowed = urlparse(settings.FRONTEND_URL)
    if (
        parsed.scheme not in ('http', 'https')
        or parsed.netloc.lower() != allowed.netloc.lower()
        or parsed.scheme != allowed.scheme
    ):
        raise serializers.ValidationError(_('Redirect URL must match the application origin.'))
    return value


class SubscriptionPlanSerializer(serializers.ModelSerializer):
    """Serializer for subscription plans."""
    
    interval_display = serializers.CharField(source='get_interval_display', read_only=True)
    savings_percentage = serializers.SerializerMethodField()
    
    class Meta:
        model = SubscriptionPlan
        fields = [
            'id', 'name', 'stripe_price_id', 'interval', 'interval_display',
            'price', 'currency', 'features', 'description',
            'is_active', 'is_popular', 'display_order',
            'trial_period_days', 'savings_percentage',
        ]
        read_only_fields = ['id', 'stripe_price_id', 'created_at', 'updated_at']
    
    def get_savings_percentage(self, obj):
        """Calculate savings vs monthly plan."""
        if obj.interval == 'year':
            monthly_plan = SubscriptionPlan.objects.filter(
                interval='month', is_active=True
            ).order_by('price').first()
            if monthly_plan:
                annual_cost = obj.price
                monthly_annual = monthly_plan.price * 12
                if monthly_annual > 0:
                    savings = ((monthly_annual - annual_cost) / monthly_annual) * 100
                    return round(savings)
        return 0


class SubscriptionSerializer(serializers.ModelSerializer):
    """Serializer for user subscriptions."""
    
    plan = SubscriptionPlanSerializer(read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    is_active = serializers.BooleanField(read_only=True)
    is_valid = serializers.BooleanField(read_only=True)
    days_remaining = serializers.IntegerField(read_only=True)
    is_on_trial = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = Subscription
        fields = [
            'id', 'plan', 'stripe_subscription_id', 'stripe_customer_id',
            'status', 'status_display', 'current_period_start', 'current_period_end',
            'cancel_at_period_end', 'canceled_at', 'trial_start', 'trial_end',
            'is_active', 'is_valid', 'days_remaining', 'is_on_trial',
            'metadata', 'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'stripe_subscription_id', 'stripe_customer_id',
            'status', 'current_period_start', 'current_period_end',
            'cancel_at_period_end', 'canceled_at', 'trial_start', 'trial_end',
            'metadata', 'created_at', 'updated_at',
        ]


class CreateCheckoutSessionSerializer(serializers.Serializer):
    """Serializer for creating Stripe checkout session."""
    
    plan_id = serializers.IntegerField(required=True)
    success_url = serializers.URLField(required=False)
    cancel_url = serializers.URLField(required=False)
    
    def validate_plan_id(self, value):
        try:
            plan = SubscriptionPlan.objects.get(id=value, is_active=True)
        except SubscriptionPlan.DoesNotExist:
            raise serializers.ValidationError(_('Invalid or inactive plan'))
        return value

    def validate_success_url(self, value):
        return _validate_frontend_url(value)

    def validate_cancel_url(self, value):
        return _validate_frontend_url(value)


class CheckoutSessionResponseSerializer(serializers.Serializer):
    """Response serializer for checkout session."""
    
    session_id = serializers.CharField()
    url = serializers.URLField()


class CustomerPortalSerializer(serializers.Serializer):
    """Serializer for Stripe customer portal session."""
    
    return_url = serializers.URLField(required=False)

    def validate_return_url(self, value):
        return _validate_frontend_url(value)


class SubscriptionEventSerializer(serializers.ModelSerializer):
    """Serializer for subscription events (admin)."""
    
    event_type_display = serializers.CharField(source='get_event_type_display', read_only=True)
    
    class Meta:
        model = SubscriptionEvent
        fields = [
            'id', 'subscription', 'event_type', 'event_type_display',
            'stripe_event_id', 'description', 'metadata', 'created_at',
        ]
        read_only_fields = fields