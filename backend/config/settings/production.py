"""
Production settings for CodeStream project.
"""

from .base import *

DEBUG = False

# Security
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000  # 1 year
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
CSRF_COOKIE_HTTPONLY = True
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

# CORS - strict in production
CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = env('CORS_ALLOWED_ORIGINS')

# Allowed hosts - strict in production
ALLOWED_HOSTS = env('ALLOWED_HOSTS')

# Rate limiting enabled
RATELIMIT_ENABLE = True

# Database connection pooling
DATABASES['default']['CONN_MAX_AGE'] = 60

# Cache
CACHES['default']['OPTIONS']['IGNORE_EXCEPTIONS'] = True

# Email - production backend
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'

# Static files
STATICFILES_STORAGE = 'django.contrib.staticfiles.storage.StaticFilesStorage'

# Logging - production level
LOGGING['handlers']['console']['level'] = 'WARNING'
LOGGING['root']['level'] = 'WARNING'
LOGGING['loggers']['django']['level'] = 'WARNING'
LOGGING['loggers']['subscriptions']['level'] = 'INFO'

# Sentry is already configured in base.py