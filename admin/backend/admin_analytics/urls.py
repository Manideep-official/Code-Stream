"""
URL routes for the private 2FA-protected admin analytics API.
Frontend lives separately in `admin/frontend/` (React + Bootstrap 5.3).
"""

from django.urls import path

from . import views

urlpatterns = [
    path('auth/request-otp/', views.request_2fa_otp, name='private_analytics_request_otp'),
    path('auth/verify-otp/', views.verify_2fa_otp, name='private_analytics_verify_otp'),
    path('auth/logout/', views.logout_2fa_session, name='private_analytics_logout'),
    path('auth/status/', views.session_status, name='private_analytics_status'),
    path('overview/', views.analytics_overview, name='private_analytics_overview'),
    path('members/', views.analytics_members, name='private_analytics_members'),
    path('export/excel/', views.analytics_export_excel, name='private_analytics_export_excel'),
]
