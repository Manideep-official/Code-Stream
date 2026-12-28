"""
Celery tasks for Subscriptions app.
"""

from celery import shared_task
from django.core.mail import send_mail
from django.conf import settings
from django.utils import timezone
from datetime import timedelta


from core.email_outbox import record_email


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_trial_ending_notification(self, user_id):
    """
    Send notification that trial is ending soon (3 days before).
    """
    from users.models import User
    
    try:
        user = User.objects.get(id=user_id)
        
        subject = 'CodeStream - Your Trial Ends Soon'
        message = f'''
Hi {user.get_full_name() or user.email},

Your free trial ends in 3 days. To continue accessing all courses,
please subscribe to a plan at {settings.FRONTEND_URL}/pricing

If you have any questions, reply to this email.

Best,
The CodeStream Team
            '''
        record_email(subject=subject, message=message, recipient=user.email, category='subscription')
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    except User.DoesNotExist:
        pass
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_payment_failed_notification(self, user_id):
    """
    Send notification that payment failed.
    """
    from users.models import User
    
    try:
        user = User.objects.get(id=user_id)
        
        subject = 'CodeStream - Payment Failed'
        message = f'''
Hi {user.get_full_name() or user.email},

We were unable to process your subscription payment. Please update your
payment method at {settings.FRONTEND_URL}/settings/billing

Your subscription will remain active for a 3-day grace period.
After that, access will be restricted until payment is successful.

If you have any questions, reply to this email.

Best,
The CodeStream Team
            '''
        record_email(subject=subject, message=message, recipient=user.email, category='subscription')
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    except User.DoesNotExist:
        pass
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_subscription_canceled_notification(self, user_id):
    """
    Send notification that subscription was canceled.
    """
    from users.models import User
    
    try:
        user = User.objects.get(id=user_id)
        
        subject = 'CodeStream - Subscription Canceled'
        message = f'''
Hi {user.get_full_name() or user.email},

Your subscription has been canceled. You'll continue to have access
until the end of your current billing period.

To resubscribe, visit {settings.FRONTEND_URL}/pricing

Best,
The CodeStream Team
            '''
        record_email(subject=subject, message=message, recipient=user.email, category='subscription')
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    except User.DoesNotExist:
        pass
    except Exception as exc:
        raise self.retry(exc=exc)


@shared_task
def verify_active_subscriptions():
    """
    Daily task to verify active subscriptions against Stripe.
    Handles cases where webhooks might have been missed.
    """
    import stripe
    from django.conf import settings
    from subscriptions.models import Subscription
    
    stripe.api_key = settings.STRIPE_SECRET_KEY
    stripe_configured = bool(
        settings.STRIPE_SECRET_KEY
        and 'your_' not in settings.STRIPE_SECRET_KEY
        and settings.STRIPE_SECRET_KEY != 'sk_test_placeholder'
    )
    if not stripe_configured:
        return "Skipped Stripe sync (local mode active)"

    # Get all remote Stripe subscriptions that should be active
    subscriptions = Subscription.objects.filter(
        status__in=['active', 'trialing', 'past_due']
    ).exclude(
        stripe_subscription_id__startswith='sub_local_'
    ).exclude(
        stripe_subscription_id__startswith='sub_admin_'
    ).exclude(
        stripe_subscription_id__startswith='sub_test_'
    ).select_related('user', 'plan')
    
    synced = 0
    for sub in subscriptions:
        try:
            stripe_sub = stripe.Subscription.retrieve(sub.stripe_subscription_id)
            
            # Check if status, cancellation flag, or billing period changed
            stripe_period_end_ts = getattr(stripe_sub, 'current_period_end', None)
            local_period_end_ts = int(sub.current_period_end.timestamp()) if sub.current_period_end else None
            if (
                stripe_sub.status != sub.status
                or bool(stripe_sub.cancel_at_period_end) != bool(sub.cancel_at_period_end)
                or (stripe_period_end_ts and stripe_period_end_ts != local_period_end_ts)
            ):
                sub.sync_from_stripe(stripe_sub)
                synced += 1
                
        except stripe.error.InvalidRequestError:
            # Subscription might have been deleted in Stripe
            from django.core.cache import cache
            sub.status = Subscription.Status.CANCELED
            sub.save(update_fields=['status', 'updated_at'])
            cache.delete(f"user_sub_active_{sub.user.id}")
        except Exception as e:
            # Log error but continue
            print(f"Error verifying subscription {sub.id}: {e}")
    
    return f"Synced {synced} subscriptions"


@shared_task
def rollup_daily_metrics():
    """
    Daily metrics rollup for admin dashboard.
    """
    from django.db.models import Sum
    from subscriptions.models import Subscription
    from users.models import User
    
    now = timezone.now()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    
    active_subs = Subscription.objects.filter(
        status__in=['active', 'trialing'],
        current_period_end__gt=now,
    ).select_related('plan')
    mrr = sum(
        (float(s.plan.price) / 12.0 if s.plan.interval == 'year' else float(s.plan.price))
        for s in active_subs
    )

    metrics = {
        'date': today_start.date().isoformat(),
        'total_subscribers': active_subs.count(),
        'new_subscriptions_today': Subscription.objects.filter(
            created_at__gte=today_start
        ).count(),
        'canceled_today': Subscription.objects.filter(
            status='canceled',
            canceled_at__gte=today_start
        ).count(),
        'mrr_usd': round(mrr, 2),
        'arr_usd': round(mrr * 12.0, 2),
    }
    
    # Store metrics (in production, save to a metrics model)
    print(f"Daily metrics: {metrics}")
    
    return metrics


@shared_task
def send_renewal_reminders():
    """
    Send renewal reminders for annual subscriptions (7 days before).
    """
    from subscriptions.models import Subscription
    from datetime import timedelta
    
    reminder_date = timezone.now() + timedelta(days=7)
    
    subscriptions = Subscription.objects.filter(
        status='active',
        plan__interval='year',
        current_period_end__date=reminder_date.date(),
        cancel_at_period_end=False
    ).select_related('user', 'plan')
    
    for sub in subscriptions:
        symbol = '₹' if (sub.plan.currency or '').upper() == 'INR' else '$'
        subject = 'CodeStream - Your Annual Subscription Renews Soon'
        message = f'''
Hi {sub.user.get_full_name() or sub.user.email},

Your annual subscription ({symbol}{sub.plan.price}/year) renews in 7 days on
{sub.current_period_end.strftime('%B %d, %Y')}.

To manage your subscription, visit {settings.FRONTEND_URL}/settings/billing

Best,
The CodeStream Team
            '''
        record_email(subject=subject, message=message, recipient=sub.user.email, category='subscription')
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[sub.user.email],
            fail_silently=True,
        )
    
    return f"Sent {subscriptions.count()} renewal reminders"