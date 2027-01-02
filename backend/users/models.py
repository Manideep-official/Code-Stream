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
    deleted_at = models.DateTimeField(_('deleted at'), null=True, blank=True, db_index=True)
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


class AccountDeletionRequest(models.Model):
    """
    Audited account deletion request submitted via exit survey.
    Accounts are never deleted instantly; the owner/auditing team reviews and
    approves or rejects each request.
    """

    class Status(models.TextChoices):
        PENDING = 'pending', _('Pending Review')
        APPROVED = 'approved', _('Approved (Deleted)')
        REJECTED = 'rejected', _('Rejected')

    class Reason(models.TextChoices):
        TOO_EXPENSIVE = 'too_expensive', _('Pricing is too high')
        NOT_USING = 'not_using', _("I'm not using the platform enough")
        MISSING_CONTENT = 'missing_content', _("Courses I need aren't available")
        TECHNICAL_ISSUES = 'technical_issues', _('Technical or streaming issues')
        SWITCHING_PLATFORM = 'switching_platform', _('Switching to another platform')
        PRIVACY_CONCERNS = 'privacy_concerns', _('Privacy or data concerns')
        OTHER = 'other', _('Other reason')

    class Experience(models.TextChoices):
        VERY_SATISFIED = 'very_satisfied', _('Very satisfied')
        SATISFIED = 'satisfied', _('Satisfied')
        NEUTRAL = 'neutral', _('Neutral')
        DISSATISFIED = 'dissatisfied', _('Dissatisfied')
        VERY_DISSATISFIED = 'very_dissatisfied', _('Very dissatisfied')

    class ReturnLikelihood(models.TextChoices):
        YES = 'yes', _('Yes, likely')
        MAYBE = 'maybe', _('Maybe in the future')
        NO = 'no', _('No')

    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='deletion_requests',
    )
    # Preserved snapshot for audit history & Deleted Accounts column
    user_email = models.EmailField(_('user email'), db_index=True)
    user_full_name = models.CharField(_('user full name'), max_length=255, blank=True, default='')
    user_phone = models.CharField(_('user phone'), max_length=30, blank=True, default='')

    # Exit survey answers
    reason = models.CharField(_('primary reason'), max_length=40, choices=Reason.choices)
    experience_rating = models.CharField(
        _('experience rating'), max_length=30, choices=Experience.choices, default=Experience.NEUTRAL
    )
    would_return = models.CharField(
        _('would return'), max_length=20, choices=ReturnLikelihood.choices, default=ReturnLikelihood.MAYBE
    )
    additional_feedback = models.TextField(_('additional feedback'), blank=True, default='')

    # Audit workflow
    status = models.CharField(
        _('status'), max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    admin_notes = models.TextField(_('admin notes'), blank=True, default='')
    reviewed_by_email = models.EmailField(_('reviewed by email'), blank=True, default='')
    reviewed_at = models.DateTimeField(_('reviewed at'), null=True, blank=True)

    created_at = models.DateTimeField(_('requested at'), auto_now_add=True)
    updated_at = models.DateTimeField(_('updated at'), auto_now=True)

    class Meta:
        db_table = 'account_deletion_requests'
        verbose_name = _('account deletion request')
        verbose_name_plural = _('account deletion requests')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', '-created_at']),
            models.Index(fields=['user_email', 'status']),
        ]

    def __str__(self):
        return f"{self.user_email} ({self.get_status_display()})"