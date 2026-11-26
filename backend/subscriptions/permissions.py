"""
Custom permissions for CodeStream OTT Paywall.

Implements strict server-side subscription enforcement.
"""

from rest_framework.permissions import BasePermission
from django.utils import timezone
from django.core.cache import cache


class HasActiveSubscriptionOrPreview(BasePermission):
    """
    Strict OTT Backend Paywall Permission.
    
    Allows access if:
    1. Lesson is marked as is_preview == True
    2. User is staff or superadmin
    3. User has an active, non-expired subscription in PostgreSQL/Redis
    
    This permission MUST be used on all endpoints that serve protected content.
    """
    
    message = "Active subscription required to access this content."
    code = "SUBSCRIPTION_REQUIRED"
    
    def has_permission(self, request, view):
        # Must be authenticated
        if not request.user or not request.user.is_authenticated:
            return False
        
        # Admins always have access
        if request.user.is_staff or request.user.role == 'admin':
            return True
        
        # Check cached subscription entitlement in Redis
        cache_key = f"user_sub_active_{request.user.id}"
        cached_status = cache.get(cache_key)
        
        if cached_status is not None:
            return cached_status
        
        # Fallback to database lookup
        now = timezone.now()
        has_sub = request.user.subscriptions.filter(
            status__in=['active', 'trialing'],
            current_period_end__gt=now
        ).exists()
        
        # Cache for 15 minutes (invalidated on Stripe webhook event)
        cache.set(cache_key, has_sub, timeout=900)
        return has_sub
    
    def has_object_permission(self, request, view, obj):
        # Allow if individual lesson is free preview
        if hasattr(obj, 'is_preview') and obj.is_preview:
            return True
        
        # Check if object has a lesson/course relation with preview
        if hasattr(obj, 'lesson') and hasattr(obj.lesson, 'is_preview') and obj.lesson.is_preview:
            return True
        
        if hasattr(obj, 'course') and hasattr(obj.course, 'lessons'):
            # Check if any lesson in course is preview (for course-level access)
            pass
        
        return self.has_permission(request, view)


class IsInstructorOrAdmin(BasePermission):
    """
    Permission for instructor-specific actions.
    Allows access if user is instructor of the course or admin.
    """
    
    message = "Instructor or admin access required."
    code = "INSTRUCTOR_REQUIRED"
    
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        return request.user.is_staff or request.user.role in ['instructor', 'admin']
    
    def has_object_permission(self, request, view, obj):
        # Admin can access everything
        if request.user.is_staff or request.user.role == 'admin':
            return True
        
        # Instructor can access their own courses
        if request.user.role == 'instructor':
            # Check various relationships
            if hasattr(obj, 'instructor') and obj.instructor == request.user:
                return True
            if hasattr(obj, 'course') and obj.course.instructor == request.user:
                return True
            if hasattr(obj, 'module') and obj.module.course.instructor == request.user:
                return True
            if hasattr(obj, 'lesson') and obj.lesson.module.course.instructor == request.user:
                return True
        
        return False


class IsOwnerOrAdmin(BasePermission):
    """
    Permission for user-owned resources.
    Allows access if user owns the resource or is admin.
    """
    
    message = "You do not have permission to access this resource."
    code = "OWNERSHIP_REQUIRED"
    
    def has_object_permission(self, request, view, obj):
        # Admin can access everything
        if request.user.is_staff or request.user.role == 'admin':
            return True
        
        # Check ownership
        if hasattr(obj, 'user') and obj.user == request.user:
            return True
        
        return False


class HasActiveSubscription(BasePermission):
    """
    Simpler permission - only checks for active subscription.
    Does not allow preview access.
    """
    
    message = "Active subscription required."
    code = "SUBSCRIPTION_REQUIRED"
    
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        if request.user.is_staff or request.user.role == 'admin':
            return True
        
        cache_key = f"user_sub_active_{request.user.id}"
        cached_status = cache.get(cache_key)
        
        if cached_status is not None:
            return cached_status
        
        now = timezone.now()
        has_sub = request.user.subscriptions.filter(
            status__in=['active', 'trialing'],
            current_period_end__gt=now
        ).exists()
        
        cache.set(cache_key, has_sub, timeout=900)
        return has_sub