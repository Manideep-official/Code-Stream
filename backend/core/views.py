"""
Health check views for CodeStream.
"""

from django.http import JsonResponse
from django.db import connection
from django.core.cache import cache


def health_check(request):
    """
    Basic health check endpoint.
    Returns 200 if the service is running.
    """
    return JsonResponse({
        'status': 'healthy',
        'service': 'codestream-api',
        'version': '1.0.0',
    })


def readiness_check(request):
    """
    Readiness check endpoint.
    Returns 200 if the service is ready to accept traffic (DB, cache connected).
    """
    checks = {
        'database': False,
        'cache': False,
    }
    
    # Check database
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        checks['database'] = True
    except Exception:
        pass
    
    # Check cache
    try:
        cache.set('health_check', 'ok', 10)
        if cache.get('health_check') == 'ok':
            checks['cache'] = True
    except Exception:
        pass
    
    all_healthy = all(checks.values())
    
    return JsonResponse({
        'status': 'ready' if all_healthy else 'not_ready',
        'checks': checks,
    }, status=200 if all_healthy else 503)