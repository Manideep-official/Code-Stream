"""
URLs for Users app.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    CustomTokenObtainPairView,
    CustomTokenRefreshView,
    AuthViewSet,
    UserViewSet,
)

# Router for ViewSets
router = DefaultRouter()
router.register(r'auth', AuthViewSet, basename='auth')
router.register(r'users', UserViewSet, basename='user')

urlpatterns = [
    # JWT Token endpoints
    path('token/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', CustomTokenRefreshView.as_view(), name='token_refresh'),
    
    # Auth endpoints aliases (supports both /auth/register/ and /auth/auth/register/)
    path('register/', AuthViewSet.as_view({'post': 'register'}), name='register_alias'),
    path('logout/', AuthViewSet.as_view({'post': 'logout'}), name='logout_alias'),
    path('change_password/', AuthViewSet.as_view({'post': 'change_password'}), name='change_password_alias'),
    path('request_password_reset/', AuthViewSet.as_view({'post': 'request_password_reset'}), name='request_password_reset_alias'),
    path('confirm_password_reset/', AuthViewSet.as_view({'post': 'confirm_password_reset'}), name='confirm_password_reset_alias'),
    path('verify_email/', AuthViewSet.as_view({'post': 'verify_email'}), name='verify_email_alias'),
    path('resend_verification/', AuthViewSet.as_view({'post': 'resend_verification'}), name='resend_verification_alias'),
    path('otp/send/', AuthViewSet.as_view({'post': 'otp_send'}), name='otp_send'),
    path('otp/verify/', AuthViewSet.as_view({'post': 'otp_verify'}), name='otp_verify'),
    path('delete_account/', AuthViewSet.as_view({'post': 'delete_account'}), name='delete_account_alias'),
    path('deletion-request/', AuthViewSet.as_view({'get': 'deletion_request', 'post': 'deletion_request'}), name='deletion_request_alias'),
    path('dev-outbox/', AuthViewSet.as_view({'get': 'dev_outbox', 'delete': 'clear_dev_outbox'}), name='dev_outbox'),
    path('social/firebase/', AuthViewSet.as_view({'post': 'social_firebase'}), name='social_firebase'),
    path('social/complete/', AuthViewSet.as_view({'post': 'social_complete'}), name='social_complete'),
    path('social/<str:provider>/', AuthViewSet.as_view({'get': 'social_redirect'}), name='social_redirect'),
    
    # ViewSet routes
    path('', include(router.urls)),
]