"""
Firebase ID token verification helper for Google Sign-In.
"""

import json
import logging
from django.conf import settings

logger = logging.getLogger(__name__)

_firebase_app = None


def is_firebase_configured() -> bool:
    return bool(getattr(settings, 'FIREBASE_PROJECT_ID', '').strip())


def _get_firebase_app():
    global _firebase_app
    if _firebase_app is not None:
        return _firebase_app

    import firebase_admin
    from firebase_admin import credentials

    if firebase_admin._apps:
        _firebase_app = firebase_admin.get_app()
        return _firebase_app

    project_id = (getattr(settings, 'FIREBASE_PROJECT_ID', '') or '').strip()
    creds_json = (getattr(settings, 'FIREBASE_CREDENTIALS_JSON', '') or '').strip()
    creds_path = (getattr(settings, 'FIREBASE_CREDENTIALS_PATH', '') or '').strip()

    options = {'projectId': project_id} if project_id else None

    if creds_json:
        cred = credentials.Certificate(json.loads(creds_json))
        _firebase_app = firebase_admin.initialize_app(cred, options=options)
    elif creds_path:
        cred = credentials.Certificate(creds_path)
        _firebase_app = firebase_admin.initialize_app(cred, options=options)
    else:
        # Project-ID-only initialization works for public JWKS ID token verification
        # without requiring a service account key for basic verify_id_token checks.
        _firebase_app = firebase_admin.initialize_app(options=options)

    return _firebase_app


def verify_firebase_id_token(id_token: str) -> dict:
    """
    Verify a Firebase Auth ID token and return its decoded claims.
    Raises RuntimeError if Firebase is not configured, ValueError if invalid.
    """
    if not is_firebase_configured():
        raise RuntimeError('Firebase Authentication is not configured on the server.')

    from firebase_admin import auth as fb_auth

    app = _get_firebase_app()
    decoded = fb_auth.verify_id_token(id_token, app=app)
    return decoded
