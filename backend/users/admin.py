"""
Admin configuration for Users app.
"""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.utils.translation import gettext_lazy as _

from .models import AccountDeletionRequest, User


@admin.register(AccountDeletionRequest)
class AccountDeletionRequestAdmin(admin.ModelAdmin):
    list_display = ['user_email', 'user_full_name', 'reason', 'experience_rating', 'status', 'created_at', 'reviewed_at']
    list_filter = ['status', 'reason', 'experience_rating', 'created_at']
    search_fields = ['user_email', 'user_full_name', 'user_phone', 'additional_feedback']
    readonly_fields = [
        'user', 'user_email', 'user_full_name', 'user_phone',
        'reason', 'experience_rating', 'would_return', 'additional_feedback',
        'reviewed_by_email', 'reviewed_at', 'created_at', 'updated_at',
    ]
    ordering = ['-created_at']


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """Admin interface for User model."""
    
    list_display = [
        'email', 'first_name', 'last_name', 'role',
        'is_email_verified', 'is_active', 'is_staff',
        'created_at',
    ]
    list_filter = [
        'role', 'is_email_verified', 'is_active', 'is_staff', 'is_superuser',
        'created_at',
    ]
    search_fields = ['email', 'first_name', 'last_name']
    ordering = ['-created_at']
    readonly_fields = ['created_at', 'updated_at', 'last_login', 'last_login_ip']
    
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        (_('Personal info'), {'fields': ('first_name', 'last_name', 'bio', 'avatar', 'country', 'phone')}),
        (_('Permissions'), {
            'fields': ('role', 'is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions'),
        }),
        (_('Verification'), {'fields': ('is_email_verified', 'stripe_customer_id')}),
        (_('Preferences'), {'fields': ('preferences',)}),
        (_('Important dates'), {'fields': ('last_login', 'created_at', 'updated_at', 'last_login_ip')}),
    )
    
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'password1', 'password2', 'role', 'is_staff', 'is_superuser'),
        }),
    )
    
    filter_horizontal = ('groups', 'user_permissions')
    
    def get_queryset(self, request):
        qs = super().get_queryset(request)
        return qs.select_related()