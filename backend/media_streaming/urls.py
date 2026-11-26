"""
URLs for Media Streaming app.
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import MediaStreamingViewSet, PlaybackTrackingViewSet

router = DefaultRouter()
router.register(r'stream', MediaStreamingViewSet, basename='stream')
router.register(r'playback', PlaybackTrackingViewSet, basename='playback')

urlpatterns = [
    path('', include(router.urls)),
]