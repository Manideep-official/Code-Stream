"""
ORM analytics aggregation service for the private admin analytics endpoint.
"""

from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Avg, Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from courses.models import (
    Certificate,
    Course,
    CourseEnrollment,
    Lesson,
    Module,
    QuizAttempt,
    UserProgress,
)
from subscriptions.models import Subscription, SubscriptionPlan
from users.models import AccountDeletionRequest

User = get_user_model()


def _active_subscription_q(now):
    return Q(
        subscriptions__status__in=[Subscription.Status.ACTIVE, Subscription.Status.TRIALING],
        subscriptions__current_period_end__gt=now,
    )


def get_private_analytics_overview() -> dict:
    """Compute platform-wide student, membership, revenue, course, and engagement analytics."""
    now = timezone.now()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    last_7d = now - timedelta(days=7)
    last_14d_start = (now - timedelta(days=13)).replace(hour=0, minute=0, second=0, microsecond=0)
    last_30d = now - timedelta(days=30)

    # --- Users & Students (exclude approved/deleted accounts) ---
    users_qs = User.objects.filter(deleted_at__isnull=True)
    students_qs = users_qs.filter(role=User.Role.STUDENT)
    deleted_accounts_count = User.objects.filter(deleted_at__isnull=False).count()
    pending_deletion_requests_count = AccountDeletionRequest.objects.filter(
        status=AccountDeletionRequest.Status.PENDING
    ).count()

    active_member_ids = set(
        Subscription.objects.filter(
            status__in=[Subscription.Status.ACTIVE, Subscription.Status.TRIALING],
            current_period_end__gt=now,
        ).values_list('user_id', flat=True).distinct()
    )
    active_student_member_ids = set(
        students_qs.filter(id__in=active_member_ids).values_list('id', flat=True)
    )

    total_users = users_qs.count()
    total_students = students_qs.count()
    total_instructors = users_qs.filter(role=User.Role.INSTRUCTOR).count()
    total_admins = users_qs.filter(Q(role=User.Role.ADMIN) | Q(is_superuser=True)).count()

    active_accounts = users_qs.filter(is_active=True).count()
    inactive_accounts = users_qs.filter(is_active=False).count()
    verified_emails = users_qs.filter(is_email_verified=True).count()
    unverified_emails = users_qs.filter(is_email_verified=False).count()

    active_members = len(active_member_ids)
    inactive_students = students_qs.exclude(id__in=active_student_member_ids).count()

    progress_active_7d = set(
        UserProgress.objects.filter(last_accessed_at__gte=last_7d).values_list('user_id', flat=True).distinct()
    )
    login_active_7d = set(
        users_qs.filter(last_login__gte=last_7d).values_list('id', flat=True)
    )
    recently_active_7d = len(progress_active_7d | login_active_7d)

    progress_active_30d = set(
        UserProgress.objects.filter(last_accessed_at__gte=last_30d).values_list('user_id', flat=True).distinct()
    )
    login_active_30d = set(
        users_qs.filter(last_login__gte=last_30d).values_list('id', flat=True)
    )
    recently_active_30d = len(progress_active_30d | login_active_30d)

    # Daily signup series (14 days)
    raw_daily = (
        users_qs.filter(created_at__gte=last_14d_start)
        .annotate(day=TruncDate('created_at'))
        .values('day')
        .annotate(count=Count('id'))
        .order_by('day')
    )
    daily_map = {str(row['day']): row['count'] for row in raw_daily}
    daily_signups_14d = []
    for offset in range(14):
        day_date = (last_14d_start + timedelta(days=offset)).date()
        day_key = day_date.isoformat()
        daily_signups_14d.append({'date': day_key, 'count': daily_map.get(day_key, 0)})

    # --- Subscriptions & Revenue ---
    valid_active_subs = Subscription.objects.select_related('plan').filter(
        status__in=[Subscription.Status.ACTIVE, Subscription.Status.TRIALING],
        current_period_end__gt=now,
    )
    trialing_members = Subscription.objects.filter(
        status=Subscription.Status.TRIALING,
        current_period_end__gt=now,
    ).values('user_id').distinct().count()
    canceled_members = Subscription.objects.filter(
        Q(status=Subscription.Status.CANCELED) | Q(cancel_at_period_end=True)
    ).values('user_id').distinct().count()
    past_due_members = Subscription.objects.filter(
        status=Subscription.Status.PAST_DUE
    ).values('user_id').distinct().count()

    mrr_inr = Decimal('0.00')
    plan_counts = {}
    for sub in valid_active_subs:
        price = Decimal(sub.plan.price or 0)
        if sub.plan.interval == SubscriptionPlan.Interval.YEAR:
            mrr_inr += price / Decimal('12')
        else:
            mrr_inr += price
        plan_counts[sub.plan_id] = plan_counts.get(sub.plan_id, 0) + 1

    subscriptions_by_plan = [
        {
            'plan_id': plan.id,
            'name': plan.name,
            'interval': plan.interval,
            'price': float(plan.price),
            'currency': plan.currency,
            'active_count': plan_counts.get(plan.id, 0),
        }
        for plan in SubscriptionPlan.objects.all().order_by('display_order', 'price')
    ]

    estimated_mrr_inr = round(float(mrr_inr), 2)
    estimated_arr_inr = round(float(mrr_inr * Decimal('12')), 2)

    # --- Courses & Engagement ---
    total_courses = Course.objects.count()
    published_courses = Course.objects.filter(is_published=True).count()
    draft_courses = total_courses - published_courses
    total_modules = Module.objects.count()
    total_lessons = Lesson.objects.count()
    published_lessons = Lesson.objects.filter(is_published=True).count()

    total_enrollments = CourseEnrollment.objects.count()
    completed_enrollments = CourseEnrollment.objects.filter(completed_at__isnull=False).count()
    total_watch_seconds = UserProgress.objects.aggregate(total=Sum('watch_time_seconds'))['total'] or 0
    total_watch_hours = round(total_watch_seconds / 3600, 2)
    total_certificates_issued = Certificate.objects.filter(is_revoked=False).count()

    quiz_stats = QuizAttempt.objects.aggregate(
        total_attempts=Count('id'),
        passed_attempts=Count('id', filter=Q(passed=True)),
        avg_score=Avg('score'),
    )
    total_quiz_attempts = quiz_stats['total_attempts'] or 0
    passed_quiz_attempts = quiz_stats['passed_attempts'] or 0
    quiz_pass_rate_pct = round((passed_quiz_attempts / total_quiz_attempts) * 100, 1) if total_quiz_attempts else 0.0

    course_breakdown = []
    for course in Course.objects.all().order_by('-created_at'):
        enr_qs = CourseEnrollment.objects.filter(course=course)
        enr_count = enr_qs.count()
        comp_count = enr_qs.filter(completed_at__isnull=False).count()
        avg_pct = enr_qs.aggregate(avg=Avg('completion_percentage'))['avg'] or 0
        course_breakdown.append({
            'id': course.id,
            'title': course.title,
            'slug': course.slug,
            'language': course.language,
            'level': course.level,
            'is_published': course.is_published,
            'enrollments': enr_count,
            'completions': comp_count,
            'completion_rate_pct': round((comp_count / enr_count) * 100, 1) if enr_count else 0.0,
            'avg_completion_pct': round(float(avg_pct), 1),
        })

    # --- Recent Students & Subscriptions ---
    recent_students = [
        {
            'id': u.id,
            'email': u.email,
            'full_name': u.get_full_name() or u.email.split('@')[0],
            'phone': u.phone,
            'is_active': u.is_active,
            'is_email_verified': u.is_email_verified,
            'membership_status': 'active' if u.id in active_member_ids else 'inactive',
            'created_at': u.created_at.isoformat(),
            'last_login': u.last_login.isoformat() if u.last_login else None,
        }
        for u in students_qs.order_by('-created_at')[:20]
    ]

    recent_subscriptions = [
        {
            'id': s.id,
            'user_email': s.user.email,
            'plan_name': s.plan.name,
            'interval': s.plan.interval,
            'price': float(s.plan.price),
            'currency': s.plan.currency,
            'status': s.status,
            'cancel_at_period_end': s.cancel_at_period_end,
            'current_period_end': s.current_period_end.isoformat() if s.current_period_end else None,
            'created_at': s.created_at.isoformat(),
        }
        for s in Subscription.objects.select_related('user', 'plan').order_by('-created_at')[:20]
    ]

    return {
        'generated_at': now.isoformat(),
        'summary': {
            'total_students': total_students,
            'active_members': active_members,
            'inactive_members': inactive_students,
            'active_accounts': active_accounts,
            'inactive_accounts': inactive_accounts,
            'estimated_mrr_inr': estimated_mrr_inr,
            'estimated_arr_inr': estimated_arr_inr,
            'total_enrollments': total_enrollments,
            'total_watch_hours': total_watch_hours,
            'total_certificates_issued': total_certificates_issued,
            'deleted_accounts': deleted_accounts_count,
            'pending_deletion_requests': pending_deletion_requests_count,
        },
        'users': {
            'total_users': total_users,
            'total_students': total_students,
            'total_instructors': total_instructors,
            'total_admins': total_admins,
            'active_accounts': active_accounts,
            'inactive_accounts': inactive_accounts,
            'verified_emails': verified_emails,
            'unverified_emails': unverified_emails,
            'new_signups_today': users_qs.filter(created_at__gte=today_start).count(),
            'new_signups_7d': users_qs.filter(created_at__gte=last_7d).count(),
            'new_signups_30d': users_qs.filter(created_at__gte=last_30d).count(),
            'recently_active_7d': recently_active_7d,
            'recently_active_30d': recently_active_30d,
        },
        'memberships': {
            'active_members': active_members,
            'inactive_students': inactive_students,
            'trialing_members': trialing_members,
            'canceled_members': canceled_members,
            'past_due_members': past_due_members,
            'estimated_mrr_inr': estimated_mrr_inr,
            'estimated_arr_inr': estimated_arr_inr,
            'subscriptions_by_plan': subscriptions_by_plan,
        },
        'courses': {
            'total_courses': total_courses,
            'published_courses': published_courses,
            'draft_courses': draft_courses,
            'total_modules': total_modules,
            'total_lessons': total_lessons,
            'published_lessons': published_lessons,
            'total_enrollments': total_enrollments,
            'completed_enrollments': completed_enrollments,
            'total_watch_hours': total_watch_hours,
            'total_certificates_issued': total_certificates_issued,
            'quiz_attempts': total_quiz_attempts,
            'quiz_pass_rate_pct': quiz_pass_rate_pct,
            'quiz_avg_score_pct': round(float(quiz_stats['avg_score'] or 0), 1),
            'course_breakdown': course_breakdown,
        },
        'daily_signups_14d': daily_signups_14d,
        'recent_students': recent_students,
        'recent_subscriptions': recent_subscriptions,
    }


def list_members(status_filter: str = 'all', search: str = '', page: int = 1, page_size: int = 25) -> dict:
    """Return a paginated, filterable directory of students/members for the private owner endpoint."""
    now = timezone.now()
    page = max(1, int(page or 1))
    page_size = max(1, min(int(page_size or 25), 100))

    active_member_ids = set(
        Subscription.objects.filter(
            status__in=[Subscription.Status.ACTIVE, Subscription.Status.TRIALING],
            current_period_end__gt=now,
        ).values_list('user_id', flat=True).distinct()
    )

    qs = User.objects.filter(role=User.Role.STUDENT, deleted_at__isnull=True).order_by('-created_at')
    if status_filter == 'active':
        qs = qs.filter(id__in=active_member_ids)
    elif status_filter == 'inactive':
        qs = qs.exclude(id__in=active_member_ids)
    elif status_filter == 'disabled':
        qs = qs.filter(is_active=False)
    elif status_filter == 'deleted':
        qs = User.objects.filter(deleted_at__isnull=False).order_by('-deleted_at')

    cleaned_search = (search or '').strip()
    if cleaned_search:
        qs = qs.filter(
            Q(email__icontains=cleaned_search)
            | Q(first_name__icontains=cleaned_search)
            | Q(last_name__icontains=cleaned_search)
            | Q(phone__icontains=cleaned_search)
        )

    total = qs.count()
    start = (page - 1) * page_size
    end = start + page_size
    page_users = list(qs[start:end])
    user_ids = [u.id for u in page_users]

    enrollment_counts = dict(
        CourseEnrollment.objects.filter(user_id__in=user_ids)
        .values('user_id')
        .annotate(c=Count('id'))
        .values_list('user_id', 'c')
    )
    watch_seconds_map = dict(
        UserProgress.objects.filter(user_id__in=user_ids)
        .values('user_id')
        .annotate(total=Sum('watch_time_seconds'))
        .values_list('user_id', 'total')
    )
    cert_counts = dict(
        Certificate.objects.filter(user_id__in=user_ids, is_revoked=False)
        .values('user_id')
        .annotate(c=Count('id'))
        .values_list('user_id', 'c')
    )

    results = [
        {
            'id': u.id,
            'email': u.email,
            'full_name': u.get_full_name() or u.email.split('@')[0],
            'phone': u.phone,
            'is_active': u.is_active,
            'is_email_verified': u.is_email_verified,
            'membership_status': 'active' if u.id in active_member_ids else 'inactive',
            'enrollments_count': enrollment_counts.get(u.id, 0),
            'watch_minutes': round((watch_seconds_map.get(u.id, 0) or 0) / 60, 1),
            'certificates_count': cert_counts.get(u.id, 0),
            'created_at': u.created_at.isoformat(),
            'last_login': u.last_login.isoformat() if u.last_login else None,
        }
        for u in page_users
    ]

    return {
        'count': total,
        'page': page,
        'page_size': page_size,
        'results': results,
    }


def _serialize_deletion_request(req: AccountDeletionRequest) -> dict:
    user = req.user
    return {
        'id': req.id,
        'user_id': req.user_id,
        'user_email': req.user_email,
        'user_full_name': req.user_full_name or req.user_email.split('@')[0],
        'user_phone': req.user_phone,
        'reason': req.reason,
        'reason_display': req.get_reason_display(),
        'experience_rating': req.experience_rating,
        'experience_display': req.get_experience_rating_display(),
        'would_return': req.would_return,
        'would_return_display': req.get_would_return_display(),
        'additional_feedback': req.additional_feedback,
        'status': req.status,
        'status_display': req.get_status_display(),
        'admin_notes': req.admin_notes,
        'reviewed_by_email': req.reviewed_by_email,
        'reviewed_at': req.reviewed_at.isoformat() if req.reviewed_at else None,
        'deleted_at': user.deleted_at.isoformat() if (user and user.deleted_at) else (req.reviewed_at.isoformat() if req.status == AccountDeletionRequest.Status.APPROVED and req.reviewed_at else None),
        'created_at': req.created_at.isoformat(),
    }


def list_deletion_requests() -> dict:
    """Return pending deletion requests, approved deleted accounts, and rejected requests."""
    qs = AccountDeletionRequest.objects.select_related('user').order_by('-created_at')
    pending = []
    deleted_accounts = []
    rejected = []
    for req in qs:
        item = _serialize_deletion_request(req)
        if req.status == AccountDeletionRequest.Status.PENDING:
            pending.append(item)
        elif req.status == AccountDeletionRequest.Status.APPROVED:
            deleted_accounts.append(item)
        else:
            rejected.append(item)
    return {
        'counts': {
            'pending': len(pending),
            'deleted': len(deleted_accounts),
            'rejected': len(rejected),
        },
        'pending': pending,
        'deleted_accounts': deleted_accounts,
        'rejected': rejected,
    }


def approve_deletion_request(request_id: int, admin_email: str, admin_notes: str = '') -> tuple[bool, dict | str]:
    """Approve an account deletion request, remove the user from active accounts, and revoke all tokens."""
    from django.core.cache import cache
    from users.views import _blacklist_all_user_tokens

    try:
        req = AccountDeletionRequest.objects.select_related('user').get(id=request_id)
    except AccountDeletionRequest.DoesNotExist:
        return False, 'not_found'

    if req.status != AccountDeletionRequest.Status.PENDING:
        return False, 'already_reviewed'

    now = timezone.now()
    user = req.user
    if user is not None:
        user.is_active = False
        user.deleted_at = now
        user.save(update_fields=['is_active', 'deleted_at', 'updated_at'])
        _blacklist_all_user_tokens(user)
        cache.delete(f"user_sub_active_{user.id}")

    req.status = AccountDeletionRequest.Status.APPROVED
    req.reviewed_by_email = admin_email
    req.reviewed_at = now
    req.admin_notes = (admin_notes or '').strip()[:1000]
    req.save(update_fields=['status', 'reviewed_by_email', 'reviewed_at', 'admin_notes', 'updated_at'])
    return True, _serialize_deletion_request(req)


def reject_deletion_request(request_id: int, admin_email: str, admin_notes: str = '') -> tuple[bool, dict | str]:
    """Reject a pending account deletion request, keeping the user account active."""
    try:
        req = AccountDeletionRequest.objects.select_related('user').get(id=request_id)
    except AccountDeletionRequest.DoesNotExist:
        return False, 'not_found'

    if req.status != AccountDeletionRequest.Status.PENDING:
        return False, 'already_reviewed'

    req.status = AccountDeletionRequest.Status.REJECTED
    req.reviewed_by_email = admin_email
    req.reviewed_at = timezone.now()
    req.admin_notes = (admin_notes or '').strip()[:1000]
    req.save(update_fields=['status', 'reviewed_by_email', 'reviewed_at', 'admin_notes', 'updated_at'])
    return True, _serialize_deletion_request(req)
