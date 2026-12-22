"""
Local development email outbox.

Stores outgoing transactional emails (verification links, password resets,
certificate alerts, subscription updates) in a JSON file under MEDIA_ROOT
so developers can inspect and test every flow locally without SMTP/SendGrid.
"""

import json
import threading
import uuid
from pathlib import Path
from django.conf import settings
from django.utils import timezone

_LOCK = threading.Lock()
_MAX_ENTRIES = 100


def _outbox_path() -> Path:
    media_root = Path(getattr(settings, 'MEDIA_ROOT', Path(settings.BASE_DIR) / 'media'))
    media_root.mkdir(parents=True, exist_ok=True)
    return media_root / 'local_outbox.json'


def record_email(subject: str, message: str, recipient: str, category: str = 'general', metadata: dict | None = None) -> dict:
    """Append an email entry to the local dev outbox."""
    entry = {
        'id': uuid.uuid4().hex[:12],
        'subject': subject,
        'message': message,
        'recipient': recipient,
        'category': category,
        'metadata': metadata or {},
        'created_at': timezone.now().isoformat(),
    }
    if not (getattr(settings, 'DEBUG', False) or getattr(settings, 'LOCAL_MODE', False)):
        return entry

    path = _outbox_path()
    with _LOCK:
        entries = []
        if path.exists():
            try:
                entries = json.loads(path.read_text(encoding='utf-8'))
                if not isinstance(entries, list):
                    entries = []
            except Exception:
                entries = []
        entries.insert(0, entry)
        entries = entries[:_MAX_ENTRIES]
        path.write_text(json.dumps(entries, indent=2), encoding='utf-8')
    return entry


def list_emails(recipient: str | None = None, limit: int = 30) -> list[dict]:
    """List recent local outbox emails, optionally filtered by recipient."""
    path = _outbox_path()
    with _LOCK:
        if not path.exists():
            return []
        try:
            entries = json.loads(path.read_text(encoding='utf-8'))
            if not isinstance(entries, list):
                return []
        except Exception:
            return []
    if recipient:
        recipient_lower = recipient.lower()
        entries = [e for e in entries if str(e.get('recipient', '')).lower() == recipient_lower]
    return entries[:limit]


def clear_emails() -> None:
    """Clear the local outbox (useful for tests/reset)."""
    path = _outbox_path()
    with _LOCK:
        if path.exists():
            path.unlink()
