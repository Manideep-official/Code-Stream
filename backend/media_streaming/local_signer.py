"""
HMAC-signed local media URL generator & HTTP Range streamer.

Mirrors CloudFront signed URLs strictly using local disk storage under MEDIA_ROOT
so video playback, seeking, and OTT paywall enforcement work 100% locally without AWS.
"""

import hashlib
import hmac
import mimetypes
import os
import re
import time
from pathlib import Path
from django.conf import settings
from django.http import FileResponse, HttpResponse, StreamingHttpResponse


def _signing_secret() -> bytes:
    secret = getattr(settings, 'SECRET_KEY', 'codestream-local-secret') or 'codestream-local-secret'
    return secret.encode('utf-8')


def sign_local_stream_token(lesson_id: int, user_id: int, expire_minutes: int = 120) -> tuple[str, int]:
    """Generate (hmac_token, exp_unix_timestamp) bound to lesson + user."""
    exp = int(time.time()) + max(5, min(int(expire_minutes or 120), 480)) * 60
    payload = f"{lesson_id}:{user_id}:{exp}".encode('utf-8')
    sig = hmac.new(_signing_secret(), payload, hashlib.sha256).hexdigest()
    return sig, exp


def verify_local_stream_token(lesson_id: int, user_id: int, token: str, exp: str | int) -> bool:
    """Verify HMAC token and expiration."""
    try:
        exp_int = int(exp)
    except (TypeError, ValueError):
        return False
    if exp_int < int(time.time()):
        return False
    payload = f"{lesson_id}:{user_id}:{exp_int}".encode('utf-8')
    expected = hmac.new(_signing_secret(), payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, str(token or ''))


def resolve_local_media_path(stored_path: str) -> Path | None:
    """
    Safely resolve a stored relative path (e.g. 'local_videos/python.mp4' or 'local://local_videos/python.mp4')
    inside MEDIA_ROOT, preventing path traversal.
    """
    if not stored_path:
        return None
    cleaned = stored_path.replace('local://', '').lstrip('/')
    media_root = Path(settings.MEDIA_ROOT).resolve()
    candidate = (media_root / cleaned).resolve()
    try:
        candidate.relative_to(media_root)
    except ValueError:
        return None
    if candidate.exists() and candidate.is_file():
        return candidate
    return None


def _file_iterator(file_path: Path, offset: int, length: int, chunk_size: int = 65536):
    remaining = length
    with open(file_path, 'rb') as f:
        f.seek(offset)
        while remaining > 0:
            data = f.read(min(chunk_size, remaining))
            if not data:
                break
            remaining -= len(data)
            yield data


def serve_range_media_response(request, file_path: Path) -> HttpResponse:
    """Serve a local video file with full HTTP 206 Range support for smooth seeking."""
    file_size = file_path.stat().st_size
    content_type, _ = mimetypes.guess_type(str(file_path))
    content_type = content_type or 'video/mp4'

    range_header = request.META.get('HTTP_RANGE', '').strip()
    if range_header:
        match = re.match(r'^bytes=(\d*)-(\d*)$', range_header)
        if match:
            start_str, end_str = match.groups()
            if not start_str and not end_str:
                resp = HttpResponse(status=416)
                resp['Content-Range'] = f'bytes */{file_size}'
                return resp

            if not start_str and end_str:
                # Suffix byte range: last N bytes
                suffix_length = int(end_str)
                if suffix_length <= 0:
                    resp = HttpResponse(status=416)
                    resp['Content-Range'] = f'bytes */{file_size}'
                    return resp
                start = max(0, file_size - suffix_length)
                end = file_size - 1
            else:
                start = int(start_str)
                end = int(end_str) if end_str else file_size - 1

            if start >= file_size or end < start:
                resp = HttpResponse(status=416)
                resp['Content-Range'] = f'bytes */{file_size}'
                return resp

            end = min(end, file_size - 1)
            length = (end - start) + 1
            resp = StreamingHttpResponse(
                _file_iterator(file_path, start, length),
                status=206,
                content_type=content_type,
            )
            resp['Content-Length'] = str(length)
            resp['Content-Range'] = f'bytes {start}-{end}/{file_size}'
            resp['Accept-Ranges'] = 'bytes'
            resp['Cache-Control'] = 'private, max-age=300'
            return resp

    resp = FileResponse(open(file_path, 'rb'), content_type=content_type)
    resp['Content-Length'] = str(file_size)
    resp['Accept-Ranges'] = 'bytes'
    resp['Cache-Control'] = 'private, max-age=300'
    return resp
