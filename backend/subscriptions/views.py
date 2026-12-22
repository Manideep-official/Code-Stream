"""
Views for Subscriptions app - Stripe integration and subscription management.
"""

import stripe
from rest_framework import status, viewsets, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django.conf import settings
from django.utils import timezone

from .models import SubscriptionPlan, Subscription, SubscriptionEvent
from .serializers import (
    SubscriptionPlanSerializer,
    SubscriptionSerializer,
    CreateCheckoutSessionSerializer,
    CustomerPortalSerializer,
    SubscriptionEventSerializer,
)


# Configure Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY


class SubscriptionPlanViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for subscription plans (public read-only).
    """
    queryset = SubscriptionPlan.objects.filter(is_active=True)
    serializer_class = SubscriptionPlanSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None


class SubscriptionViewSet(viewsets.GenericViewSet):
    """
    ViewSet for user subscription management.
    """
    serializer_class = SubscriptionSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_queryset(self):
        return Subscription.objects.filter(user=self.request.user).select_related('plan')
    
    def get_serializer_class(self):
        if self.action == 'create_checkout':
            return CreateCheckoutSessionSerializer
        if self.action == 'customer_portal':
            return CustomerPortalSerializer
        return SubscriptionSerializer
    
    @action(detail=False, methods=['get'])
    def current(self, request):
        """
        Get current user's active subscription.
        """
        subscription = self.get_queryset().filter(
            status__in=['active', 'trialing'],
            current_period_end__gt=timezone.now()
        ).first()
        
        if not subscription:
            return Response({
                'success': True,
                'data': None,
                'message': 'No active subscription',
            })
        
        serializer = self.get_serializer(subscription)
        return Response({
            'success': True,
            'data': serializer.data,
        })
    
    @action(detail=False, methods=['get'])
    def history(self, request):
        """
        Get user's subscription history.
        """
        subscriptions = self.get_queryset().order_by('-created_at')
        serializer = self.get_serializer(subscriptions, many=True)
        return Response({
            'success': True,
            'data': serializer.data,
        })
    
    @action(detail=False, methods=['post'])
    def create_checkout(self, request):
        """
        Create Stripe Checkout session for subscription, or local test checkout when Stripe keys aren't configured.
        """
        import uuid
        from datetime import timedelta
        from django.core.cache import cache

        serializer = CreateCheckoutSessionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        plan = SubscriptionPlan.objects.get(id=serializer.validated_data['plan_id'])
        user = request.user

        success_url = serializer.validated_data.get(
            'success_url',
            f"{settings.FRONTEND_URL}/subscription/success?session_id={{CHECKOUT_SESSION_ID}}"
        )
        cancel_url = serializer.validated_data.get(
            'cancel_url',
            f"{settings.FRONTEND_URL}/pricing"
        )

        # Development / SQLite testing fallback when live Stripe keys aren't configured
        stripe_configured = bool(
            settings.STRIPE_SECRET_KEY
            and 'your_' not in settings.STRIPE_SECRET_KEY
            and settings.STRIPE_SECRET_KEY != 'sk_test_placeholder'
        )
        if not stripe_configured:
            if not getattr(settings, 'DEBUG', False):
                return Response({
                    'success': False,
                    'error': {
                        'code': 'payment_unavailable',
                        'message': 'Payment processing is not configured in this environment.',
                    }
                }, status=status.HTTP_503_SERVICE_UNAVAILABLE)

            session_id = f"local_sess_{uuid.uuid4().hex[:12]}"
            customer_id = user.stripe_customer_id or f"cus_local_{user.id}"
            if not user.stripe_customer_id:
                user.stripe_customer_id = customer_id
                user.save(update_fields=['stripe_customer_id'])

            period_days = 365 if plan.interval == SubscriptionPlan.Interval.YEAR else 30
            # Deactivate older active records cleanly before creating new plan period
            Subscription.objects.filter(
                user=user,
                status__in=[Subscription.Status.ACTIVE, Subscription.Status.TRIALING],
            ).update(status=Subscription.Status.CANCELED, canceled_at=timezone.now())

            sub = Subscription.objects.create(
                user=user,
                plan=plan,
                stripe_subscription_id=f"sub_local_{user.id}_{uuid.uuid4().hex[:8]}",
                stripe_customer_id=customer_id,
                status=Subscription.Status.TRIALING if plan.trial_period_days > 0 else Subscription.Status.ACTIVE,
                current_period_start=timezone.now(),
                current_period_end=timezone.now() + timedelta(days=period_days),
                trial_start=timezone.now() if plan.trial_period_days > 0 else None,
                trial_end=(timezone.now() + timedelta(days=plan.trial_period_days)) if plan.trial_period_days > 0 else None,
            )
            SubscriptionEvent.objects.create(
                subscription=sub,
                event_type=SubscriptionEvent.EventType.CREATED,
                description='Local testing subscription activated',
                metadata={'mode': 'local_test_checkout', 'session_id': session_id},
            )
            cache.delete(f"user_sub_active_{user.id}")

            redirect_url = success_url.replace('{CHECKOUT_SESSION_ID}', session_id)
            return Response({
                'success': True,
                'data': {
                    'session_id': session_id,
                    'url': redirect_url,
                },
            })

        # Get or create Stripe customer and checkout session
        try:
            stripe_customer_id = user.stripe_customer_id
            if not stripe_customer_id:
                customer = stripe.Customer.create(
                    email=user.email,
                    name=user.get_full_name() or user.email,
                    metadata={'user_id': user.id},
                )
                stripe_customer_id = customer.id
                user.stripe_customer_id = stripe_customer_id
                user.save(update_fields=['stripe_customer_id'])

            checkout_session = stripe.checkout.Session.create(
                customer=stripe_customer_id,
                payment_method_types=['card'],
                line_items=[{
                    'price': plan.stripe_price_id,
                    'quantity': 1,
                }],
                mode='subscription',
                success_url=success_url,
                cancel_url=cancel_url,
                allow_promotion_codes=True,
                billing_address_collection='required',
                metadata={
                    'user_id': user.id,
                    'plan_id': plan.id,
                },
                subscription_data={
                    'trial_period_days': plan.trial_period_days,
                    'metadata': {
                        'user_id': user.id,
                        'plan_id': plan.id,
                    },
                } if plan.trial_period_days > 0 else {
                    'metadata': {
                        'user_id': user.id,
                        'plan_id': plan.id,
                    },
                },
            )

            return Response({
                'success': True,
                'data': {
                    'session_id': checkout_session.id,
                    'url': checkout_session.url,
                },
            })

        except stripe.error.StripeError as e:
            return Response({
                'success': False,
                'error': {
                    'code': 'stripe_error',
                    'message': str(e),
                }
            }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'])
    def customer_portal(self, request):
        """
        Create Stripe Customer Portal session (with local dev fallback).
        """
        serializer = CustomerPortalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user
        return_url = serializer.validated_data.get(
            'return_url',
            f"{settings.FRONTEND_URL}/settings/billing"
        )

        stripe_configured = bool(
            settings.STRIPE_SECRET_KEY
            and 'your_' not in settings.STRIPE_SECRET_KEY
            and settings.STRIPE_SECRET_KEY != 'sk_test_placeholder'
        )
        if not stripe_configured:
            return Response({
                'success': True,
                'message': 'Using local billing management mode',
                'data': {'url': return_url},
            })

        if not user.stripe_customer_id:
            return Response({
                'success': False,
                'error': {
                    'code': 'no_customer',
                    'message': 'No billing account found',
                }
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            portal_session = stripe.billing_portal.Session.create(
                customer=user.stripe_customer_id,
                return_url=return_url,
            )

            return Response({
                'success': True,
                'data': {'url': portal_session.url},
            })

        except stripe.error.StripeError as e:
            return Response({
                'success': False,
                'error': {
                    'code': 'stripe_error',
                    'message': str(e),
                }
            }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'])
    def cancel(self, request):
        """
        Cancel subscription at period end.
        """
        from django.core.cache import cache

        subscription = self.get_queryset().filter(
            status__in=['active', 'trialing']
        ).first()

        if not subscription:
            return Response({
                'success': False,
                'error': {
                    'code': 'no_subscription',
                    'message': 'No active subscription to cancel',
                }
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            if settings.STRIPE_SECRET_KEY and 'your_' not in settings.STRIPE_SECRET_KEY and not subscription.stripe_subscription_id.startswith(('sub_test_', 'sub_local_', 'sub_admin_')):
                stripe.Subscription.modify(
                    subscription.stripe_subscription_id,
                    cancel_at_period_end=True,
                )

            subscription.cancel_at_period_end = True
            subscription.save(update_fields=['cancel_at_period_end', 'updated_at'])
            SubscriptionEvent.objects.create(
                subscription=subscription,
                event_type=SubscriptionEvent.EventType.CANCELED,
                description='Subscription scheduled to cancel at end of period',
                metadata={'cancel_at_period_end': True, 'user_id': request.user.id},
            )
            cache.delete(f"user_sub_active_{request.user.id}")

            return Response({
                'success': True,
                'message': 'Subscription will be canceled at the end of the current period',
                'data': SubscriptionSerializer(subscription).data,
            })

        except stripe.error.StripeError as e:
            return Response({
                'success': False,
                'error': {
                    'code': 'stripe_error',
                    'message': str(e),
                }
            }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['post'])
    def reactivate(self, request):
        """
        Reactivate a canceled subscription (if still in period).
        """
        from django.core.cache import cache

        subscription = self.get_queryset().filter(
            status__in=['active', 'trialing'],
            cancel_at_period_end=True
        ).first()

        if not subscription:
            return Response({
                'success': False,
                'error': {
                    'code': 'no_subscription',
                    'message': 'No canceled subscription to reactivate',
                }
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            if settings.STRIPE_SECRET_KEY and 'your_' not in settings.STRIPE_SECRET_KEY and not subscription.stripe_subscription_id.startswith(('sub_test_', 'sub_local_', 'sub_admin_')):
                stripe.Subscription.modify(
                    subscription.stripe_subscription_id,
                    cancel_at_period_end=False,
                )

            subscription.cancel_at_period_end = False
            subscription.save(update_fields=['cancel_at_period_end', 'updated_at'])
            SubscriptionEvent.objects.create(
                subscription=subscription,
                event_type=SubscriptionEvent.EventType.UPDATED,
                description='Subscription reactivated before period end',
                metadata={'cancel_at_period_end': False, 'user_id': request.user.id},
            )
            cache.delete(f"user_sub_active_{request.user.id}")

            return Response({
                'success': True,
                'message': 'Subscription reactivated',
                'data': SubscriptionSerializer(subscription).data,
            })

        except stripe.error.StripeError as e:
            return Response({
                'success': False,
                'error': {
                    'code': 'stripe_error',
                    'message': str(e),
                }
            }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['get'])
    def my_events(self, request):
        """Get billing & audit events for the current user's subscriptions."""
        events = SubscriptionEvent.objects.filter(
            subscription__user=request.user
        ).select_related('subscription', 'subscription__plan').order_by('-created_at')[:50]
        return Response({
            'success': True,
            'data': SubscriptionEventSerializer(events, many=True).data,
        })

class SubscriptionEventViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for the current user's subscription events.
    """
    queryset = SubscriptionEvent.objects.none()
    serializer_class = SubscriptionEventSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ['event_type', 'subscription']
    ordering_fields = ['created_at']
    ordering = ['-created_at']

    def get_queryset(self):
        return SubscriptionEvent.objects.filter(
            subscription__user=self.request.user
        ).select_related('subscription', 'subscription__plan')