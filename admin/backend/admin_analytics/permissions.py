"""
DRF permission guard strictly requiring a verified 2FA private analytics session
bound to the single authorized Gmail address.
"""

from rest_framework import permissions

from .auth import extract_session_token, get_analytics_session


class IsPrivateAnalyticsOwner(permissions.BasePermission):
    message = 'Private analytics 2FA verification required.'

    def has_permission(self, request, view):
        token = extract_session_token(request)
        session = get_analytics_session(token)
        if not session:
            return False
        request.analytics_session = session
        return True
