"""
Serializers for Users app.
"""

import re
from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.translation import gettext_lazy as _

User = get_user_model()

IMMUTABLE_PROFILE_FIELDS = {
    'first_name', 'last_name', 'email', 'phone',
    'bio', 'avatar', 'country', 'role',
    'is_staff', 'is_superuser', 'is_active', 'is_email_verified',
}


class UserSerializer(serializers.ModelSerializer):
    """Serializer for learner account profile (all identity fields are read-only)."""

    full_name = serializers.CharField(source='get_full_name', read_only=True)
    has_active_subscription = serializers.SerializerMethodField()
    account_tier = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'email', 'first_name', 'last_name', 'full_name',
            'phone', 'role', 'account_tier', 'is_email_verified',
            'preferences', 'has_active_subscription',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def get_has_active_subscription(self, obj):
        return obj.has_active_subscription()

    def get_account_tier(self, obj):
        return 'subscriber' if obj.has_active_subscription() else 'viewer'


class UserUpdateSerializer(serializers.ModelSerializer):
    """
    Serializer for updating non-identity user preferences only.
    Personal registration fields (name, email, mobile number) are immutable.
    """

    class Meta:
        model = User
        fields = ['preferences']

    def validate_preferences(self, value):
        """Validate preferences JSON structure and enforce light-only theme."""
        if not isinstance(value, dict):
            raise serializers.ValidationError(_('Preferences must be a JSON object'))
        sanitized = dict(value)
        sanitized['theme'] = 'light'
        return sanitized


class RegisterSerializer(serializers.ModelSerializer):
    """
    Serializer for learner registration.
    Collects first name, last name, email, and mobile number upfront;
    those details remain locked after account creation.
    """

    first_name = serializers.CharField(required=True, min_length=2, max_length=150)
    last_name = serializers.CharField(required=True, min_length=2, max_length=150)
    phone = serializers.CharField(
        required=True,
        min_length=7,
        max_length=20,
        help_text=_('Mobile number (cannot be edited after registration)'),
    )
    password = serializers.CharField(
        write_only=True,
        min_length=8,
        style={'input_type': 'password'},
        help_text=_('Minimum 8 characters')
    )
    password_confirm = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
        help_text=_('Confirm password')
    )
    email_verification_token = serializers.CharField(
        write_only=True,
        required=True,
        help_text=_('Single-use token obtained by verifying the signup email OTP'),
    )

    class Meta:
        model = User
        fields = [
            'email', 'password', 'password_confirm',
            'first_name', 'last_name', 'phone', 'email_verification_token',
        ]

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError(_('An account with this email already exists'))
        return normalized

    def validate_phone(self, value):
        cleaned = re.sub(r'\s+', ' ', (value or '').strip())
        digits = re.sub(r'\D', '', cleaned)
        if not re.match(r'^\+?[0-9\-\s()]{7,20}$', cleaned) or len(digits) < 7 or len(digits) > 15:
            raise serializers.ValidationError(_('Enter a valid mobile number (7–15 digits)'))
        return cleaned

    def validate(self, attrs):
        from django.core.cache import cache

        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({'password_confirm': _('Passwords do not match')})

        email = attrs.get('email', '').strip().lower()
        verification_token = (attrs.get('email_verification_token') or '').strip()
        cached_email = cache.get(f"signup_verified:{verification_token}") if verification_token else None
        if not cached_email or cached_email != email:
            raise serializers.ValidationError({
                'email_verification_token': _('Please verify your email with the 6-digit OTP before creating your account.')
            })

        candidate_user = User(
            email=email,
            first_name=attrs.get('first_name', ''),
            last_name=attrs.get('last_name', ''),
        )
        try:
            validate_password(attrs['password'], user=candidate_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})
        return attrs

    def create(self, validated_data):
        from django.core.cache import cache

        validated_data.pop('password_confirm')
        verification_token = validated_data.pop('email_verification_token')
        # Always force learner role with zero privileged flags; email is already OTP-verified
        validated_data['role'] = User.Role.STUDENT
        validated_data['first_name'] = validated_data['first_name'].strip()
        validated_data['last_name'] = validated_data['last_name'].strip()
        validated_data['is_email_verified'] = True
        user = User.objects.create_user(**validated_data)
        cache.delete(f"signup_verified:{verification_token}")
        return user


class ChangePasswordSerializer(serializers.Serializer):
    """Serializer for changing password using current/previous password."""

    old_password = serializers.CharField(required=True, style={'input_type': 'password'})
    new_password = serializers.CharField(
        required=True,
        min_length=8,
        style={'input_type': 'password'},
    )
    new_password_confirm = serializers.CharField(
        required=True,
        style={'input_type': 'password'},
    )

    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({'new_password_confirm': _('Passwords do not match')})
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        try:
            validate_password(attrs['new_password'], user=user if user and user.is_authenticated else None)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'new_password': list(exc.messages)})
        return attrs


class EmailVerificationSerializer(serializers.Serializer):
    """Serializer for email verification token."""

    token = serializers.CharField(required=True)


class PasswordResetRequestSerializer(serializers.Serializer):
    """Serializer for requesting password reset."""

    email = serializers.EmailField(required=True)


class PasswordResetConfirmSerializer(serializers.Serializer):
    """Serializer for confirming password reset."""

    token = serializers.CharField(required=True)
    new_password = serializers.CharField(
        required=True,
        min_length=8,
        style={'input_type': 'password'},
    )
    new_password_confirm = serializers.CharField(
        required=True,
        style={'input_type': 'password'},
    )

    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({'new_password_confirm': _('Passwords do not match')})
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        try:
            validate_password(attrs['new_password'], user=user if user and user.is_authenticated else None)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'new_password': list(exc.messages)})
        return attrs


OTP_PURPOSE_CHOICES = [
    ('signup_verify', _('Signup Email Verification')),
    ('verify_email', _('Verify Email')),
    ('password_reset', _('Password Reset')),
    ('login_otp', _('Login OTP')),
]


class FirebaseAuthSerializer(serializers.Serializer):
    """Serializer for Firebase Google Sign-In ID token exchange."""

    id_token = serializers.CharField(required=True, min_length=20)


class OtpSendSerializer(serializers.Serializer):
    """Serializer for requesting a 6-digit email OTP."""

    email = serializers.EmailField(required=True)
    purpose = serializers.ChoiceField(choices=OTP_PURPOSE_CHOICES, required=True)

    def validate_email(self, value):
        return value.strip().lower()


class OtpVerifySerializer(serializers.Serializer):
    """Serializer for verifying a 6-digit email OTP."""

    email = serializers.EmailField(required=True)
    purpose = serializers.ChoiceField(choices=OTP_PURPOSE_CHOICES, required=True)
    otp = serializers.CharField(required=True, min_length=6, max_length=6)

    def validate_email(self, value):
        return value.strip().lower()

    def validate_otp(self, value):
        cleaned = value.strip()
        if not cleaned.isdigit() or len(cleaned) != 6:
            raise serializers.ValidationError(_('Enter a valid 6-digit numeric code.'))
        return cleaned


class AccountDeletionRequestSerializer(serializers.ModelSerializer):
    """Serializer for submitting and viewing exit-survey account deletion requests."""

    reason_display = serializers.CharField(source='get_reason_display', read_only=True)
    experience_display = serializers.CharField(source='get_experience_rating_display', read_only=True)
    would_return_display = serializers.CharField(source='get_would_return_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        from .models import AccountDeletionRequest
        model = AccountDeletionRequest
        fields = [
            'id', 'reason', 'reason_display',
            'experience_rating', 'experience_display',
            'would_return', 'would_return_display',
            'additional_feedback', 'status', 'status_display',
            'created_at', 'reviewed_at',
        ]
        read_only_fields = ['id', 'status', 'status_display', 'created_at', 'reviewed_at']
