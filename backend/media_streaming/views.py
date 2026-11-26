"""
Views for Media Streaming app.
"""

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from courses.models import Lesson
from subscriptions.permissions import HasActiveSubscriptionOrPreview
from .services import CloudFrontStreamSigner, generate_lesson_stream_url
from .serializers import (
    StreamUrlResponseSerializer,
    StreamUrlRequestSerializer,
    PlaybackHeartbeatSerializer,
)
from django.conf import settings


class MediaStreamingViewSet(viewsets.GenericViewSet):
    """
    ViewSet for media streaming operations.
    """
    
    permission_classes = [IsAuthenticated]
    serializer_class = StreamUrlResponseSerializer
    
    @action(detail=False, methods=['post'])
    def get_stream_url(self, request):
        """
        Get signed streaming URL for a lesson.
        
        Requires active subscription or lesson preview access.
        """
        serializer = StreamUrlRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        lesson_id = serializer.validated_data['lesson_id']
        expire_minutes = serializer.validated_data.get('expire_minutes')
        
        try:
            lesson = Lesson.objects.select_related('module__course').get(id=lesson_id)
        except Lesson.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'not_found', 'message': 'Lesson not found'}
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Check access permission
        if not lesson.is_preview:
            if not request.user.has_active_subscription() and not request.user.is_staff:
                return Response({
                    'success': False,
                    'error': {
                        'code': 'subscription_required',
                        'message': 'Active subscription required to stream this lesson',
                        'details': {'lesson_id': lesson_id}
                    }
                }, status=status.HTTP_403_FORBIDDEN)
        
        if not lesson.hls_playlist_path:
            return Response({
                'success': False,
                'error': {'code': 'no_video', 'message': 'Video not available for this lesson'}
            }, status=status.HTTP_404_NOT_FOUND)

        cf_key_id = getattr(settings, 'CLOUDFRONT_KEY_ID', '')
        cf_private_key = getattr(settings, 'CLOUDFRONT_PRIVATE_KEY', '')
        cf_domain = getattr(settings, 'CLOUDFRONT_DOMAIN', '')
        cloudfront_configured = bool(
            cf_key_id
            and '...' not in cf_key_id
            and cf_domain
            and cf_private_key
            and '-----BEGIN' in cf_private_key
            and '...' not in cf_private_key
        )

        if not cloudfront_configured:
            # Local development / testing fallback with strict OTT access check already enforced above
            demo_streams = [
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
            ]
            sample_url = demo_streams[lesson.id % len(demo_streams)]
            return Response({
                'success': True,
                'data': {
                    'stream_url': sample_url,
                    'stream_type': 'video/mp4',
                    'expires_in_minutes': expire_minutes or 120,
                    'lesson': {
                        'id': lesson.id,
                        'title': lesson.title,
                        'duration_seconds': lesson.duration_seconds,
                    }
                }
            })

        try:
            signer = CloudFrontStreamSigner(
                key_id=settings.CLOUDFRONT_KEY_ID,
                private_key_pem=settings.CLOUDFRONT_PRIVATE_KEY,
                domain=settings.CLOUDFRONT_DOMAIN
            )

            signed_url = signer.generate_signed_hls_url(lesson.hls_playlist_path, expire_minutes)

            return Response({
                'success': True,
                'data': {
                    'stream_url': signed_url,
                    'stream_type': 'application/x-mpegURL',
                    'expires_in_minutes': expire_minutes or 120,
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
    def get_signed_cookies(self, request):
        """
        Get CloudFront signed cookies for HLS streaming.
        
        Alternative to signed URLs for clients that prefer cookies.
        """
        serializer = StreamUrlRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        lesson_id = serializer.validated_data['lesson_id']
        expire_minutes = serializer.validated_data.get('expire_minutes')
        
        try:
            lesson = Lesson.objects.get(id=lesson_id)
        except Lesson.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'not_found', 'message': 'Lesson not found'}
            }, status=status.HTTP_404_NOT_FOUND)
        
        if not lesson.hls_playlist_path:
            return Response({
                'success': False,
                'error': {'code': 'no_video', 'message': 'Video not available'}
            }, status=status.HTTP_404_NOT_FOUND)
        
        # Check access
        if not lesson.is_preview:
            if not request.user.has_active_subscription() and not request.user.is_staff:
                return Response({
                    'success': False,
                    'error': {
                        'code': 'subscription_required',
                        'message': 'Active subscription required'
                    }
                }, status=status.HTTP_403_FORBIDDEN)
        
        try:
            signer = CloudFrontStreamSigner(
                key_id=settings.CLOUDFRONT_KEY_ID,
                private_key_pem=settings.CLOUDFRONT_PRIVATE_KEY,
                domain=settings.CLOUDFRONT_DOMAIN
            )
            
            cookies = signer.generate_signed_cookie(lesson.hls_playlist_path, expire_minutes)
            
            return Response({
                'success': True,
                'data': {
                    'cookies': cookies,
                    'domain': settings.CLOUDFRONT_DOMAIN,
                    'expires_in_minutes': expire_minutes or 120,
                }
            })
            
        except Exception as e:
            return Response({
                'success': False,
                'error': {'code': 'signing_error', 'message': str(e)}
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class PlaybackTrackingViewSet(viewsets.GenericViewSet):
    """
    ViewSet for playback position tracking.
    """
    
    permission_classes = [IsAuthenticated]
    serializer_class = PlaybackHeartbeatSerializer
    
    @action(detail=False, methods=['post'])
    def heartbeat(self, request):
        """
        Update playback position (heartbeat every 10 seconds).
        """
        from courses.models import UserProgress
        
        lesson_id = request.data.get('lesson_id')
        position_seconds = request.data.get('position_seconds', 0)
        watch_time_delta = request.data.get('watch_time_delta', 0)
        
        if not lesson_id:
            return Response({
                'success': False,
                'error': {'code': 'missing_lesson', 'message': 'lesson_id required'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            lesson = Lesson.objects.get(id=lesson_id)
        except Lesson.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'not_found', 'message': 'Lesson not found'}
            }, status=status.HTTP_404_NOT_FOUND)
        
        progress, _ = UserProgress.objects.get_or_create(
            user=request.user,
            lesson=lesson
        )
        
        progress.update_position(position_seconds, watch_time_delta)
        
        # Update enrollment
        from courses.models import CourseEnrollment
        enrollment = CourseEnrollment.objects.filter(
            user=request.user, course=lesson.course
        ).first()
        if enrollment:
            enrollment.update_progress()
        
        return Response({
            'success': True,
            'data': {
                'position_seconds': progress.last_position_seconds,
                'completion_percentage': progress.completion_percentage,
                'completed': progress.completed,
            }
        })
    
    @action(detail=False, methods=['post'])
    def complete(self, request):
        """
        Mark lesson as completed.
        """
        from courses.models import UserProgress
        
        lesson_id = request.data.get('lesson_id')
        
        if not lesson_id:
            return Response({
                'success': False,
                'error': {'code': 'missing_lesson', 'message': 'lesson_id required'}
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            lesson = Lesson.objects.get(id=lesson_id)
        except Lesson.DoesNotExist:
            return Response({
                'success': False,
                'error': {'code': 'not_found', 'message': 'Lesson not found'}
            }, status=status.HTTP_404_NOT_FOUND)
        
        progress, _ = UserProgress.objects.get_or_create(
            user=request.user,
            lesson=lesson
        )
        
        progress.mark_completed()
        
        # Update enrollment
        from courses.models import CourseEnrollment
        enrollment = CourseEnrollment.objects.filter(
            user=request.user, course=lesson.course
        ).first()
        if enrollment:
            enrollment.update_progress()
        
        return Response({
            'success': True,
            'message': 'Lesson marked as completed',
            'data': {'completed': True}
        })