"""
URLs for Subscriptions app.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    SubscriptionPlanViewSet,
    SubscriptionViewSet,
    SubscriptionEventViewSet,
)
from .webhooks import stripe_webhook

# Register specific prefixes BEFORE the empty '' prefix so they are never shadowed!
router = DefaultRouter()
router.register(r'plans', SubscriptionPlanViewSet, basename='subscription-plan')
router.register(r'events', SubscriptionEventViewSet, basename='subscription-event')
router.register(r'', SubscriptionViewSet, basename='subscription')

urlpatterns = [
    # Stripe webhook (no auth required)
    path('webhook/', stripe_webhook, name='stripe-webhook'),

    # ViewSet routes
    path('', include(router.urls)),
]
