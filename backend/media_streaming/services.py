"""
CloudFront Signed URL Generator for CodeStream.

Generates time-limited signed URLs for HLS video streaming.
"""

import rsa
from datetime import datetime, timedelta
from botocore.signers import CloudFrontSigner
from django.conf import settings
import logging

logger = logging.getLogger(__name__)


class CloudFrontStreamSigner:
    """
    Generates CloudFront signed URLs for secure video streaming.
    
    Uses RSA-SHA1 signing with CloudFront key pair.
    URLs expire after configured timeout (default 120 minutes).
    """
    
    def __init__(self, key_id: str = None, private_key_pem: str = None, domain: str = None):
        self.key_id = key_id or settings.CLOUDFRONT_KEY_ID
        self.private_key_pem = private_key_pem or settings.CLOUDFRONT_PRIVATE_KEY
        self.domain = domain or settings.CLOUDFRONT_DOMAIN
        
        if not all([self.key_id, self.private_key_pem, self.domain]):
            raise ValueError(
                "CloudFront configuration incomplete. "
                "Set CLOUDFRONT_KEY_ID, CLOUDFRONT_PRIVATE_KEY, and CLOUDFRONT_DOMAIN"
            )
        
        # Load private key
        try:
            self._private_key = rsa.PrivateKey.load_pkcs1(self.private_key_pem.encode('utf-8'))
        except Exception as e:
            logger.error(f"Failed to load CloudFront private key: {e}")
            raise
    
    def rsa_signer(self, message: bytes) -> bytes:
        """Sign message with RSA-SHA1 for CloudFront."""
        return rsa.sign(message, self._private_key, 'SHA-1')
    
    def generate_signed_hls_url(self, resource_path: str, expire_minutes: int = None) -> str:
        """
        Generate a signed CloudFront URL for HLS playlist.
        
        Args:
            resource_path: Path to the resource (e.g., "courses/python/lesson1/master.m3u8")
            expire_minutes: URL validity in minutes (default from settings)
        
        Returns:
            Signed CloudFront URL
        """
        if expire_minutes is None:
            expire_minutes = getattr(settings, 'CLOUDFRONT_SIGNED_URL_EXPIRATION_MINUTES', 120)
        
        cf_signer = CloudFrontSigner(self.key_id, self.rsa_signer)
        url = f"https://{self.domain}/{resource_path.lstrip('/')}"
        date_less_than = datetime.utcnow() + timedelta(minutes=expire_minutes)
        
        signed_url = cf_signer.generate_presigned_url(url, date_less_than=date_less_than)
        
        logger.info(f"Generated signed URL for {resource_path}, expires in {expire_minutes} minutes")
        return signed_url
    
    def generate_signed_cookie(self, resource_path: str, expire_minutes: int = None) -> dict:
        """
        Generate CloudFront signed cookies for HLS streaming.
        
        Useful for clients that need to make multiple requests to the same domain.
        
        Returns:
            Dict with cookie name/value pairs
        """
        if expire_minutes is None:
            expire_minutes = getattr(settings, 'CLOUDFRONT_SIGNED_URL_EXPIRATION_MINUTES', 120)
        
        cf_signer = CloudFrontSigner(self.key_id, self.rsa_signer)
        policy = cf_signer.build_policy(
            resource=f"https://{self.domain}/{resource_path.lstrip('/')}*",
            date_less_than=datetime.utcnow() + timedelta(minutes=expire_minutes)
        )
        
        signed_policy = cf_signer.rsa_signer(policy.encode('utf-8'))
        
        import base64
        policy_b64 = base64.b64encode(policy.encode('utf-8')).decode('utf-8')
        signature_b64 = base64.b64encode(signed_policy).decode('utf-8')
        
        return {
            'CloudFront-Policy': policy_b64,
            'CloudFront-Signature': signature_b64,
            'CloudFront-Key-Pair-Id': self.key_id,
        }


def get_stream_signer() -> CloudFrontStreamSigner:
    """Get configured CloudFrontStreamSigner instance."""
    return CloudFrontStreamSigner()


def generate_lesson_stream_url(lesson, expire_minutes: int = None) -> str:
    """
    Generate signed stream URL for a lesson.
    
    Args:
        lesson: Lesson model instance
        expire_minutes: Optional custom expiration
    
    Returns:
        Signed CloudFront URL for the lesson's HLS playlist
    """
    if not lesson.hls_playlist_path:
        raise ValueError("Lesson has no HLS playlist path")
    
    signer = get_stream_signer()
    return signer.generate_signed_hls_url(lesson.hls_playlist_path, expire_minutes)