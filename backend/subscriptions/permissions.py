"""
Custom permissions for CodeStream OTT Paywall.

Implements strict server-side subscription enforcement for learners/viewers.
"""

from rest_framework.permissions import BasePermission
from django.utils import timezone
from django.core.cache import cache


class HasActiveSubscriptionOrPreview(BasePermission):
    """
    Strict OTT Backend Paywall Permission.

    Allows access only if:
    1. Lesson/resource is marked as is_preview == True
    2. User has an active, non-expired subscription in PostgreSQL/Redis
    """

    message = "Active subscription required to access this content."
    code = "SUBSCRIPTION_REQUIRED"

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        # Defer preview vs subscription check to has_object_permission so
        # non-subscribers can access free preview lessons, resources, and quizzes.
        return True

    def _user_has_active_subscription(self, user):
        cache_key = f"user_sub_active_{user.id}"
        cached_status = cache.get(cache_key)

        if cached_status is not None:
            return cached_status

        now = timezone.now()
        has_sub = user.subscriptions.filter(
            status__in=['active', 'trialing'],
            current_period_end__gt=now
        ).exists()

        cache.set(cache_key, has_sub, timeout=900)
        return has_sub

    def has_object_permission(self, request, view, obj):
        if hasattr(obj, 'is_preview') and obj.is_preview:
            return True

        if hasattr(obj, 'lesson') and hasattr(obj.lesson, 'is_preview') and obj.lesson.is_preview:
            return True

        return self._user_has_active_subscription(request.user)


class HasActiveSubscription(BasePermission):
    """Requires an active, non-expired OTT subscription."""

    message = "An active subscription is required."
    code = "SUBSCRIPTION_REQUIRED"

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user.has_active_subscription()


class IsInstructorOrAdmin(BasePermission):
    """
    Legacy permission locked strictly to Django staff/superuser.
    Public API endpoints no longer expose authoring/admin actions to platform users.
    """

    message = "Access disabled for platform users."
    code = "FORBIDDEN"

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_superuser)
