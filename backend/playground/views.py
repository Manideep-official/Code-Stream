"""
Authenticated Django gateway endpoints proxying to the isolated CompileBox EC2.
"""

import re
from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from .client import check_health, execute_code, list_languages

LANGUAGE_RE = re.compile(r'^[a-z0-9_+#-]{1,20}$')
MAX_CODE_BYTES = 65536
MAX_STDIN_BYTES = 65536
MAX_TIMEOUT_MS = 5000

FALLBACK_LANGUAGES = [
    {'id': 'python', 'name': 'Python 3', 'category': 'General'},
    {'id': 'javascript', 'name': 'JavaScript (Node)', 'category': 'Web'},
    {'id': 'typescript', 'name': 'TypeScript', 'category': 'Web'},
    {'id': 'c', 'name': 'C (GCC)', 'category': 'Systems'},
    {'id': 'cpp', 'name': 'C++ (G++)', 'category': 'Systems'},
    {'id': 'java', 'name': 'Java', 'category': 'General'},
    {'id': 'go', 'name': 'Go', 'category': 'Systems'},
    {'id': 'rust', 'name': 'Rust', 'category': 'Systems'},
    {'id': 'sql', 'name': 'SQL (SQLite)', 'category': 'Database'},
    {'id': 'bash', 'name': 'Bash', 'category': 'Scripting'},
]


class PlaygroundRateThrottle(ScopedRateThrottle):
    scope = 'playground'


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def playground_health(request):
    """Report whether the isolated code execution sandbox is connected."""
    ok, info = check_health()
    return Response({'success': ok, 'data': info}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def playground_languages(request):
    """Return available languages from CompileBox, or a starter catalog if disconnected."""
    live, items = list_languages()
    if live and items:
        return Response({'success': True, 'data': {'live': True, 'languages': items}})
    return Response({'success': True, 'data': {'live': False, 'languages': FALLBACK_LANGUAGES}})


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([PlaygroundRateThrottle])
def playground_run(request):
    """Validate and forward a student's code snippet to the isolated CompileBox instance."""
    language = str(request.data.get('language') or '').strip().lower()
    code = request.data.get('code')
    stdin = request.data.get('stdin') or ''
    raw_timeout = request.data.get('timeout_ms', 3000)

    if not LANGUAGE_RE.match(language):
        return Response(
            {
                'success': False,
                'error': {'code': 'invalid_language', 'message': 'Select a valid programming language.'},
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not isinstance(code, str) or not code.strip():
        return Response(
            {
                'success': False,
                'error': {'code': 'empty_code', 'message': 'Write some code before running.'},
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    if len(code.encode('utf-8')) > MAX_CODE_BYTES:
        return Response(
            {
                'success': False,
                'error': {'code': 'code_too_large', 'message': 'Code exceeds the 64 KB limit.'},
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not isinstance(stdin, str) or len(stdin.encode('utf-8')) > MAX_STDIN_BYTES:
        return Response(
            {
                'success': False,
                'error': {'code': 'stdin_too_large', 'message': 'Standard input exceeds the 64 KB limit.'},
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        timeout_ms = max(500, min(int(raw_timeout), MAX_TIMEOUT_MS))
    except (TypeError, ValueError):
        timeout_ms = 3000

    http_status, data = execute_code(language=language, code=code, stdin=stdin, timeout_ms=timeout_ms)
    if http_status >= 400:
        err_msg = (
            data.get('error', {}).get('message')
            if isinstance(data.get('error'), dict)
            else data.get('error') or data.get('message') or 'Code execution failed.'
        )
        return Response(
            {
                'success': False,
                'error': {
                    'code': data.get('error', {}).get('code', 'execution_error') if isinstance(data.get('error'), dict) else 'execution_error',
                    'message': err_msg,
                },
            },
            status=http_status,
        )

    return Response({'success': True, 'data': data}, status=status.HTTP_200_OK)
