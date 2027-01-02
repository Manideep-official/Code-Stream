"""
Views for Media Streaming app.

Supports both:
- Local development: HMAC-SHA256 signed URLs serving disk files with HTTP 206 Range support.
- Production cloud: Bunny.net CDN SHA-256 token-authenticated URLs backed by Bunny Storage.

Enforces OTT paywall checks and concurrent stream limits (max 2 active devices per user).
"""

import hashlib
import time
from pathlib import Path
from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.throttling import UserRateThrottle

from courses.models import Lesson
from .local_signer import (
    sign_local_stream_token,
    verify_local_stream_token,
    resolve_local_media_path,
    serve_range_media_response,
)
from .services import BunnyStreamSigner
from .serializers import (
    StreamUrlResponseSerializer,
    StreamUrlRequestSerializer,
    PlaybackHeartbeatSerializer,
)

MAX_CONCURRENT_STREAMS = 2
ACTIVE_STREAM_WINDOW_SECONDS = 45


class StreamRateThrottle(UserRateThrottle):
    """Per-user rate throttle specifically for stream URL issuance."""
    scope = 'stream'


def _user_can_access_lesson(user, lesson: Lesson) -> bool:
    """Strict OTT paywall check: free preview OR verified active subscriber."""
    if lesson.is_preview:
        return True
    if not user or not user.is_authenticated:
        return False
    return user.has_active_subscription()


def _bunny_configured() -> bool:
    cdn_host = getattr(settings, 'BUNNY_CDN_HOSTNAME', '')
    token_key = getattr(settings, 'BUNNY_CDN_TOKEN_KEY', '')
    return bool(
        cdn_host
        and 'your_' not in cdn_host
        and 'example.com' not in cdn_host
        and token_key
        and 'your_' not in token_key
    )


def _device_fingerprint(request) -> str:
    explicit = (request.META.get('HTTP_X_DEVICE_ID') or '').strip()
    if explicit:
        return hashlib.sha256(explicit.encode('utf-8')).hexdigest()[:16]
    ip = (request.META.get('HTTP_X_FORWARDED_FOR') or request.META.get('REMOTE_ADDR') or '').split(',')[0].strip()
    ua = request.META.get('HTTP_USER_AGENT') or 'default'
    return hashlib.sha256(f"{ip}:{ua}".encode('utf-8')).hexdigest()[:16]


def _register_active_stream(user_id: int, device_id: str) -> bool:
    """
    Track active playback devices per user in cache (max MAX_CONCURRENT_STREAMS).
    Returns True if allowed, False if user exceeds simultaneous stream limit.
    """
    key = f"active_streams_v1_{user_id}"
    now = int(time.time())
    cutoff = now - ACTIVE_STREAM_WINDOW_SECONDS
    sessions = cache.get(key) or {}
    if not isinstance(sessions, dict):
        sessions = {}

    active = {k: ts for k, ts in sessions.items() if isinstance(ts, (int, float)) and ts >= cutoff}
    if device_id not in active and len(active) >= MAX_CONCURRENT_STREAMS:
        return False

    active[device_id] = now
    cache.set(key, active, timeout=ACTIVE_STREAM_WINDOW_SECONDS * 2)
    return True


def _release_active_stream(user_id: int, device_id: str) -> None:
    """Release an active playback device slot immediately (e.g., on logout or tab close)."""
    key = f"active_streams_v1_{user_id}"
    sessions = cache.get(key) or {}
    if isinstance(sessions, dict) and device_id in sessions:
        sessions.pop(device_id, None)
        cache.set(key, sessions, timeout=ACTIVE_STREAM_WINDOW_SECONDS * 2)


def local_stream_video(request, lesson_id: int):
    """
    Serve a local video file behind an HMAC-signed short-lived URL with HTTP 206 Range support.
    Replaces Bunny CDN signed URLs during local SQLite testing.
    """
    token = request.GET.get('token', '')
    exp = request.GET.get('exp', '')
    uid = request.GET.get('uid', '')

    if not token or not exp or not uid:
        return HttpResponse('Missing signed stream parameters', status=403)

    try:
        uid_int = int(uid)
    except (TypeError, ValueError):
        return HttpResponse('Invalid stream user parameter', status=403)

    if not verify_local_stream_token(lesson_id, uid_int, token, exp):
        return HttpResponse('Signed stream URL expired or invalid', status=403)

    try:
        lesson = Lesson.objects.select_related('module__course').get(id=lesson_id, is_published=True)
    except Lesson.DoesNotExist:
        return HttpResponse('Lesson not found', status=404)

    file_path = resolve_local_media_path(lesson.hls_playlist_path) or resolve_local_media_path(lesson.video_s3_key)
    if not file_path:
        media_root = Path(settings.MEDIA_ROOT) / 'local_videos'
        lang_slug = (lesson.module.course.language or 'default').lower().replace(' ', '-')
        for candidate in (
            media_root / f"demo-{lang_slug}.mp4",
            media_root / 'demo-default.mp4',
        ):
            if candidate.exists() and candidate.is_file():
                file_path = candidate
                break

    if not file_path:
        return HttpResponse(
            'Media asset not found in local storage or Bunny CDN.',
            status=404,
            content_type='text/plain',
        )

    return serve_range_media_response(request, file_path)


class MediaStreamingViewSet(viewsets.GenericViewSet):
    """ViewSet for learner media streaming operations."""

    permission_classes = [IsAuthenticated]
    serializer_class = StreamUrlResponseSerializer
    throttle_scope = 'stream'

    @action(detail=False, methods=['post'])
    def get_stream_url(self, request):
        """
        Get signed Bunny CDN (or local dev) streaming URL for a lesson.
        Requires active subscription or free preview access and enforces concurrent stream limits.
        """
        serializer = StreamUrlRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        lesson_id = serializer.validated_data['lesson_id']
        expire_minutes = serializer.validated_data.get('expire_minutes') or 120

        try:
            lesson = Lesson.objects.select_related('module__course').get(id=lesson_id, is_published=True)
        except Lesson.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'not_found', 'message': 'Lesson not found'}
            }, status=status.HTTP_404_NOT_FOUND)

        if not _user_can_access_lesson(request.user, lesson):
            return Response({
                'success': False,
                'error': {
                    'code': 'subscription_required',
                    'message': 'Active subscription required to stream this lesson',
                    'details': {'lesson_id': lesson_id}
                }
            }, status=status.HTTP_403_FORBIDDEN)

        bunny_ready = _bunny_configured()
        media_path = lesson.hls_playlist_path or lesson.video_s3_key
        if bunny_ready and not media_path:
            return Response({
                'success': False,
                'error': {'code': 'no_video', 'message': 'Video not available for this lesson'}
            }, status=status.HTTP_404_NOT_FOUND)

        device_id = _device_fingerprint(request)
        if not _register_active_stream(request.user.id, device_id):
            return Response({
                'success': False,
                'error': {
                    'code': 'concurrent_stream_limit',
                    'message': f'Maximum {MAX_CONCURRENT_STREAMS} simultaneous video streams allowed per account.',
                }
            }, status=status.HTTP_429_TOO_MANY_REQUESTS)

        if not bunny_ready:
            token, exp = sign_local_stream_token(lesson.id, request.user.id, expire_minutes)
            local_url = request.build_absolute_uri(
                f"/api/v1/media/local-stream/{lesson.id}/?token={token}&exp={exp}&uid={request.user.id}"
            )
            return Response({
                'success': True,
                'data': {
                    'stream_url': local_url,
                    'stream_type': 'video/mp4',
                    'expires_in_minutes': expire_minutes,
                    'mode': 'local',
                    'lesson': {
                        'id': lesson.id,
                        'title': lesson.title,
                        'duration_seconds': lesson.duration_seconds,
                    }
                }
            })

        try:
            signer = BunnyStreamSigner()
            signed_url = signer.generate_signed_hls_url(media_path, expire_minutes=expire_minutes)
            stream_type = 'application/x-mpegURL' if str(media_path).lower().endswith('.m3u8') else 'video/mp4'
            return Response({
                'success': True,
                'data': {
                    'stream_url': signed_url,
                    'stream_type': stream_type,
                    'expires_in_minutes': expire_minutes,
                    'mode': 'bunny',
                    'lesson': {
                        'id': lesson.id,
                        'title': lesson.title,
                        'duration_seconds': lesson.duration_seconds,
                    }
                }
            })
        except Exception as e:
            return Response({
                'success': False,
                'error': {'code': 'signing_error', 'message': str(e)}
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['post'])
    def release(self, request):
        """Release the caller's active concurrent stream slot immediately."""
        _release_active_stream(request.user.id, _device_fingerprint(request))
        return Response({'success': True, 'message': 'Stream slot released'})


class PlaybackTrackingViewSet(viewsets.GenericViewSet):
    """ViewSet for playback position tracking & active stream heartbeats."""

    permission_classes = [IsAuthenticated]
    serializer_class = PlaybackHeartbeatSerializer

    @action(detail=False, methods=['post'])
    def heartbeat(self, request):
        """Update playback position and refresh active concurrent stream lease."""
        from courses.models import UserProgress

        serializer = PlaybackHeartbeatSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        lesson_id = serializer.validated_data['lesson_id']
        position_seconds = serializer.validated_data.get('position_seconds', 0)
        watch_time_delta = min(serializer.validated_data.get('watch_time_delta', 0), 30)
        reported_duration = serializer.validated_data.get('duration_seconds', 0)

        try:
            lesson = Lesson.objects.select_related('module__course').get(id=lesson_id, is_published=True)
        except Lesson.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'not_found', 'message': 'Lesson not found'}
            }, status=status.HTTP_404_NOT_FOUND)

        if not _user_can_access_lesson(request.user, lesson):
            return Response({
                'success': False,
                'error': {'code': 'subscription_required', 'message': 'Active subscription required'}
            }, status=status.HTTP_403_FORBIDDEN)

        # Backfill missing lesson duration automatically from the real video metadata
        if reported_duration > 0 and (lesson.duration_seconds or 0) == 0:
            lesson.duration_seconds = reported_duration
            lesson.save(update_fields=['duration_seconds', 'updated_at'])
            lesson.module.course.update_counts()

        device_id = _device_fingerprint(request)
        if not _register_active_stream(request.user.id, device_id):
            return Response({
                'success': False,
                'error': {
                    'code': 'concurrent_stream_limit',
                    'message': f'Maximum {MAX_CONCURRENT_STREAMS} simultaneous video streams allowed per account.',
                }
            }, status=status.HTTP_429_TOO_MANY_REQUESTS)

        progress, _ = UserProgress.objects.get_or_create(
            user=request.user,
            lesson=lesson,
        )
        progress.update_position(position_seconds, watch_time_delta)

        return Response({
            'success': True,
            'data': {
                'position_seconds': progress.last_position_seconds,
                'watch_time_seconds': progress.watch_time_seconds,
                'completion_percentage': progress.completion_percentage,
                'completed': progress.completed,
            }
        })

    @action(detail=False, methods=['post'])
    def complete(self, request):
        """Mark lesson as completed only after the learner genuinely watches the video."""
        from courses.models import UserProgress

        raw_lesson_id = request.data.get('lesson_id')
        if raw_lesson_id is None or raw_lesson_id == '':
            return Response({
                'success': False,
                'error': {'code': 'missing_lesson', 'message': 'lesson_id required'}
            }, status=status.HTTP_400_BAD_REQUEST)
        try:
            lesson_id = int(raw_lesson_id)
        except (TypeError, ValueError):
            return Response({
                'success': False,
                'error': {'code': 'invalid_lesson', 'message': 'lesson_id must be an integer'}
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            lesson = Lesson.objects.select_related('module__course').get(id=lesson_id, is_published=True)
        except Lesson.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'not_found', 'message': 'Lesson not found'}
            }, status=status.HTTP_404_NOT_FOUND)

        if not _user_can_access_lesson(request.user, lesson):
            return Response({
                'success': False,
                'error': {'code': 'subscription_required', 'message': 'Active subscription required'}
            }, status=status.HTTP_403_FORBIDDEN)

        progress, _ = UserProgress.objects.get_or_create(
            user=request.user,
            lesson=lesson,
        )
        if not progress.can_complete():
            return Response({
                'success': False,
                'error': {
                    'code': 'video_not_completed',
                    'message': 'Please watch the full video lesson before completing it.',
                },
                'data': {
                    'completed': False,
                    'completion_percentage': progress.completion_percentage,
                    'watch_time_seconds': progress.watch_time_seconds,
                    'required_watch_seconds': progress.required_watch_seconds(),
                }
            }, status=status.HTTP_400_BAD_REQUEST)

        if not progress.completed:
            progress.mark_completed()

        return Response({
            'success': True,
            'message': 'Lesson marked as completed',
            'data': {'completed': True, 'completion_percentage': 100}
        })
