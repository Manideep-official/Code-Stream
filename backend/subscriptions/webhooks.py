"""
Stripe Webhook Handlers for CodeStream.

Processes Stripe events and synchronizes subscription state.
"""

from datetime import datetime, timezone as dt_timezone
import stripe
import logging
from django.conf import settings
from django.http import HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.utils import timezone
from django.db import transaction
from django.core.cache import cache

from .models import Subscription, SubscriptionPlan, SubscriptionEvent
from users.models import User

logger = logging.getLogger(__name__)

# Configure Stripe
stripe.api_key = settings.STRIPE_SECRET_KEY


@csrf_exempt
def stripe_webhook(request):
    """
    Main Stripe webhook endpoint.
    Verifies signature and routes events to handlers.
    """
    payload = request.body
    sig_header = request.META.get('HTTP_STRIPE_SIGNATURE')
    
    if not sig_header:
        logger.warning("Stripe webhook missing signature header")
        return HttpResponse(status=400)
    
    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
        )
    except ValueError as e:
        logger.error(f"Invalid payload: {e}")
        return HttpResponse(status=400)
    except stripe.error.SignatureVerificationError as e:
        logger.error(f"Invalid signature: {e}")
        return HttpResponse(status=400)
    
    # Log event receipt
    logger.info(f"Received Stripe event: {event['type']} (id: {event['id']})")
    
    # Check for duplicate processing (idempotency)
    if SubscriptionEvent.objects.filter(stripe_event_id=event['id']).exists():
        logger.info(f"Event {event['id']} already processed, skipping")
        return HttpResponse(status=200)
    
    # Route to appropriate handler
    event_type = event['type']
    data_object = event['data']['object']
    
    try:
        if event_type == 'customer.subscription.created':
            handle_subscription_created(event, data_object)
        elif event_type == 'customer.subscription.updated':
            handle_subscription_updated(event, data_object)
        elif event_type == 'customer.subscription.deleted':
            handle_subscription_deleted(event, data_object)
        elif event_type == 'customer.subscription.trial_will_end':
            handle_trial_will_end(event, data_object)
        elif event_type == 'invoice.payment_succeeded':
            handle_payment_succeeded(event, data_object)
        elif event_type == 'invoice.payment_failed':
            handle_payment_failed(event, data_object)
        elif event_type == 'invoice.upcoming':
            handle_invoice_upcoming(event, data_object)
        elif event_type == 'customer.created':
            handle_customer_created(event, data_object)
        elif event_type == 'customer.updated':
            handle_customer_updated(event, data_object)
        else:
            logger.info(f"Unhandled event type: {event_type}")
            
    except Exception as e:
        logger.error(f"Error processing event {event['id']}: {e}", exc_info=True)
        # Return 500 so Stripe will retry
        return HttpResponse(status=500)
    
    return HttpResponse(status=200)


def handle_subscription_created(event, sub_data):
    """Handle customer.subscription.created event."""
    logger.info(f"Subscription created: {sub_data['id']}")
    
    with transaction.atomic():
        subscription = sync_subscription_record(sub_data)
        create_subscription_event(subscription, SubscriptionEvent.EventType.CREATED, event)


def handle_subscription_updated(event, sub_data):
    """Handle customer.subscription.updated event."""
    logger.info(f"Subscription updated: {sub_data['id']}")
    
    with transaction.atomic():
        subscription = sync_subscription_record(sub_data)
        create_subscription_event(subscription, SubscriptionEvent.EventType.UPDATED, event)


def handle_subscription_deleted(event, sub_data):
    """Handle customer.subscription.deleted event."""
    logger.info(f"Subscription deleted: {sub_data['id']}")
    
    with transaction.atomic():
        try:
            subscription = Subscription.objects.get(
                stripe_subscription_id=sub_data['id']
            )
            subscription.status = Subscription.Status.CANCELED
            subscription.canceled_at = timezone.now()
            subscription.save(update_fields=['status', 'canceled_at', 'updated_at'])
            
            # Invalidate cache
            cache.delete(f"user_sub_active_{subscription.user.id}")
            
            create_subscription_event(subscription, SubscriptionEvent.EventType.CANCELED, event)
        except Subscription.DoesNotExist:
            logger.warning(f"Subscription not found for deletion: {sub_data['id']}")


def handle_trial_will_end(event, sub_data):
    """Handle customer.subscription.trial_will_end event."""
    logger.info(f"Trial ending soon: {sub_data['id']}")
    
    try:
        subscription = Subscription.objects.get(
            stripe_subscription_id=sub_data['id']
        )
        # Send notification email to user
        from subscriptions.tasks import send_trial_ending_notification
        send_trial_ending_notification.delay(subscription.user.id)
    except Subscription.DoesNotExist:
        pass


def handle_payment_succeeded(event, invoice_data):
    """Handle invoice.payment_succeeded event."""
    logger.info(f"Payment succeeded: {invoice_data['id']}")
    
    # If this is a subscription renewal, update subscription atomically
    if invoice_data.get('subscription'):
        sub_data = stripe.Subscription.retrieve(invoice_data['subscription'])
        with transaction.atomic():
            subscription = sync_subscription_record(sub_data)
            if subscription:
                create_subscription_event(subscription, SubscriptionEvent.EventType.RENEWED, event)


def handle_payment_failed(event, invoice_data):
    """Handle invoice.payment_failed event."""
    logger.info(f"Payment failed: {invoice_data['id']}")
    
    if invoice_data.get('subscription'):
        try:
            subscription = Subscription.objects.get(
                stripe_subscription_id=invoice_data['subscription']
            )
            subscription.status = Subscription.Status.PAST_DUE
            subscription.save(update_fields=['status', 'updated_at'])
            
            # Invalidate cache
            cache.delete(f"user_sub_active_{subscription.user.id}")
            
            create_subscription_event(subscription, SubscriptionEvent.EventType.PAYMENT_FAILED, event)
            
            # Send notification
            from subscriptions.tasks import send_payment_failed_notification
            send_payment_failed_notification.delay(subscription.user.id)
        except Subscription.DoesNotExist:
            pass


def handle_invoice_upcoming(event, invoice_data):
    """Handle invoice.upcoming event (for renewal reminders)."""
    logger.info(f"Upcoming invoice: {invoice_data['id']}")


def handle_customer_created(event, customer_data):
    """Handle customer.created event."""
    logger.info(f"Customer created: {customer_data['id']}")


def handle_customer_updated(event, customer_data):
    """Handle customer.updated event."""
    logger.info(f"Customer updated: {customer_data['id']}")


def sync_subscription_record(sub_data):
    """
    Create or update Subscription record from Stripe subscription data.
    """
    stripe_sub_id = sub_data['id']
    customer_id = sub_data['customer']
    status = sub_data['status']
    
    # Get period dates
    current_period_start = datetime.fromtimestamp(
        sub_data['current_period_start'], tz=dt_timezone.utc
    )
    current_period_end = datetime.fromtimestamp(
        sub_data['current_period_end'], tz=dt_timezone.utc
    )
    
    # Find user
    try:
        user = User.objects.get(stripe_customer_id=customer_id)
    except User.DoesNotExist:
        logger.error(f"User not found for Stripe customer: {customer_id}")
        raise
    
    # Find plan
    plan = None
    if sub_data.get('items', {}).get('data'):
        price_id = sub_data['items']['data'][0]['price']['id']
        try:
            plan = SubscriptionPlan.objects.get(stripe_price_id=price_id)
        except SubscriptionPlan.DoesNotExist:
            logger.error(f"Plan not found for Stripe price: {price_id}")
            return None
    if not plan:
        existing = Subscription.objects.filter(stripe_subscription_id=stripe_sub_id).first()
        if existing:
            plan = existing.plan
        else:
            logger.error(f"Cannot create subscription {stripe_sub_id}: missing matching SubscriptionPlan")
            return None
    
    # Create or update subscription
    subscription, created = Subscription.objects.update_or_create(
        stripe_subscription_id=stripe_sub_id,
        defaults={
            'user': user,
            'plan': plan,
            'stripe_customer_id': customer_id,
            'status': status,
            'current_period_start': current_period_start,
            'current_period_end': current_period_end,
            'cancel_at_period_end': sub_data.get('cancel_at_period_end', False),
            'canceled_at': datetime.fromtimestamp(sub_data['canceled_at'], tz=dt_timezone.utc) if sub_data.get('canceled_at') else None,
            'trial_start': datetime.fromtimestamp(sub_data['trial_start'], tz=dt_timezone.utc) if sub_data.get('trial_start') else None,
            'trial_end': datetime.fromtimestamp(sub_data['trial_end'], tz=dt_timezone.utc) if sub_data.get('trial_end') else None,
            'metadata': dict(sub_data.get('metadata', {})),
        }
    )
    
    # Invalidate user's subscription cache
    cache.delete(f"user_sub_active_{user.id}")
    
    if created:
        logger.info(f"Created new subscription for user {user.email}: {stripe_sub_id}")
    else:
        logger.info(f"Updated subscription for user {user.email}: {stripe_sub_id}")
    
    return subscription


def create_subscription_event(subscription, event_type, stripe_event):
    """
    Create audit log event for subscription change (idempotent on stripe_event_id).
    """
    if not subscription:
        return None
    event_obj, _ = SubscriptionEvent.objects.get_or_create(
        stripe_event_id=stripe_event['id'],
        defaults={
            'subscription': subscription,
            'event_type': event_type,
            'description': f"Stripe event: {stripe_event['type']}",
            'metadata': {
                'stripe_event_type': stripe_event['type'],
                'stripe_event_created': stripe_event['created'],
            },
        },
    )
    return event_obj