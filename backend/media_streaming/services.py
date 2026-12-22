"""
Bunny.net CDN Token Authentication & Storage Client for CodeStream.

Generates time-limited SHA-256 token-authenticated URLs for Bunny CDN
(supporting both single-file assets and directory-scoped HLS playlists)
and connects to Bunny Storage Zones where media files are uploaded directly.
"""

import base64
import hashlib
import logging
import posixpath
import time
from urllib.parse import quote

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


class BunnyStreamSigner:
    """
    Generates Bunny.net CDN token-authenticated URLs for secure HLS & media delivery.

    Uses Bunny CDN URL Token Authentication (SHA-256 + URL-safe Base64 without padding).
    For `.m3u8` HLS playlists, signs a directory-level `token_path` URL so child
    variant playlists and `.ts`/`.m4s` media segments in the same lesson folder
    authenticate seamlessly under one token.
    """

    def __init__(
        self,
        cdn_hostname: str = None,
        token_key: str = None,
        storage_zone: str = None,
        storage_api_key: str = None,
        storage_hostname: str = None,
    ):
        self.cdn_hostname = (cdn_hostname or getattr(settings, 'BUNNY_CDN_HOSTNAME', '')).strip().rstrip('/')
        self.token_key = (token_key or getattr(settings, 'BUNNY_CDN_TOKEN_KEY', '')).strip()
        self.storage_zone = (storage_zone or getattr(settings, 'BUNNY_STORAGE_ZONE', '')).strip()
        self.storage_api_key = (storage_api_key or getattr(settings, 'BUNNY_STORAGE_API_KEY', '')).strip()
        self.storage_hostname = (
            storage_hostname or getattr(settings, 'BUNNY_STORAGE_HOSTNAME', 'storage.bunnycdn.com')
        ).strip().rstrip('/')

        if not self.cdn_hostname or not self.token_key:
            raise ValueError(
                "Bunny.net CDN configuration incomplete. "
                "Set BUNNY_CDN_HOSTNAME and BUNNY_CDN_TOKEN_KEY."
            )

    @staticmethod
    def _encode_bunny_token(raw_string: str) -> str:
        digest = hashlib.sha256(raw_string.encode('utf-8')).digest()
        b64 = base64.b64encode(digest).decode('ascii')
        return b64.replace('\n', '').replace('+', '-').replace('/', '_').replace('=', '')

    @staticmethod
    def _normalize_path(resource_path: str) -> str:
        cleaned = '/' + str(resource_path or '').lstrip('/')
        return posixpath.normpath(cleaned)

    def generate_signed_url(
        self,
        resource_path: str,
        expire_minutes: int = None,
        user_ip: str = None,
    ) -> str:
        """
        Generate a standard Bunny CDN token-authenticated URL for a single file
        (e.g., MP4 video, PDF starter kit, or ZIP resource).
        """
        if expire_minutes is None:
            expire_minutes = getattr(settings, 'BUNNY_SIGNED_URL_EXPIRATION_MINUTES', 120)

        expires = int(time.time()) + max(1, int(expire_minutes)) * 60
        signed_path = self._normalize_path(resource_path)
        hashable_base = f"{self.token_key}{signed_path}{expires}{user_ip or ''}"
        token = self._encode_bunny_token(hashable_base)

        url = f"https://{self.cdn_hostname}{signed_path}?token={token}&expires={expires}"
        logger.info("Generated Bunny signed URL for %s (exp=%s)", signed_path, expires)
        return url

    def generate_signed_hls_url(
        self,
        resource_path: str,
        expire_minutes: int = None,
        user_ip: str = None,
    ) -> str:
        """
        Generate a Bunny CDN directory-scoped token URL for HLS `.m3u8` playlists
        so variant manifests and `.ts`/`.m4s` segments under the lesson folder work cleanly.
        Falls back to single-file signed URL for non-HLS files (`.mp4`, `.webm`, etc.).
        """
        if expire_minutes is None:
            expire_minutes = getattr(settings, 'BUNNY_SIGNED_URL_EXPIRATION_MINUTES', 120)

        normalized_path = self._normalize_path(resource_path)
        if not normalized_path.lower().endswith('.m3u8'):
            return self.generate_signed_url(normalized_path, expire_minutes=expire_minutes, user_ip=user_ip)

        expires = int(time.time()) + max(1, int(expire_minutes)) * 60
        token_path_dir = posixpath.dirname(normalized_path)
        if not token_path_dir.endswith('/'):
            token_path_dir += '/'

        # Bunny CDN Advanced Directory Token format:
        # parameter_data = "token_path=<url_dir>" (sorted alphabetically when multiple params exist)
        param_data = f"token_path={token_path_dir}"
        hashable_base = f"{self.token_key}{token_path_dir}{expires}{user_ip or ''}{param_data}"
        token = self._encode_bunny_token(hashable_base)

        encoded_token_path = quote(token_path_dir, safe='')
        relative_tail = normalized_path[len(token_path_dir):].lstrip('/')
        url = (
            f"https://{self.cdn_hostname}/bcdn_token={token}"
            f"&expires={expires}&token_path={encoded_token_path}"
            f"{token_path_dir}{relative_tail}"
        )
        logger.info("Generated Bunny HLS directory token URL for %s (exp=%s)", normalized_path, expires)
        return url

    def storage_object_exists(self, resource_path: str) -> bool:
        """Optional check verifying a media asset exists directly in Bunny Storage."""
        if not self.storage_zone or not self.storage_api_key:
            return False
        clean_rel = str(resource_path or '').lstrip('/')
        url = f"https://{self.storage_hostname}/{self.storage_zone}/{clean_rel}"
        try:
            res = requests.head(url, headers={'AccessKey': self.storage_api_key}, timeout=5)
            return res.status_code == 200
        except requests.RequestException:
            return False


def get_stream_signer() -> BunnyStreamSigner:
    """Get configured BunnyStreamSigner instance."""
    return BunnyStreamSigner()


def generate_lesson_stream_url(lesson, expire_minutes: int = None, user_ip: str = None) -> str:
    """Generate Bunny CDN signed stream URL for a lesson."""
    media_path = lesson.hls_playlist_path or lesson.video_s3_key
    if not media_path:
        raise ValueError("Lesson has no Bunny media path configured")
    signer = get_stream_signer()
    return signer.generate_signed_hls_url(media_path, expire_minutes=expire_minutes, user_ip=user_ip)
