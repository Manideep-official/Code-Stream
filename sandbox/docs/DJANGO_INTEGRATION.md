# Django Integration Guide

Your Django backend should act as the authenticated gateway (or issue requests using a pooled `requests.Session`) so your `API_KEYS` secret stays strictly server-side and never leaks to student browsers.

## 1. Settings (`settings.py`)

```python
COMPILEBOX_URL = "http://localhost:8080"  # or internal Docker/private VPC URL
COMPILEBOX_API_KEY = "your-strong-random-api-key"
```

## 2. Reusable Keep-Alive Client (`sandbox/client.py`)

Using a module-level `requests.Session()` with HTTPAdapter connection pooling is critical when thousands of students practice simultaneously — it reuses TCP keep-alive sockets instead of opening a new connection per student.

```python
import requests
from requests.adapters import HTTPAdapter
from django.conf import settings

_session = requests.Session()
_adapter = HTTPAdapter(pool_connections=64, pool_maxsize=256, max_retries=1)
_session.mount("http://", _adapter)
_session.mount("https://", _adapter)


def run_code(language: str, code: str, stdin: str = "", test_cases=None, timeout_ms: int = 3000):
    url = f"{settings.COMPILEBOX_URL.rstrip('/')}/api/v1/run/{language}"
    headers = {"Content-Type": "application/json"}
    if settings.COMPILEBOX_API_KEY:
        headers["X-API-Key"] = settings.COMPILEBOX_API_KEY

    payload = {
        "code": code,
        "stdin": stdin,
        "timeout_ms": timeout_ms,
    }
    if test_cases is not None:
        payload["test_cases"] = test_cases

    resp = _session.post(url, json=payload, headers=headers, timeout=20)
    return resp.status_code, resp.json()


def list_languages(available_only: bool = True):
    url = f"{settings.COMPILEBOX_URL.rstrip('/')}/api/v1/languages"
    params = {"available": "true"} if available_only else {}
    resp = _session.get(url, params=params, timeout=5)
    return resp.json()
```

## 3. Per-Language Dashboard Views (`sandbox/views.py`)

```python
from django.http import JsonResponse
from django.views.decorators.http import require_POST
import json
from .client import run_code


@require_POST
def execute_for_class(request, language: str):
    """
    Connect any class dashboard URL directly:
      POST /api/practice/python/
      POST /api/practice/cpp/
      POST /api/practice/java/
      POST /api/practice/sql/
    """
    # Optional: verify student session/JWT here
    body = json.loads(request.body or "{}")
    status_code, data = run_code(
        language=language,
        code=body.get("code", ""),
        stdin=body.get("stdin", ""),
        test_cases=body.get("test_cases"),
    )
    return JsonResponse(data, status=status_code)
```

## 4. URLs (`sandbox/urls.py`)

```python
from django.urls import path
from .views import execute_for_class

urlpatterns = [
    path("practice/<str:language>/", execute_for_class, name="sandbox_run"),
]
```

## 5. Auto-Grading Student Quizzes

Pass `test_cases` with `hidden: true` so Django evaluates the student's solution in **one single compilation** without exposing secret test outputs to the browser:

```python
status, result = run_code(
    language="python",
    code=student_code,
    test_cases=[
        {"input": "2 3", "expected_output": "5", "hidden": False},
        {"input": "10 25", "expected_output": "35", "hidden": True},
    ],
)
# result -> {"passed": 2, "total": 2, "score": 100, "status": "accepted", "results": [...]}
```
