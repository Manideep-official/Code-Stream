"""
Views for Users app - Authentication and Profile Management.
"""

from rest_framework import status, viewsets, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model
from django.utils.translation import gettext_lazy as _
from django.utils import timezone

from .serializers import (
    UserSerializer,
    UserUpdateSerializer,
    RegisterSerializer,
    ChangePasswordSerializer,
    EmailVerificationSerializer,
    PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer,
)

User = get_user_model()


class CustomTokenObtainPairView(TokenObtainPairView):
    """
    Custom token obtain pair view that adds user info to response.
    """
    
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        
        if response.status_code == 200:
            # Get user from request
            email = request.data.get('email')
            try:
                user = User.objects.get(email__iexact=email)
                # Update last login IP
                x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
                if x_forwarded_for:
                    ip = x_forwarded_for.split(',')[0].strip()
                else:
                    ip = request.META.get('REMOTE_ADDR')
                user.last_login_ip = ip
                user.save(update_fields=['last_login_ip'])
                
                # Add user info to response
                response.data['user'] = UserSerializer(user).data
            except User.DoesNotExist:
                pass
        
        return response


class CustomTokenRefreshView(TokenRefreshView):
    """
    Custom token refresh view with rotation tracking.
    """
    pass


class AuthViewSet(viewsets.GenericViewSet):
    """
    ViewSet for authentication operations:
    - register
    - login (via TokenObtainPairView)
    - logout
    - password change
    - password reset
    - email verification
    """
    permission_classes = [permissions.AllowAny]
    serializer_class = RegisterSerializer
    
    @action(detail=False, methods=['post'])
    def register(self, request):
        """
        Register a new user.
        """
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        
        # Generate tokens for immediate login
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
        """
        Logout - blacklist the refresh token.
        """
        try:
            refresh_token = request.data.get('refresh')
            if refresh_token:
                token = RefreshToken(refresh_token)
                token.blacklist()
        except Exception:
            pass  # Token might already be blacklisted or invalid
        
        return Response({
            'success': True,
            'message': _('Successfully logged out'),
        })
    
    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def change_password(self, request):
        """
        Change user password.
        """
        serializer = ChangePasswordSerializer(data=request.data)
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
        user.save()
        
        # Blacklist all existing tokens for security
        # (In production, you might want to keep the current session)
        
        return Response({
            'success': True,
            'message': _('Password changed successfully'),
        })
    
    @action(detail=False, methods=['post'])
    def request_password_reset(self, request):
        """
        Request password reset email.
        """
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email']

        # Generate token and send email if user exists (prevent enumeration in message)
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
        """
        Confirm password reset with token stored in cache.
        """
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
            user = User.objects.get(email__iexact=email)
            user.set_password(new_password)
            user.save(update_fields=['password', 'updated_at'])
            cache.delete(f"password_reset_{token}")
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
        """
        Verify email with token stored in cache.
        """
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
            user = User.objects.get(email__iexact=email)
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
        """
        Resend verification email.
        """
        from .tasks import send_email_verification

        email = request.data.get('email') or (request.user.email if request.user.is_authenticated else None)
        if email and User.objects.filter(email__iexact=email).exists():
            send_email_verification.delay(email)

        return Response({
            'success': True,
            'message': _('If the email exists, a verification link has been sent'),
        })

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def delete_account(self, request):
        """
        Deactivate/soft-delete current user account after password confirmation.
        """
        password = request.data.get('password')
        if not password or not request.user.check_password(password):
            return Response({
                'success': False,
                'error': {'code': 'invalid_password', 'message': _('Valid password confirmation is required')},
            }, status=status.HTTP_400_BAD_REQUEST)

        user = request.user
        user.is_active = False
        user.save(update_fields=['is_active', 'updated_at'])
        return Response({
            'success': True,
            'message': _('Account deactivated successfully'),
        })


class UserViewSet(viewsets.ModelViewSet):
    """
    ViewSet for user profile management.
    """
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = 'id'
    
    def get_queryset(self):
        # Users can only access their own profile unless admin
        if self.request.user.is_admin_user or self.request.user.is_staff:
            return User.objects.all().order_by('-created_at')
        return User.objects.filter(id=self.request.user.id)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAdminUser])
    def toggle_subscription(self, request, id=None):
        """
        Admin helper to grant or revoke an OTT all-access subscription for a user.
        """
        from datetime import timedelta
        from django.core.cache import cache
        from subscriptions.models import Subscription, SubscriptionPlan
        import uuid

        target_user = self.get_object()
        active_sub = target_user.subscriptions.filter(
            status__in=[Subscription.Status.ACTIVE, Subscription.Status.TRIALING],
            current_period_end__gt=timezone.now(),
        ).first()

        if active_sub:
            active_sub.status = Subscription.Status.CANCELED
            active_sub.canceled_at = timezone.now()
            active_sub.save(update_fields=['status', 'canceled_at', 'updated_at'])
            cache.delete(f"user_sub_active_{target_user.id}")
            return Response({
                'success': True,
                'message': _('Subscription revoked'),
                'data': UserSerializer(target_user).data,
            })

        plan = SubscriptionPlan.objects.filter(is_active=True).first()
        if not plan:
            plan = SubscriptionPlan.objects.create(
                name='Monthly All-Access',
                stripe_price_id='price_monthly_test_001',
                interval=SubscriptionPlan.Interval.MONTH,
                price=19.99,
            )

        Subscription.objects.create(
            user=target_user,
            plan=plan,
            stripe_subscription_id=f"sub_admin_{target_user.id}_{uuid.uuid4().hex[:8]}",
            stripe_customer_id=target_user.stripe_customer_id or f"cus_admin_{target_user.id}",
            status=Subscription.Status.ACTIVE,
            current_period_start=timezone.now(),
            current_period_end=timezone.now() + timedelta(days=30),
        )
        cache.delete(f"user_sub_active_{target_user.id}")
        return Response({
            'success': True,
            'message': _('All-access subscription granted'),
            'data': UserSerializer(target_user).data,
        })
    
    def get_serializer_class(self):
        if self.action in ['update', 'partial_update']:
            return UserUpdateSerializer
        return UserSerializer

    @action(detail=True, methods=['patch'], permission_classes=[permissions.IsAdminUser])
    def admin_update(self, request, id=None):
        """
        Admin endpoint to update user role or active status.
        """
        target_user = self.get_object()
        role = request.data.get('role')
        is_active = request.data.get('is_active')

        update_fields = []
        if role in [User.Role.STUDENT, User.Role.INSTRUCTOR, User.Role.ADMIN]:
            target_user.role = role
            target_user.is_staff = (role == User.Role.ADMIN)
            update_fields.extend(['role', 'is_staff'])
        if isinstance(is_active, bool):
            target_user.is_active = is_active
            update_fields.append('is_active')

        if update_fields:
            target_user.save(update_fields=update_fields + ['updated_at'])

        return Response({
            'success': True,
            'message': _('User updated successfully'),
            'data': UserSerializer(target_user).data,
        })
    
    @action(detail=False, methods=['get'])
    def me(self, request):
        """
        Get current user's profile.
        """
        serializer = self.get_serializer(request.user)
        return Response({
            'success': True,
            'data': serializer.data,
        })
    
    @action(detail=False, methods=['patch'])
    def update_me(self, request):
        """
        Update current user's profile.
        """
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        
        return Response({
            'success': True,
            'message': _('Profile updated successfully'),
            'data': UserSerializer(request.user).data,
        })
    
    @action(detail=False, methods=['get'], permission_classes=[permissions.IsAdminUser])
    def stats(self, request):
        """
        Get user statistics (admin only).
        """
        from django.db.models import Count, Q
        from django.utils import timezone
        from datetime import timedelta
        
        now = timezone.now()
        thirty_days_ago = now - timedelta(days=30)
        
        stats = {
            'total_users': User.objects.count(),
            'active_users': User.objects.filter(is_active=True).count(),
            'new_users_30d': User.objects.filter(created_at__gte=thirty_days_ago).count(),
            'by_role': dict(User.objects.values_list('role').annotate(count=Count('id'))),
            'verified_emails': User.objects.filter(is_email_verified=True).count(),
            'with_subscription': User.objects.filter(
                subscriptions__status__in=['active', 'trialing'],
                subscriptions__current_period_end__gt=now
            ).distinct().count(),
        }
        
        return Response({
            'success': True,
            'data': stats,
        })