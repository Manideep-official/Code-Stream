"""
Custom User Model for CodeStream.

Uses email as the primary identifier instead of username.
Includes role-based access control (student, instructor, admin).
"""

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from .managers import UserManager


class User(AbstractUser):
    """
    Custom user model for CodeStream.
    
    - Email is the unique identifier (USERNAME_FIELD)
    - Role determines permissions: student, instructor, admin
    - Email verification required for full access
    """
    
    class Role(models.TextChoices):
        STUDENT = 'student', _('Student')
        INSTRUCTOR = 'instructor', _('Instructor')
        ADMIN = 'admin', _('Admin')
    
    # Remove username field - we use email instead
    username = None
    
    email = models.EmailField(
        _('email address'),
        unique=True,
        db_index=True,
        help_text=_('Primary identifier for authentication')
    )
    
    role = models.CharField(
        _('role'),
        max_length=20,
        choices=Role.choices,
        default=Role.STUDENT,
        db_index=True,
        help_text=_('User role determines platform permissions')
    )
    
    is_email_verified = models.BooleanField(
        _('email verified'),
        default=False,
        help_text=_('Whether the user has verified their email address')
    )
    
    # Stripe customer ID for subscription management
    stripe_customer_id = models.CharField(
        _('Stripe customer ID'),
        max_length=100,
        blank=True,
        null=True,
        unique=True,
        db_index=True,
        help_text=_('Stripe customer ID for billing')
    )
    
    # Profile fields
    bio = models.TextField(_('bio'), blank=True, default='')
    avatar = models.URLField(_('avatar URL'), blank=True, default='')
    country = models.CharField(_('country'), max_length=2, blank=True, default='')
    phone = models.CharField(_('phone'), max_length=20, blank=True, default='')
    
    # Preferences (stored as JSON)
    preferences = models.JSONField(
        _('preferences'),
        default=dict,
        blank=True,
        help_text=_('User preferences: theme, notifications, language, etc.')
    )
    
    # Timestamps
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)
    last_login_ip = models.GenericIPAddressField(_('last login IP'), blank=True, null=True)
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []
    
    objects = UserManager()
    
    class Meta:
        db_table = 'users'
        verbose_name = _('user')
        verbose_name_plural = _('users')
        indexes = [
            models.Index(fields=['email', 'is_active']),
            models.Index(fields=['role', 'is_active']),
            models.Index(fields=['stripe_customer_id']),
        ]
    
    def __str__(self):
        return self.email
    
    @property
    def is_student(self):
        return self.role == self.Role.STUDENT
    
    @property
    def is_instructor(self):
        return self.role == self.Role.INSTRUCTOR
    
    @property
    def is_admin_user(self):
        return self.role == self.Role.ADMIN or self.is_staff or self.is_superuser
    
    def has_active_subscription(self):
        """
        Check if user has an active subscription.
        Uses Redis cache for performance.
        """
        from django.core.cache import cache
        from django.utils import timezone
        
        cache_key = f"user_sub_active_{self.id}"
        cached = cache.get(cache_key)
        
        if cached is not None:
            return cached
        
        # Fallback to database
        has_sub = self.subscriptions.filter(
            status__in=['active', 'trialing'],
            current_period_end__gt=timezone.now()
        ).exists()
        
        # Cache for 15 minutes
        cache.set(cache_key, has_sub, timeout=900)
        return has_sub
    
    def get_subscription(self):
        """Get the user's current active subscription."""
        from django.utils import timezone
        return self.subscriptions.filter(
            status__in=['active', 'trialing'],
            current_period_end__gt=timezone.now()
        ).first()