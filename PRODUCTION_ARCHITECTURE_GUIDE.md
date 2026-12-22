# CodeStream (MTS-Courses) — Production Architecture, Bunny.net Streaming, Security & Cloud Guide

This guide explains the background architecture behind **CodeStream**, how videos stored directly in **Bunny.net** are mapped in PostgreSQL and routed to learners, how authentication and sessions are secured in practice, and which infrastructure resources to provision.

---

## 1. System Architecture Overview

CodeStream is a pure **learner-facing OTT platform** accessed by **Viewers** (browsing free previews) and **Subscribed Members** (full catalog access). There are **no instructor or admin portals exposed in the user application** — all courses, modules, lessons, and media assets are uploaded directly to **Bunny.net Storage / Bunny Stream** and registered in PostgreSQL by platform operations.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           CLIENT LAYER (Light Mode)                     │
│   React Web SPA (web/)  ── Video.js HLS ──  React Native (mobile/)      │
└───────────────┬─────────────────────────────────────────┬───────────────┘
                │ 1. HTTPS API (JWT + X-Device-Id)        │ 3. HTTPS HLS Video
                ▼                                         ▼
┌───────────────────────────────┐         ┌───────────────────────────────┐
│   Reverse Proxy / WAF / LB    │         │      Bunny.net Edge CDN       │
│  (Cloudflare / Nginx / ALB)   │         │ (SHA-256 Token Auth + HLS     │
└───────────────┬───────────────┘         │  token_path verification)     │
                │                         └───────────────┬───────────────┘
                ▼                                         │ Private Pull Zone
┌───────────────────────────────┐                         ▼
│    Django 5 + DRF + Gunicorn  │         ┌───────────────────────────────┐
│  • JWT + Redis Session Auth   │         │     Bunny.net Storage Zone /  │
│  • Immutable Profile Guard    │         │       Bunny Stream Library    │
│  • OTT Paywall & Stream Cap   │         │  (Videos, HLS, PDFs uploaded  │
│  • BunnyStreamSigner          │         │   directly to Storage Units)  │
│  • Stripe Checkout & Webhooks │         └───────────────────────────────┘
└───┬───────────┬───────────┬───┘
    │           │           │
    ▼           ▼           ▼
┌────────┐ ┌─────────┐ ┌─────────────────┐
│Postgres│ │ Redis 7 │ │ Celery Workers  │
│  16    │ │ Cache,  │ │ (Email, Certs,  │
│(Course │ │ Streams │ │  Maintenance)   │
│Meta &  │ │ & Rate  │ └─────────────────┘
│Paths)  │ │ Limits  │
└────────┘ └─────────┘
```

---

## 2. Direct Bunny.net Storage, Database Mapping & Secure Video Routing

### 2.1 Database vs. Bunny.net Storage Separation
PostgreSQL **never stores video blobs**. Video files, HLS playlists, and downloadable starter code live directly in your **Bunny.net Storage Zone** (or Bunny Stream), while PostgreSQL (`backend/courses/models.py` → `Lesson`) stores only lightweight metadata and relative storage paths:
- `Lesson.video_s3_key`: Relative storage path to the master MP4 in Bunny Storage (e.g., `courses/python/lesson-01/video.mp4`).
- `Lesson.hls_playlist_path`: Relative path to the HLS playlist on Bunny CDN (e.g., `courses/python/lesson-01/master.m3u8`).
- `LessonResource.file_s3_key`: Relative path to downloadable files/ZIPs in Bunny Storage.
- `Lesson.duration_seconds`, `Lesson.is_preview`, `Lesson.is_published`, `Lesson.notes`, `Lesson.code_snippets`.

### 2.2 Media Upload Workflow (Direct to Bunny Storage Units)
Because users cannot upload media through the web app or REST API (`upload_video` and authoring endpoints are removed from public APIs):
1. Encode or upload lessons cleanly as Adaptive Bitrate HLS (1080p / 720p / 480p / 360p `.m3u8` + `.ts`/`.m4s` segments) or MP4 directly into your **Bunny.net Storage Zone** (via Bunny Dashboard, Bunny FTP/SFTP, `rclone`, or Bunny Stream upload).
2. Protect the Bunny Storage Zone behind a **Bunny Pull Zone CDN** with **Token Authentication enabled** (and block direct/unauthenticated storage access).
3. Register the course, module, lesson, and relative Bunny path (`courses/c-mastery/lesson-01/master.m3u8`) in PostgreSQL via internal Django management/DB import.

### 2.3 Routing Videos Securely to Learners (`backend/media_streaming/`)
When a learner clicks a lesson in [CoursePlayerPage.tsx](file:///Users/manideep/Projects/MTS-Courses/web/src/pages/courses/CoursePlayerPage.tsx):
1. **Frontend Stream Request:** Calls `POST /api/v1/media/stream/get_stream_url/` (or `GET /api/v1/courses/lessons/{id}/stream/`) sending `Authorization: Bearer <token>` and `X-Device-Id`.
2. **OTT Paywall Check (`_user_can_access_lesson`):**
   - Allows access **only if** `lesson.is_preview == True` OR `user.has_active_subscription() == True` (checked against Redis `user_sub_active_{user_id}` with 15-min TTL, backed by PostgreSQL `subscriptions`).
   - Returns HTTP `403` otherwise (`subscription_required`).
3. **Concurrent Stream Enforcement (`MAX_CONCURRENT_STREAMS = 2`):**
   - Tracks active playback devices in Redis/Cache (`active_streams_v1_{user_id}`) with a 45-second sliding heartbeat window refreshed every 10 seconds by `POST /api/v1/media/playback/heartbeat/`.
   - Blocks a 3rd simultaneous device with HTTP `429 Too Many Requests`.
4. **Bunny CDN Token Signing (`BunnyStreamSigner` in `backend/media_streaming/services.py`):**
   - If `BUNNY_CDN_HOSTNAME` and `BUNNY_CDN_TOKEN_KEY` are configured:
     - For `.m3u8` HLS streams, generates a **directory-scoped Token URL**:
       `https://{BUNNY_CDN_HOSTNAME}/bcdn_token={sha256_b64}&expires={unix_ts}&token_path={encoded_dir}/{tail}`
       so `master.m3u8` and every child quality manifest and `.ts` segment inside that lesson directory validate under one signature.
     - For single-file MP4/PDF downloads, generates `https://{BUNNY_CDN_HOSTNAME}/{path}?token={sha256_b64}&expires={unix_ts}`.
   - If Bunny env vars are blank (local SQLite development), falls back to [local_signer.py](file:///Users/manideep/Projects/MTS-Courses/backend/media_streaming/local_signer.py) HMAC-SHA256 URLs with HTTP `206 Partial Content` seeking.
5. **Anti-Download Player Protections:**
   - The HTML5/Video.js player enforces `controlsList="nodownload"` and disables context-menu saving (`onContextMenu`).

---

## 3. Authentication, Sessions & Practical Security Controls

### 3.1 Implemented Safeguards in CodeStream
- **Learner-Only Registration with Mobile Number (`RegisterSerializer` & `RegisterPage.tsx`):**
  - Collects First Name, Last Name, Email, Mobile Number (`phone`, validated 7–15 digits), and Password at signup.
  - Forces `role = 'student'` (`is_staff = False`, `is_superuser = False`).
- **Immutable Account Identity (`UserViewSet.update_me` & `SettingsPage.tsx`):**
  - Users **cannot edit** `first_name`, `last_name`, `email`, `phone`, `role`, or status flags after registration. Any attempt via API returns `400 Bad Request` (`immutable_profile`).
  - Profile & Settings pages render account identity fields strictly **read-only**.
- **Controlled Password Changes:**
  - Password changes require **either** entering the current/previous password (`POST /api/v1/auth/change_password/`) **or** verifying ownership via email through `/forgot-password` (`request_password_reset` → `confirm_password_reset`).
  - Both password change and password reset automatically revoke all existing JWT refresh tokens (`_blacklist_all_user_tokens`).
- **JWT Rotation & Rate Limiting:**
  - `15-minute` access token + `7-day` refresh token with `ROTATE_REFRESH_TOKENS = True` and `BLACKLIST_AFTER_ROTATION = True`.
  - DRF `ScopedRateThrottle` (`auth`: `15/minute`, `stream`: `30/minute`, `anon`: `60/minute`, `user`: `240/minute`).
- **Strict Read-Only Content API & Scoped User Endpoints:**
  - Courses, modules, lessons, resources, and quizzes are strictly **read-only** via REST API (`ReadOnlyModelViewSet`); users cannot create/modify/delete courses or upload videos.
  - `/auth/users/` is strictly filtered to `request.user` (no user enumeration or admin endpoints).
  - Dev utilities (`/dev/outbox`, `local_confirm` test checkout) are strictly gated behind `DEBUG=True` / `import.meta.env.DEV`.

### 3.2 Final Production Web Hardening To Apply at Go-Live
1. **Move Refresh Token to `HttpOnly; Secure; SameSite=Lax` Cookie:**
   Currently `web/src/utils/authStorage.ts` stores `codestream_refresh_token` in `localStorage`. In production, configure Django login/refresh responses to set the refresh JWT in an `HttpOnly; Secure` cookie (with `CORS_ALLOW_CREDENTIALS = True`) so JavaScript/XSS cannot read refresh tokens.
2. **Switch `SIMPLE_JWT.ALGORITHM` to `RS256`:** Store a dedicated asymmetric private key in secrets management.
3. **Add `django-otp` / WAF Rules:** Protect `https://api.yourdomain.com/api/v1/auth/*` behind Cloudflare WAF rate limiting.

---

## 4. Recommended Cloud Architecture (Bunny.net + Managed App Stack)

Using **Bunny.net** for Storage & Video CDN saves ~80–90% on video bandwidth compared to AWS CloudFront while keeping your app deployment simple:

| Layer | Recommended Service | Purpose |
| :--- | :--- | :--- |
| **Video & File Storage** | **Bunny.net Storage Zone** (or **Bunny Stream**) | Stores raw MP4s, ABR HLS `.m3u8`/`.ts` folders, thumbnails, and downloadable lesson resources. |
| **Video CDN & Edge Auth** | **Bunny.net Pull Zone CDN** | Global delivery with **Token Authentication enabled** (`BUNNY_CDN_TOKEN_KEY` + `BUNNY_CDN_HOSTNAME`). |
| **Backend API + Celery + Beat** | **Railway / Render / Fly.io / AWS ECS Fargate** | Runs Gunicorn (`backend`), Celery worker (`celery -A config worker`), and Celery beat. |
| **Primary Database** | **Managed PostgreSQL 16** (RDS / Railway / Render / Neon) | Stores users, subscriptions, enrollments, course paths, quizzes, and certificates (`USE_SQLITE=False`). |
| **Redis 7** | **Managed Redis** (ElastiCache / Upstash / Railway Redis) | Caches subscription entitlements, Django sessions, active concurrent streams, reset tokens, and Celery queue (`USE_LOCAL_CACHE=False`). |
| **Web Frontend** | **Cloudflare Pages** or **Vercel** | Serves the Vite React light-mode SPA (`web/dist/`) globally with automatic SSL. |
| **Payments** | **Stripe Billing + Webhooks** | Subscription checkout (`create_checkout`), billing portal, and webhook sync (`STRIPE_WEBHOOK_SECRET`). |
| **Email & Monitoring** | **Resend / Postmark / SendGrid** + **Sentry** | Transactional password-reset/verification emails (`EMAIL_HOST*`) and exception tracking (`SENTRY_DSN`). |
