"""
Serializers for Media Streaming app.
"""

from rest_framework import serializers


class StreamUrlResponseSerializer(serializers.Serializer):
    """Response serializer for stream URL."""
    
    stream_url = serializers.URLField()
    expires_in_minutes = serializers.IntegerField()


class StreamUrlRequestSerializer(serializers.Serializer):
    """Request serializer for stream URL."""
    
    lesson_id = serializers.IntegerField(required=True)
    expire_minutes = serializers.IntegerField(required=False, default=120, min_value=5, max_value=480)


class PlaybackHeartbeatSerializer(serializers.Serializer):
    """Request serializer for playback heartbeat tracking."""
    
    lesson_id = serializers.IntegerField(required=True)
    position_seconds = serializers.IntegerField(required=False, default=0, min_value=0)
    watch_time_delta = serializers.IntegerField(required=False, default=0, min_value=0)
    duration_seconds = serializers.IntegerField(required=False, default=0, min_value=0)
