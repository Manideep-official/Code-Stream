"""
Private admin analytics views (excluded from public OpenAPI schema).
Access is strictly restricted to single-Gmail 2FA (`kallamadhu10@gmail.com`).
"""

from django.conf import settings
from django.http import HttpResponse
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from .auth import (
    ANALYTICS_COOLDOWN_SECONDS,
    ANALYTICS_COOKIE_NAME,
    check_rate_limit,
    clear_admin_otp,
    create_analytics_session,
    extract_session_token,
    get_analytics_session,
    is_authorized_admin_email,
    issue_admin_otp,
    revoke_analytics_session,
    send_admin_otp_email,
    verify_admin_otp,
)
from .permissions import IsPrivateAnalyticsOwner
from .services import (
    approve_deletion_request,
    get_private_analytics_overview,
    list_deletion_requests,
    list_members,
    reject_deletion_request,
)


class AnalyticsAuthThrottle(ScopedRateThrottle):
    scope = 'auth'


def _client_ip(request) -> str:
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR') or ''


@extend_schema(exclude=True)
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([AnalyticsAuthThrottle])
def request_2fa_otp(request):
    """Issue a 6-digit 2FA code exclusively to the authorized owner Gmail."""
    email = (request.data.get('email') or '').strip().lower()
    if not is_authorized_admin_email(email):
        return Response({
            'success': False,
            'error': {'code': 'forbidden', 'message': 'Access denied.'},
        }, status=status.HTTP_403_FORBIDDEN)

    allowed, retry_after, reason = check_rate_limit(email)
    if not allowed:
        return Response({
            'success': False,
            'error': {'code': 'rate_limited', 'message': reason, 'retry_after': retry_after},
        }, status=status.HTTP_429_TOO_MANY_REQUESTS)

    otp, ttl = issue_admin_otp(email)
    if not send_admin_otp_email(email, otp, ttl):
        clear_admin_otp(email)
        return Response({
            'success': False,
            'error': {'code': 'email_send_failed', 'message': 'Unable to send 2FA code right now. Please retry.'},
        }, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    return Response({
        'success': True,
        'message': 'A 6-digit 2FA code has been sent to the authorized admin email.',
        'data': {'expires_in': ttl, 'cooldown_seconds': ANALYTICS_COOLDOWN_SECONDS},
    })


@extend_schema(exclude=True)
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([AnalyticsAuthThrottle])
def verify_2fa_otp(request):
    """Verify the 6-digit 2FA code and issue a private 30-minute analytics session."""
    email = (request.data.get('email') or '').strip().lower()
    otp = str(request.data.get('otp') or '').strip()

    if not is_authorized_admin_email(email):
        return Response({
            'success': False,
            'error': {'code': 'forbidden', 'message': 'Access denied.'},
        }, status=status.HTTP_403_FORBIDDEN)

    if not otp.isdigit() or len(otp) != 6:
        return Response({
            'success': False,
            'error': {'code': 'invalid_otp', 'message': 'Enter a valid 6-digit numeric code.'},
        }, status=status.HTTP_400_BAD_REQUEST)

    is_valid, status_code, remaining = verify_admin_otp(email, otp)
    if not is_valid:
        if status_code == 'expired':
            msg = 'This 2FA code has expired or was never requested.'
        elif status_code == 'max_attempts':
            msg = 'Too many incorrect attempts. Request a new 2FA code.'
        else:
            msg = f'Invalid 2FA code. {remaining} attempt(s) remaining.'
        return Response({
            'success': False,
            'error': {'code': status_code, 'message': msg, 'remaining_attempts': remaining},
        }, status=status.HTTP_400_BAD_REQUEST)

    session_token, ttl = create_analytics_session(email, ip_address=_client_ip(request))
    response = Response({
        'success': True,
        'message': '2FA verified. Private analytics access granted.',
        'data': {
            'session_token': session_token,
            'email': email,
            'expires_in': ttl,
        },
    })
    response.set_cookie(
        key=ANALYTICS_COOKIE_NAME,
        value=session_token,
        max_age=ttl,
        httponly=True,
        samesite='Lax',
        secure=not getattr(settings, 'DEBUG', False),
        path='/api/v1/private-analytics/',
    )
    return response


@extend_schema(exclude=True)
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def logout_2fa_session(request):
    """Revoke the current private analytics session token and clear its cookie."""
    token = extract_session_token(request)
    revoke_analytics_session(token)
    response = Response({'success': True, 'message': 'Private analytics session revoked.'})
    response.delete_cookie(ANALYTICS_COOKIE_NAME, path='/api/v1/private-analytics/')
    return response


@extend_schema(exclude=True)
@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def session_status(request):
    """Check whether the caller holds an active private analytics 2FA session."""
    token = extract_session_token(request)
    session = get_analytics_session(token)
    if not session:
        return Response({'success': False, 'authenticated': False}, status=status.HTTP_401_UNAUTHORIZED)
    return Response({
        'success': True,
        'authenticated': True,
        'data': {
            'email': session['email'],
            'created_at': session['created_at'],
        },
    })


@extend_schema(exclude=True)
@api_view(['GET'])
@permission_classes([IsPrivateAnalyticsOwner])
def analytics_overview(request):
    """Full private platform analytics (students, active/inactive members, revenue, courses)."""
    data = get_private_analytics_overview()
    return Response({'success': True, 'data': data})


@extend_schema(exclude=True)
@api_view(['GET'])
@permission_classes([IsPrivateAnalyticsOwner])
def analytics_members(request):
    """Paginated student/member directory filterable by membership status and search query."""
    status_filter = (request.query_params.get('status') or 'all').strip().lower()
    search = request.query_params.get('search') or ''
    try:
        page = int(request.query_params.get('page', 1))
    except (TypeError, ValueError):
        page = 1
    try:
        page_size = int(request.query_params.get('page_size', 25))
    except (TypeError, ValueError):
        page_size = 25

    data = list_members(status_filter=status_filter, search=search, page=page, page_size=page_size)
    return Response({'success': True, 'data': data})


@extend_schema(exclude=True)
@api_view(['GET'])
@permission_classes([IsPrivateAnalyticsOwner])
def analytics_export_excel(request):
    """Download a formatted multi-sheet Excel (.xlsx) analytics workbook."""
    from .exports import build_analytics_excel

    status_filter = (request.query_params.get('status') or 'all').strip().lower()
    search = request.query_params.get('search') or ''
    buffer, filename = build_analytics_excel(status_filter=status_filter, search=search)

    response = HttpResponse(
        buffer.getvalue(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


@extend_schema(exclude=True)
@api_view(['GET'])
@permission_classes([IsPrivateAnalyticsOwner])
def analytics_deletion_requests(request):
    """List pending deletion survey requests, deleted accounts, and rejected requests."""
    return Response({'success': True, 'data': list_deletion_requests()})


@extend_schema(exclude=True)
@api_view(['POST'])
@permission_classes([IsPrivateAnalyticsOwner])
def analytics_approve_deletion(request, request_id: int):
    """Approve a pending account deletion request and remove the account from active users/login."""
    session = get_analytics_session(extract_session_token(request))
    admin_email = (session or {}).get('email', '')
    admin_notes = str(request.data.get('admin_notes') or '')
    ok, payload = approve_deletion_request(request_id, admin_email=admin_email, admin_notes=admin_notes)
    if not ok:
        if payload == 'not_found':
            return Response(
                {'success': False, 'error': {'code': 'not_found', 'message': 'Deletion request not found.'}},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(
            {'success': False, 'error': {'code': 'already_reviewed', 'message': 'This request has already been reviewed.'}},
            status=status.HTTP_409_CONFLICT,
        )
    return Response({'success': True, 'message': 'Account deletion approved and user removed from active access.', 'data': payload})


@extend_schema(exclude=True)
@api_view(['POST'])
@permission_classes([IsPrivateAnalyticsOwner])
def analytics_reject_deletion(request, request_id: int):
    """Reject a pending account deletion request and keep the user account active."""
    session = get_analytics_session(extract_session_token(request))
    admin_email = (session or {}).get('email', '')
    admin_notes = str(request.data.get('admin_notes') or '')
    ok, payload = reject_deletion_request(request_id, admin_email=admin_email, admin_notes=admin_notes)
    if not ok:
        if payload == 'not_found':
            return Response(
                {'success': False, 'error': {'code': 'not_found', 'message': 'Deletion request not found.'}},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(
            {'success': False, 'error': {'code': 'already_reviewed', 'message': 'This request has already been reviewed.'}},
            status=status.HTTP_409_CONFLICT,
        )
    return Response({'success': True, 'message': 'Deletion request rejected; account remains active.', 'data': payload})
