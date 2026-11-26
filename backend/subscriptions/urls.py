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

# Router for ViewSets
router = DefaultRouter()
router.register(r'plans', SubscriptionPlanViewSet, basename='subscription-plan')
router.register(r'', SubscriptionViewSet, basename='subscription')
router.register(r'events', SubscriptionEventViewSet, basename='subscription-event')

urlpatterns = [
    # Stripe webhook (no auth required)
    path('webhook/', stripe_webhook, name='stripe-webhook'),
    
    # ViewSet routes
    path('', include(router.urls)),
]