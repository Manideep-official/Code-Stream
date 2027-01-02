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
    OtpSendSerializer,
    OtpVerifySerializer,
    FirebaseAuthSerializer,
    AccountDeletionRequestSerializer,
)
from .otp import (
    OTP_COOLDOWN_SECONDS,
    check_send_rate_limit,
    clear_otp,
    issue_otp,
    verify_otp as verify_cached_otp,
    send_otp_email,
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
    """Custom token refresh view with rotation tracking and deleted-user safety."""

    throttle_scope = 'auth'

    def post(self, request, *args, **kwargs):
        try:
            return super().post(request, *args, **kwargs)
        except User.DoesNotExist:
            return Response({
                'success': False,
                'error': {
                    'code': 'token_not_valid',
                    'message': _('Session is no longer valid. Please sign in again.'),
                },
            }, status=status.HTTP_401_UNAUTHORIZED)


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
        """Register a new learner account after email OTP cross-verification."""
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        refresh = RefreshToken.for_user(user)

        return Response({
            'success': True,
            'message': _('Account created successfully!'),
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
        """Resend verification email OTP (respects cooldown/rate limits)."""
        email = (request.data.get('email') or (request.user.email if request.user.is_authenticated else '')).strip().lower()
        if email and User.objects.filter(email__iexact=email, is_active=True).exists():
            allowed, retry_after, reason = check_send_rate_limit(email, 'verify_email')
            if not allowed:
                return Response({
                    'success': False,
                    'error': {'code': 'rate_limited', 'message': reason, 'retry_after': retry_after},
                }, status=status.HTTP_429_TOO_MANY_REQUESTS)
            otp, ttl = issue_otp(email, 'verify_email')
            send_otp_email(email, 'verify_email', otp, ttl)

        return Response({
            'success': True,
            'message': _('If the account exists, a 6-digit verification code has been sent'),
            'data': {'cooldown_seconds': OTP_COOLDOWN_SECONDS},
        })

    @action(detail=False, methods=['post'], permission_classes=[permissions.AllowAny])
    def otp_send(self, request):
        """Send a 6-digit OTP via Resend SMTP for verify_email, password_reset, or login_otp."""
        serializer = OtpSendSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email']
        purpose = serializer.validated_data['purpose']

        allowed, retry_after, reason = check_send_rate_limit(email, purpose)
        if not allowed:
            return Response({
                'success': False,
                'error': {'code': 'rate_limited', 'message': reason, 'retry_after': retry_after},
            }, status=status.HTTP_429_TOO_MANY_REQUESTS)

        if purpose == 'signup_verify':
            if User.objects.filter(email__iexact=email).exists():
                return Response({
                    'success': False,
                    'error': {
                        'code': 'email_exists',
                        'message': _('An account with this email already exists. Please sign in instead.'),
                    },
                }, status=status.HTTP_400_BAD_REQUEST)
            otp, expires_in = issue_otp(email, purpose)
            if not send_otp_email(email, purpose, otp, expires_in):
                clear_otp(email, purpose)
                return Response({
                    'success': False,
                    'error': {
                        'code': 'email_send_failed',
                        'message': _('Unable to send verification email right now. Please try again in a moment.'),
                    },
                }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
            return Response({
                'success': True,
                'message': _('A 6-digit verification code has been sent to your email.'),
                'data': {'expires_in': expires_in, 'cooldown_seconds': OTP_COOLDOWN_SECONDS},
            })

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        expires_in = 300 if purpose == 'login_otp' else 600

        if purpose == 'login_otp':
            if not user:
                return Response({
                    'success': False,
                    'error': {
                        'code': 'account_not_found',
                        'message': _('No account found with this email address. Please create an account first.'),
                    },
                }, status=status.HTTP_404_NOT_FOUND)
            otp, expires_in = issue_otp(email, purpose)
            if not send_otp_email(email, purpose, otp, expires_in):
                clear_otp(email, purpose)
                return Response({
                    'success': False,
                    'error': {
                        'code': 'email_send_failed',
                        'message': _('Unable to send sign-in code right now. Please try again in a moment.'),
                    },
                }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
            return Response({
                'success': True,
                'message': _('A 6-digit sign-in code has been sent to your email.'),
                'data': {'expires_in': expires_in, 'cooldown_seconds': OTP_COOLDOWN_SECONDS},
            })

        if user:
            if purpose == 'verify_email' and user.is_email_verified:
                return Response({
                    'success': True,
                    'message': _('Your email address is already verified.'),
                    'data': {'already_verified': True, 'expires_in': expires_in, 'cooldown_seconds': OTP_COOLDOWN_SECONDS},
                })
            otp, expires_in = issue_otp(email, purpose)
            send_otp_email(email, purpose, otp, expires_in)

        # Keep password_reset / verify_email generic to avoid account enumeration
        return Response({
            'success': True,
            'message': _('If an account exists for this email, a 6-digit code has been sent.'),
            'data': {'expires_in': expires_in, 'cooldown_seconds': OTP_COOLDOWN_SECONDS},
        })

    @action(detail=False, methods=['post'], permission_classes=[permissions.AllowAny])
    def otp_verify(self, request):
        """Verify a 6-digit email OTP and complete the requested auth action."""
        import secrets
        from django.core.cache import cache

        serializer = OtpVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email']
        purpose = serializer.validated_data['purpose']
        candidate_otp = serializer.validated_data['otp']

        is_valid, status_code, remaining = verify_cached_otp(email, purpose, candidate_otp)
        if not is_valid:
            if status_code == 'expired':
                msg = _('This code has expired or was never requested. Please request a new code.')
            elif status_code == 'max_attempts':
                msg = _('Too many incorrect attempts. Please request a new code.')
            else:
                msg = _('Invalid code. %(count)d attempt(s) remaining.') % {'count': remaining}
            return Response({
                'success': False,
                'error': {
                    'code': status_code,
                    'message': msg,
                    'remaining_attempts': remaining,
                },
            }, status=status.HTTP_400_BAD_REQUEST)

        if purpose == 'signup_verify':
            if User.objects.filter(email__iexact=email).exists():
                return Response({
                    'success': False,
                    'error': {
                        'code': 'email_exists',
                        'message': _('An account with this email already exists. Please sign in instead.'),
                    },
                }, status=status.HTTP_400_BAD_REQUEST)
            verification_token = secrets.token_urlsafe(32)
            cache.set(f"signup_verified:{verification_token}", email, timeout=900)
            return Response({
                'success': True,
                'message': _('Email verified! You can now finish creating your account.'),
                'data': {
                    'verified': True,
                    'email_verification_token': verification_token,
                    'expires_in': 900,
                },
            })

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if not user:
            return Response({
                'success': False,
                'error': {'code': 'invalid_otp', 'message': _('Invalid or expired code.')},
            }, status=status.HTTP_400_BAD_REQUEST)

        if purpose == 'verify_email':
            user.is_email_verified = True
            user.save(update_fields=['is_email_verified', 'updated_at'])
            return Response({
                'success': True,
                'message': _('Email verified successfully!'),
                'data': {'verified': True, 'user': UserSerializer(user).data},
            })

        if purpose == 'password_reset':
            reset_token = secrets.token_urlsafe(32)
            cache.set(f"password_reset_{reset_token}", user.email, timeout=600)
            return Response({
                'success': True,
                'message': _('Code verified. You can now set a new password.'),
                'data': {'reset_token': reset_token, 'expires_in': 600},
            })

        # purpose == 'login_otp'
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        ip = x_forwarded_for.split(',')[0].strip() if x_forwarded_for else request.META.get('REMOTE_ADDR')
        user.last_login_ip = ip
        if not user.is_email_verified:
            user.is_email_verified = True
            user.save(update_fields=['last_login_ip', 'is_email_verified', 'updated_at'])
        else:
            user.save(update_fields=['last_login_ip', 'updated_at'])

        refresh = RefreshToken.for_user(user)
        return Response({
            'success': True,
            'message': _('Signed in successfully!'),
            'data': {
                'user': UserSerializer(user).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            },
        })

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def delete_account(self, request):
        """Legacy endpoint disabled — accounts are removed only after survey + admin audit."""
        return Response({
            'success': False,
            'error': {
                'code': 'deletion_survey_required',
                'message': _('Account deletion requires submitting the exit survey for auditing team review.'),
            },
        }, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=['get', 'post'], permission_classes=[permissions.IsAuthenticated])
    def deletion_request(self, request):
        """View latest deletion request status or submit a new exit-survey deletion request."""
        from .models import AccountDeletionRequest

        if request.method == 'GET':
            latest = AccountDeletionRequest.objects.filter(user=request.user).order_by('-created_at').first()
            return Response({
                'success': True,
                'data': AccountDeletionRequestSerializer(latest).data if latest else None,
            })

        # Prevent duplicate pending requests
        existing = AccountDeletionRequest.objects.filter(
            user=request.user,
            status=AccountDeletionRequest.Status.PENDING,
        ).first()
        if existing:
            return Response({
                'success': False,
                'error': {
                    'code': 'request_already_pending',
                    'message': _('Your account deletion request is already pending review. Our auditing team will contact you soon.'),
                },
                'data': AccountDeletionRequestSerializer(existing).data,
            }, status=status.HTTP_409_CONFLICT)

        serializer = AccountDeletionRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = serializer.save(
            user=request.user,
            user_email=request.user.email,
            user_full_name=request.user.get_full_name() or request.user.email.split('@')[0],
            user_phone=request.user.phone or '',
            status=AccountDeletionRequest.Status.PENDING,
        )
        return Response({
            'success': True,
            'message': _('Your account deletion request has been submitted. Our auditing team will contact you before any action is taken.'),
            'data': AccountDeletionRequestSerializer(record).data,
        }, status=status.HTTP_201_CREATED)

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
    def social_firebase(self, request):
        """Verify a Firebase ID token (Google or Email/Password) and issue platform JWTs."""
        from .firebase_auth import verify_firebase_id_token

        serializer = FirebaseAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        id_token = serializer.validated_data['id_token']

        try:
            claims = verify_firebase_id_token(id_token)
        except RuntimeError as exc:
            return Response({
                'success': False,
                'error': {'code': 'firebase_not_configured', 'message': str(exc)},
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception:
            return Response({
                'success': False,
                'error': {'code': 'invalid_token', 'message': _('Invalid or expired sign-in token.')},
            }, status=status.HTTP_401_UNAUTHORIZED)

        email = (claims.get('email') or '').strip().lower()
        email_verified = bool(claims.get('email_verified'))
        provider = ((claims.get('firebase') or {}).get('sign_in_provider') or '').strip().lower()

        if not email:
            return Response({
                'success': False,
                'error': {'code': 'email_required', 'message': _('A valid email address is required.')},
            }, status=status.HTTP_400_BAD_REQUEST)

        existing_user = User.objects.filter(email__iexact=email).first()

        # Google logins must have a verified email.
        # Password logins are allowed if Firebase marks email_verified=True OR if the user
        # already verified their email via our pre-registration Resend OTP.
        if not email_verified:
            if provider == 'password' and existing_user and existing_user.is_email_verified:
                pass
            else:
                return Response({
                    'success': False,
                    'error': {'code': 'email_not_verified', 'message': _('A verified email address is required.')},
                }, status=status.HTTP_400_BAD_REQUEST)

        full_name = (claims.get('name') or '').strip()
        parts = full_name.split(None, 1) if full_name else []
        first_name = parts[0] if len(parts) >= 1 else email.split('@')[0]
        last_name = parts[1] if len(parts) == 2 else ''

        if existing_user:
            user = existing_user
            created = False
        else:
            user = User.objects.create_user(
                email=email,
                first_name=first_name[:150],
                last_name=last_name[:150],
                role=User.Role.STUDENT,
                is_email_verified=True,
            )
            created = True

        if created:
            user.set_unusable_password()
            user.save(update_fields=['password'])
        elif not user.is_active:
            return Response({
                'success': False,
                'error': {'code': 'account_disabled', 'message': _('This account has been deactivated.')},
            }, status=status.HTTP_403_FORBIDDEN)
        elif email_verified and not user.is_email_verified:
            user.is_email_verified = True
            user.save(update_fields=['is_email_verified', 'updated_at'])

        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        user.last_login_ip = x_forwarded_for.split(',')[0].strip() if x_forwarded_for else request.META.get('REMOTE_ADDR')
        user.save(update_fields=['last_login_ip', 'updated_at'])

        refresh = RefreshToken.for_user(user)
        message = _('Signed in with Google!') if provider == 'google.com' else _('Welcome back!')
        return Response({
            'success': True,
            'message': message,
            'data': {
                'user': UserSerializer(user).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
            },
        })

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
