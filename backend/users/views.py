"""
Views for Users app - Authentication and Read-Only Learner Profile Management.
"""

from rest_framework import status, viewsets, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model
from django.utils.translation import gettext_lazy as _

from .serializers import (
    IMMUTABLE_PROFILE_FIELDS,
    UserSerializer,
    UserUpdateSerializer,
    RegisterSerializer,
    ChangePasswordSerializer,
    EmailVerificationSerializer,
    PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer,
)

User = get_user_model()


def _blacklist_all_user_tokens(user) -> None:
    """Revoke all outstanding refresh tokens for a user."""
    try:
        from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken
        for outstanding in OutstandingToken.objects.filter(user=user):
            BlacklistedToken.objects.get_or_create(token=outstanding)
    except Exception:
        pass


class CustomTokenObtainPairView(TokenObtainPairView):
    """Custom token obtain pair view that adds learner info to response."""

    throttle_scope = 'auth'

    def post(self, request, *args, **kwargs):
        # Normalize email casing for consistent login behavior across clients
        raw_email = request.data.get('email')
        if isinstance(raw_email, str):
            data = request.data.copy()
            data['email'] = raw_email.strip().lower()
            request._full_data = data

        response = super().post(request, *args, **kwargs)

        if response.status_code == 200:
            email = request.data.get('email')
            try:
                user = User.objects.get(email__iexact=email)
                x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
                if x_forwarded_for:
                    ip = x_forwarded_for.split(',')[0].strip()
                else:
                    ip = request.META.get('REMOTE_ADDR')
                user.last_login_ip = ip
                user.save(update_fields=['last_login_ip'])
                response.data['user'] = UserSerializer(user).data
            except User.DoesNotExist:
                pass

        return response


class CustomTokenRefreshView(TokenRefreshView):
    """Custom token refresh view with rotation tracking."""

    throttle_scope = 'auth'


class AuthViewSet(viewsets.GenericViewSet):
    """
    ViewSet for learner authentication operations:
    - register
    - logout
    - change_password (requires current/previous password)
    - request_password_reset / confirm_password_reset
    - verify_email / resend_verification
    """
    permission_classes = [permissions.AllowAny]
    serializer_class = RegisterSerializer
    throttle_scope = 'auth'

    @action(detail=False, methods=['post'])
    def register(self, request):
        """Register a new learner account with immutable initial details and mobile number."""
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        refresh = RefreshToken.for_user(user)

        return Response({
            'success': True,
            'message': _('Registration successful. Please verify your email.'),
            'data': {
                'user': UserSerializer(user).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            }
        }, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def logout(self, request):
        """Logout - blacklist the refresh token and free active stream slot."""
        try:
            refresh_token = request.data.get('refresh')
            if refresh_token:
                token = RefreshToken(refresh_token)
                token.blacklist()
        except Exception:
            pass

        try:
            from media_streaming.views import _device_fingerprint, _release_active_stream
            _release_active_stream(request.user.id, _device_fingerprint(request))
        except Exception:
            pass

        return Response({
            'success': True,
            'message': _('Successfully logged out'),
        })

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def change_password(self, request):
        """Change password after verifying the previous/current password."""
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        user = request.user
        if not user.check_password(serializer.validated_data['old_password']):
            return Response({
                'success': False,
                'error': {
                    'code': 'invalid_password',
                    'message': _('Current password is incorrect'),
                }
            }, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(serializer.validated_data['new_password'])
        user.save(update_fields=['password', 'updated_at'])

        _blacklist_all_user_tokens(user)

        refresh = RefreshToken.for_user(user)
        return Response({
            'success': True,
            'message': _('Password changed successfully'),
            'data': {
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            }
        })

    @action(detail=False, methods=['post'])
    def request_password_reset(self, request):
        """Request password reset email."""
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email']

        from .tasks import send_password_reset_email
        user_exists = User.objects.filter(email__iexact=email, is_active=True).exists()
        if user_exists:
            send_password_reset_email.delay(email)

        return Response({
            'success': True,
            'message': _('If the email exists, a password reset link has been sent'),
        })

    @action(detail=False, methods=['post'])
    def confirm_password_reset(self, request):
        """Confirm password reset with token stored in cache and revoke old tokens."""
        from django.core.cache import cache

        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data['token']
        new_password = serializer.validated_data['new_password']

        email = cache.get(f"password_reset_{token}")
        if not email:
            return Response({
                'success': False,
                'error': {
                    'code': 'invalid_token',
                    'message': _('Reset token is invalid or has expired'),
                }
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email__iexact=email, is_active=True)
            user.set_password(new_password)
            user.save(update_fields=['password', 'updated_at'])
            cache.delete(f"password_reset_{token}")
            _blacklist_all_user_tokens(user)
        except User.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'user_not_found', 'message': _('User account not found')}
            }, status=status.HTTP_404_NOT_FOUND)

        return Response({
            'success': True,
            'message': _('Password has been reset successfully'),
        })

    @action(detail=False, methods=['post'])
    def verify_email(self, request):
        """Verify email with single-use token stored in cache."""
        from django.core.cache import cache

        serializer = EmailVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data['token']
        email = cache.get(f"email_verify_{token}")
        if not email:
            return Response({
                'success': False,
                'error': {
                    'code': 'invalid_token',
                    'message': _('Verification link is invalid or has expired'),
                }
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email__iexact=email, is_active=True)
            user.is_email_verified = True
            user.save(update_fields=['is_email_verified', 'updated_at'])
            cache.delete(f"email_verify_{token}")
        except User.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'user_not_found', 'message': _('User account not found')}
            }, status=status.HTTP_404_NOT_FOUND)

        return Response({
            'success': True,
            'message': _('Email verified successfully'),
        })

    @action(detail=False, methods=['post'])
    def resend_verification(self, request):
        """Resend verification email."""
        from .tasks import send_email_verification

        email = request.data.get('email') or (request.user.email if request.user.is_authenticated else None)
        if email and User.objects.filter(email__iexact=email, is_active=True).exists():
            send_email_verification.delay(email)

        return Response({
            'success': True,
            'message': _('If the email exists, a verification link has been sent'),
        })

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def delete_account(self, request):
        """Deactivate current user account after password confirmation and revoke tokens."""
        password = request.data.get('password')
        if not password or not request.user.check_password(password):
            return Response({
                'success': False,
                'error': {'code': 'invalid_password', 'message': _('Valid password confirmation is required')},
            }, status=status.HTTP_400_BAD_REQUEST)

        user = request.user
        user.is_active = False
        user.save(update_fields=['is_active', 'updated_at'])
        _blacklist_all_user_tokens(user)
        return Response({
            'success': True,
            'message': _('Account deactivated successfully'),
        })

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def dev_outbox(self, request):
        """Inspect emails captured by the local dev outbox (DEBUG only)."""
        from django.conf import settings
        from core.email_outbox import list_emails

        if not getattr(settings, 'DEBUG', False):
            return Response(
                {'success': False, 'error': {'code': 'forbidden', 'message': 'Disabled in production'}},
                status=status.HTTP_403_FORBIDDEN,
            )
        recipient = request.query_params.get('email')
        return Response({'success': True, 'data': list_emails(recipient=recipient, limit=25)})

    @action(detail=False, methods=['delete'], permission_classes=[permissions.AllowAny])
    def clear_dev_outbox(self, request):
        """Clear local dev outbox (DEBUG only)."""
        from django.conf import settings
        from core.email_outbox import clear_emails

        if not getattr(settings, 'DEBUG', False):
            return Response(
                {'success': False, 'error': {'code': 'forbidden', 'message': 'Disabled in production'}},
                status=status.HTTP_403_FORBIDDEN,
            )
        clear_emails()
        return Response({'success': True, 'message': 'Local outbox cleared'})

    @action(detail=False, methods=['get'], permission_classes=[permissions.AllowAny])
    def social_redirect(self, request, provider=None):
        """OAuth redirect (local simulation only available in DEBUG mode)."""
        import secrets
        from urllib.parse import quote
        from django.conf import settings
        from django.core.cache import cache
        from django.shortcuts import redirect

        allowed = {'github', 'google'}
        if provider not in allowed:
            return Response({'success': False, 'error': {'code': 'invalid_provider', 'message': 'Unsupported OAuth provider'}}, status=status.HTTP_400_BAD_REQUEST)

        next_url = request.query_params.get('next', '/dashboard')
        frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')

        if getattr(settings, 'DEBUG', False):
            code = f"local_{provider}_{secrets.token_urlsafe(12)}"
            state = secrets.token_urlsafe(8)
            cache.set(f"oauth_code_{code}", {'provider': provider, 'state': state, 'next': next_url}, timeout=300)
            return redirect(f"{frontend_url}/auth/callback?provider={provider}&code={code}&state={state}&next={quote(next_url)}")

        return Response({
            'success': False,
            'error': {'code': 'oauth_not_configured', 'message': f'{provider.title()} OAuth is not configured in this environment.'}
        }, status=status.HTTP_501_NOT_IMPLEMENTED)

    @action(detail=False, methods=['post'], permission_classes=[permissions.AllowAny])
    def social_complete(self, request):
        """Exchange one-time OAuth authorization code for JWT tokens (DEBUG only)."""
        from django.conf import settings
        from django.core.cache import cache

        provider = (request.data.get('provider') or 'github').lower()
        code = request.data.get('code') or ''
        if not code:
            return Response({'success': False, 'error': {'code': 'missing_code', 'message': 'Authorization code is required'}}, status=status.HTTP_400_BAD_REQUEST)

        if not getattr(settings, 'DEBUG', False):
            return Response({
                'success': False,
                'error': {'code': 'oauth_not_configured', 'message': 'OAuth callback simulation is disabled in production.'}
            }, status=status.HTTP_501_NOT_IMPLEMENTED)

        cached = cache.get(f"oauth_code_{code}")
        if not cached:
            return Response({
                'success': False,
                'error': {'code': 'invalid_code', 'message': 'OAuth code is invalid or expired. Please try again.'}
            }, status=status.HTTP_400_BAD_REQUEST)

        cache.delete(f"oauth_code_{code}")
        email = f"{provider}.demo@codestream.io"
        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                'first_name': provider.title(),
                'last_name': 'Learner',
                'role': User.Role.STUDENT,
                'is_email_verified': True,
            }
        )
        if created:
            user.set_unusable_password()
            user.save()

        refresh = RefreshToken.for_user(user)
        return Response({
            'success': True,
            'message': _('Signed in with %(provider)s') % {'provider': provider.title()},
            'data': {
                'user': UserSerializer(user).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            }
        })


class UserViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Strictly scoped learner self-profile ViewSet.
    - Users can only view their own account.
    - Identity details (name, email, mobile number) cannot be modified after signup.
    - Only playback/notification preferences may be updated via update_me.
    """
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'patch', 'head', 'options']
    lookup_field = 'id'

    def get_queryset(self):
        return User.objects.filter(id=self.request.user.id)

    @action(detail=False, methods=['get'])
    def me(self, request):
        """Get current authenticated user's profile."""
        serializer = self.get_serializer(request.user)
        return Response({
            'success': True,
            'data': serializer.data,
        })

    @action(detail=False, methods=['patch'])
    def update_me(self, request):
        """
        Update non-identity playback/notification preferences only.
        Rejects attempts to alter registration details (name, email, phone, role).
        """
        attempted_immutable = IMMUTABLE_PROFILE_FIELDS.intersection(set(request.data.keys()))
        if attempted_immutable:
            return Response({
                'success': False,
                'error': {
                    'code': 'immutable_profile',
                    'message': _('Account details entered at registration cannot be modified.'),
                    'details': {'blocked_fields': sorted(attempted_immutable)},
                }
            }, status=status.HTTP_400_BAD_REQUEST)

        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response({
            'success': True,
            'message': _('Preferences updated successfully'),
            'data': UserSerializer(request.user).data,
        })
