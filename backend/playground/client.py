"""
Pooled HTTP client for the isolated CompileBox sandbox EC2 instance.
Keeps COMPILEBOX_API_KEY and the private VPC IP strictly server-side.
"""

import logging
import requests
from requests.adapters import HTTPAdapter
from django.conf import settings

logger = logging.getLogger(__name__)

_session = requests.Session()
_adapter = HTTPAdapter(pool_connections=32, pool_maxsize=128, max_retries=1)
_session.mount('http://', _adapter)
_session.mount('https://', _adapter)


def get_sandbox_config() -> tuple[str, str, int]:
    base_url = (getattr(settings, 'COMPILEBOX_URL', '') or '').strip().rstrip('/')
    api_key = (getattr(settings, 'COMPILEBOX_API_KEY', '') or '').strip()
    timeout_s = int(getattr(settings, 'COMPILEBOX_TIMEOUT_SECONDS', 20) or 20)
    return base_url, api_key, timeout_s


def is_sandbox_configured() -> bool:
    base_url, _, _ = get_sandbox_config()
    return bool(base_url)


def _headers(api_key: str) -> dict[str, str]:
    headers = {'Content-Type': 'application/json'}
    if api_key:
        headers['X-API-Key'] = api_key
    return headers


def check_health() -> tuple[bool, dict]:
    base_url, api_key, _ = get_sandbox_config()
    if not base_url:
        return False, {'configured': False, 'status': 'unconfigured'}
    try:
        resp = _session.get(f'{base_url}/api/v1/health', headers=_headers(api_key), timeout=4)
        if resp.ok:
            data = resp.json() if resp.content else {}
            return True, {'configured': True, 'status': 'healthy', 'backend': data.get('backend')}
        return False, {'configured': True, 'status': 'degraded'}
    except requests.RequestException as exc:
        logger.warning('CompileBox health check failed: %s', exc)
        return False, {'configured': True, 'status': 'unreachable'}


def list_languages() -> tuple[bool, list[dict]]:
    base_url, api_key, _ = get_sandbox_config()
    if not base_url:
        return False, []
    try:
        resp = _session.get(
            f'{base_url}/api/v1/languages',
            params={'available': 'true'},
            headers=_headers(api_key),
            timeout=5,
        )
        if not resp.ok:
            return False, []
        body = resp.json()
        items = body.get('languages') or body.get('data') or (body if isinstance(body, list) else [])
        return True, items
    except (requests.RequestException, ValueError) as exc:
        logger.warning('CompileBox list_languages failed: %s', exc)
        return False, []


def execute_code(
    language: str,
    code: str,
    stdin: str = '',
    timeout_ms: int = 3000,
) -> tuple[int, dict]:
    base_url, api_key, req_timeout = get_sandbox_config()
    if not base_url:
        return 503, {
            'success': False,
            'error': {
                'code': 'sandbox_unconfigured',
                'message': 'Code execution sandbox is not configured yet.',
            },
        }

    payload = {
        'code': code,
        'stdin': stdin,
        'timeout_ms': timeout_ms,
    }
    try:
        resp = _session.post(
            f'{base_url}/api/v1/run/{language}',
            json=payload,
            headers=_headers(api_key),
            timeout=req_timeout,
        )
        data = resp.json() if resp.content else {}
        return resp.status_code, data
    except requests.Timeout:
        return 504, {
            'success': False,
            'error': {
                'code': 'sandbox_timeout',
                'message': 'Execution timed out waiting for the sandbox server.',
            },
        }
    except (requests.RequestException, ValueError) as exc:
        logger.warning('CompileBox execution request failed: %s', exc)
        return 503, {
            'success': False,
            'error': {
                'code': 'sandbox_unavailable',
                'message': 'Code execution sandbox is temporarily unavailable.',
            },
        }
