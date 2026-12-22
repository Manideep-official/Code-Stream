"""
URLs for Media Streaming app.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import MediaStreamingViewSet, PlaybackTrackingViewSet, local_stream_video

router = DefaultRouter()
router.register(r'stream', MediaStreamingViewSet, basename='stream')
router.register(r'playback', PlaybackTrackingViewSet, basename='playback')

urlpatterns = [
    path('local-stream/<int:lesson_id>/', local_stream_video, name='local-stream-video'),
    path('', include(router.urls)),
]
