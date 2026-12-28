"""
Development settings for CodeStream project.
"""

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

# Django Debug Toolbar
DEBUG_TOOLBAR_CONFIG = {
    'SHOW_TOOLBAR_CALLBACK': lambda request: DEBUG and not TESTING,
}

# Email backend for development (reads EMAIL_BACKEND from .env; falls back to console)
EMAIL_BACKEND = env('EMAIL_BACKEND', default='django.core.mail.backends.console.EmailBackend')
FRONTEND_URL = env('FRONTEND_URL', default='http://localhost:5173')
LOCAL_MODE = env.bool('LOCAL_MODE', default=True)

# CORS for development
CORS_ALLOW_ALL_ORIGINS = True
ALLOWED_HOSTS = ['*']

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