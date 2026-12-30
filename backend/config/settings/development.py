"""
Development settings for CodeStream project.
"""

import socket
import sys
from .base import *

DEBUG = True
TESTING = 'pytest' in sys.modules or 'test' in sys.argv

# Development specific apps (safely load debug_toolbar if available and not testing)
if not TESTING:
    try:
        import debug_toolbar  # noqa: F401
        INSTALLED_APPS += [
            'debug_toolbar',
        ]
        MIDDLEWARE = [
            'debug_toolbar.middleware.DebugToolbarMiddleware',
        ] + MIDDLEWARE
    except ImportError:
        pass

INTERNAL_IPS = [
    '127.0.0.1',
    'localhost',
    '0.0.0.0',
]

# Django Debug Toolbar (never inject into private analytics HTML dashboard)
DEBUG_TOOLBAR_CONFIG = {
    'SHOW_TOOLBAR_CALLBACK': (
        lambda request: DEBUG
        and not TESTING
        and not request.path.startswith('/api/v1/private-analytics/')
    ),
}

# Email backend for development (reads EMAIL_BACKEND from .env; falls back to console)
EMAIL_BACKEND = env('EMAIL_BACKEND', default='django.core.mail.backends.console.EmailBackend')
FRONTEND_URL = env('FRONTEND_URL', default='http://localhost:5173')
LOCAL_MODE = env.bool('LOCAL_MODE', default=True)

# CORS & CSRF for development (including local Wi-Fi LAN devices)
CORS_ALLOW_ALL_ORIGINS = True
ALLOWED_HOSTS = ['*']


def _detect_lan_csrf_origins() -> list[str]:
    hosts = {'localhost', '127.0.0.1'}
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(('8.8.8.8', 80))
            hosts.add(sock.getsockname()[0])
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            addr = info[4][0]
            if addr and not addr.startswith('127.'):
                hosts.add(addr)
    except OSError:
        pass
    ports = (3000, 3001, 5173, 8000)
    return [f'http://{host}:{port}' for host in sorted(hosts) for port in ports]


CSRF_TRUSTED_ORIGINS = list(dict.fromkeys([
    *CSRF_TRUSTED_ORIGINS,
    *_detect_lan_csrf_origins(),
]))

# Database: Support SQLite for testing/development without requiring PostgreSQL running
USE_SQLITE = env.bool('USE_SQLITE', default=True)
if USE_SQLITE or 'sqlite' in env('DATABASE_URL', default=''):
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

# Cache & Session: Use local memory cache & DB sessions for testing if Redis is not running
USE_LOCAL_CACHE = env.bool('USE_LOCAL_CACHE', default=True)
if USE_LOCAL_CACHE:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
            'LOCATION': 'codestream-local-testing-cache',
        }
    }
    SESSION_ENGINE = 'django.contrib.sessions.backends.db'

# Celery: Execute tasks eagerly (in-memory) for development & testing without crashing HTTP requests on retries
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = False
CELERY_BROKER_URL = 'memory://'
CELERY_RESULT_BACKEND = 'cache+memory://'

# Disable rate limiting in development
RATELIMIT_ENABLE = False

# Logging - more verbose in development
LOGGING['loggers']['django.db.backends'] = {
    'handlers': ['console'],
    'level': 'DEBUG',
    'propagate': False,
}