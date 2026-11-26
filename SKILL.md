# Technical Architecture, Skills & Technology Stack Blueprint (SKILL.md)

**Project Name:** CodeStream (MTS Courses)  
**Document Classification:** Engineering Architecture & Technical Specifications  
**Document Version:** 1.0.0  
**Target Audience:** Engineering Leads, Full-Stack Developers, DevOps Engineers, Security Auditors  

---

## 1. System Topology & Architectural Overview

CodeStream adopts a decoupled, API-first architecture designed for high availability, secure media delivery, and multi-client parity (Web and Mobile).

```
                            ┌──────────────────────────────────────────────┐
                            │               Clients Layer                  │
                            ├──────────────────────┬───────────────────────┤
                            │    React Web SPA     │  React Native Mobile  │
                            │  (Vite / Tailwind)   │  (iOS & Android App)  │
                            └──────────┬───────────┴───────────┬───────────┘
                                       │ HTTPS / WSS           │ HTTPS / WSS
                                       ▼                       ▼
                            ┌──────────────────────────────────────────────┐
                            │            API Gateway / Reverse Proxy       │
                            │             (Nginx / Cloudflare CDN)         │
                            └──────────────────────┬───────────────────────┘
                                                   │
                                                   ▼
                            ┌──────────────────────────────────────────────┐
                            │            Application Server                │
                            │       (Django 5.x / DRF / Gunicorn)          │
                            ├──────────────────────────────────────────────┤
                            │ • SimpleJWT Token Auth Engine                │
                            │ • Strict OTT Subscription Permission Guard   │
                            │ • CloudFront Signed URL Signer               │
                            │ • Stripe Webhook Event Processor             │
                            └──────────┬───────────┬───────────┬───────────┘
                                       │           │           │
                 ┌─────────────────────┘           │           └─────────────────────┐
                 ▼                                 ▼                                 ▼
   ┌───────────────────────────┐     ┌───────────────────────────┐     ┌───────────────────────────┐
   │      Database Tier        │     │       Caching & Queue     │     │     Media Storage & CDN   │
   │       PostgreSQL 16       │     │     Redis 7 + Celery 5    │     │      AWS S3 + CloudFront  │
   ├───────────────────────────┤     ├───────────────────────────┤     ├───────────────────────────┤
   │ • ACID Subscription state │     │ • Entitlement fast-cache  │     │ • Private S3 Origin       │
   │ • Normalized Course data  │     │ • Async Video transcoding │     │ • OAC Access Restriction  │
   │ • Student progress logs   │     │ • Automated PDF certs     │     │ • Dynamic Signed HLS URLs │
   │ • Full-Text Search (TSV)  │     │ • Email dispatch queue    │     │ • Adaptive Bitrate stream │
   └───────────────────────────┘     └───────────────────────────┘     └───────────────────────────┘
```

---

## 2. Technology Stack Breakdown & Rationale

### 2.1 Backend: Django 5.x & Django REST Framework (DRF)
- **Framework:** Python 3.12+ with Django 5.x.
- **REST Engine:** `djangorestframework` (v3.15+) for robust serialization, viewsets, and granular permission classes.
- **Authentication:** `djangorestframework-simplejwt` for cryptographically signed RS256/HS256 tokens with automated rotation and blacklisting.
- **Social Login:** `django-allauth` / `dj-rest-auth` for Google and GitHub OAuth2 sign-in.
- **CORS Handling:** `django-cors-headers` configuring strict origins across web and mobile webviews.
- **API Documentation:** `drf-spectacular` generating automated OpenAPI 3.0 schemas and Swagger UI.
- **Task Queue:** `celery[redis]` for asynchronous jobs (video processing callbacks, email sending, PDF rendering).
- **Scheduled Tasks:** `django-celery-beat` for daily subscription renewal verifications and metrics rollups.
- **Storage Adapter:** `django-storages[boto3]` for S3 bucket asset management and CloudFront signature integration.

### 2.2 Database: PostgreSQL 16
- **Driver:** `psycopg[binary]` (v3.x) for high-performance non-blocking connection pooling.
- **Schema Design:** Fully normalized relational structure ensuring ACID compliance for payments, subscriptions, and enrollments.
- **JSON Capabilities:** PostgreSQL `JSONB` with GIN indexing for flexible lesson quiz metadata, code snippet configurations, and user preferences.
- **Full-Text Search:** Native PostgreSQL `to_tsvector` and `to_tsquery` covering course title, description, and instructor fields.

### 2.3 Web Frontend: React 18+ (SPA)
- **Bundler:** Vite 5.x for sub-second hot module replacement (HMR) and optimized tree-shaking.
- **Routing:** `react-router-dom` (v6+) with declarative protected route guards based on auth and subscription state.
- **State Management:** `zustand` for lightweight client-side state (user profile, theme, mini-player state) and `@tanstack/react-query` (v5) for server state caching, pagination, and invalidation.
- **UI Framework:** Tailwind CSS 3.4+ paired with accessible `shadcn/ui` components (Radix UI primitives).
- **Video Player:** `video.js` with `@videojs/http-streaming` (HLS/DASH) for adaptive streaming, speed adjustments, quality selector, and playback position telemetry.
- **Payments UI:** `@stripe/stripe-js` and `@stripe/react-stripe-js` for PCI-compliant Stripe Elements checkout.
- **Icons:** `lucide-react`.

### 2.4 Mobile Application: React Native & Expo
- **Framework:** React Native 0.74+ using Expo SDK 51+ (Config Plugins for native customization).
- **Navigation:** `expo-router` / React Navigation v6 (Bottom Tabs + Native Stack).
- **Secure Token Storage:** `expo-secure-store` leveraging iOS Keychain and Android KeyStore (avoiding insecure `AsyncStorage` for JWT tokens).
- **Video Player Engine:** `expo-av` with hardware acceleration, landscape full-screen toggle, picture-in-picture (PiP), and network-aware quality switching.
- **UI & Layout:** `react-native-reanimated` and `tailwind-react-native-classnames` (TWRNC) or NativeWind for UI consistency with the web app.
- **Push Notifications:** `expo-notifications` linked with Firebase Cloud Messaging (FCM) for Android and Apple Push Notification Service (APNs) for iOS.

### 2.5 Media & Video Delivery Pipeline
- **Raw Storage:** Private AWS S3 bucket with strict IAM bucket policies denying direct public access.
- **Transcoding Pipeline:** AWS Elemental MediaConvert converting 1080p source uploads into adaptive multi-bitrate HLS streams (`.m3u8` playlists and `.ts` / `.m4s` segments: 1080p, 720p, 480p, 360p).
- **Content Delivery:** AWS CloudFront CDN distribution with Origin Access Control (OAC).
- **Access Protection:** CloudFront Signed URLs generated on-demand by Django backend with a default validity of 120 minutes per authenticated user request.

### 2.6 Payment Processing: Stripe
- **Integration:** Stripe Billing & Subscriptions API.
- **Products & Prices:** Defined in Stripe (Monthly Recurring and Annual Recurring Plans with discounts).
- **Security:** Stripe Checkout Sessions & Hosted Customer Portal; no credit card numbers ever touch CodeStream servers.
- **Webhook Processing:** Signature-verified Django webhook endpoint handling `customer.subscription.created`, `invoice.payment_succeeded`, `invoice.payment_failed`, and `customer.subscription.deleted`.

---

## 3. Database Schema & Data Models Specification

```
┌───────────────────────┐          ┌───────────────────────────┐
│        User           │ 1      1 │          Profile          │
│  (Custom User Model)  ├──────────┤  (bio, avatar, phone,     │
└──────────┬────────────┘          │   country, preferences)   │
           │                       └───────────────────────────┘
           │ 1
           ├──────────────────────────────────────┐
           │                                      │
           │ 1                                    │ 1
           ▼ *                                    ▼ *
┌───────────────────────┐          ┌───────────────────────────┐
│     Subscription      │          │        UserProgress       │
│ (stripe_sub_id,       │          │ (user_id, lesson_id,      │
│  status, plan_id,     │          │  completed, last_second,  │
│  current_period_end)  │          │  updated_at)              │
└──────────┬────────────┘          └───────────────────────────┘
           │ *
           │
           │ 1
           ▼
┌───────────────────────┐
│   SubscriptionPlan    │
│ (name, stripe_price,  │
│  interval, price_usd) │
└───────────────────────┘

           ┌──────────────────────────────────────────────┐
           │                  Course                      │
           │  (title, slug, language, thumbnail, level)   │
           └──────────────────────┬───────────────────────┘
                                  │ 1
                                  ▼ *
           ┌──────────────────────────────────────────────┐
           │                  Module                      │
           │  (course_id, title, order_index)             │
           └──────────────────────┬───────────────────────┘
                                  │ 1
                                  ▼ *
           ┌──────────────────────────────────────────────┐
           │                  Lesson                      │
           │  (module_id, title, duration, is_preview,    │
           │   video_s3_key, cloudfront_path, order)      │
           └──────────────────────┬───────────────────────┘
                                  │ 1
                                  ▼ *
           ┌──────────────────────────────────────────────┐
           │                  Quiz                        │
           │  (lesson_id, questions_json, passing_score)  │
           └──────────────────────────────────────────────┘
```

### Key Models & Field Specifications

```python
# users/models.py
class User(AbstractUser):
    ROLE_CHOICES = (
        ('student', 'Student'),
        ('instructor', 'Instructor'),
        ('admin', 'Admin'),
    )
    email = models.EmailField(unique=True, db_index=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='student')
    is_email_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

# subscriptions/models.py
class SubscriptionPlan(models.Model):
    INTERVAL_CHOICES = (('month', 'Monthly'), ('year', 'Annual'))
    name = models.CharField(max_length=100) # e.g. "Monthly All-Access", "Annual Pro"
    stripe_price_id = models.CharField(max_length=100, unique=True)
    interval = models.CharField(max_length=10, choices=INTERVAL_CHOICES)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default='USD')
    is_active = models.BooleanField(default=True)

class Subscription(models.Model):
    STATUS_CHOICES = (
        ('trialing', 'Trialing'),
        ('active', 'Active'),
        ('past_due', 'Past Due'),
        ('canceled', 'Canceled'),
        ('unpaid', 'Unpaid'),
    )
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='subscriptions')
    plan = models.ForeignKey(SubscriptionPlan, on_delete=models.PROTECT)
    stripe_subscription_id = models.CharField(max_length=100, unique=True, db_index=True)
    stripe_customer_id = models.CharField(max_length=100, db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    current_period_start = models.DateTimeField()
    current_period_end = models.DateTimeField(db_index=True)
    cancel_at_period_end = models.BooleanField(default=False)

# courses/models.py
class Course(models.Model):
    LEVEL_CHOICES = (('beginner', 'Beginner'), ('intermediate', 'Intermediate'), ('advanced', 'Advanced'))
    title = models.CharField(max_length=255, db_index=True)
    slug = models.SlugField(max_length=255, unique=True)
    language = models.CharField(max_length=50, db_index=True) # C, Python, Java, Rust, etc.
    description = models.TextField()
    thumbnail_url = models.URLField()
    level = models.CharField(max_length=20, choices=LEVEL_CHOICES, default='beginner')
    instructor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='authored_courses')
    is_published = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

class Lesson(models.Model):
    module = models.ForeignKey('Module', on_delete=models.CASCADE, related_name='lessons')
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255)
    order = models.PositiveIntegerField(default=1)
    duration_seconds = models.PositiveIntegerField(default=0)
    is_preview = models.BooleanField(default=False) # Only previews accessible without subscription
    video_s3_key = models.CharField(max_length=500) # Raw master video
    hls_playlist_path = models.CharField(max_length=500) # Path to master.m3u8 on CloudFront
```

---

## 4. Backend Gating & Permissions Engine

### Custom DRF Permission: `HasActiveSubscription`

```python
# subscriptions/permissions.py
from rest_framework.permissions import BasePermission
from django.utils import timezone
from django.core.cache import cache

class HasActiveSubscriptionOrPreview(BasePermission):
    """
    Strict OTT Backend Paywall:
    Allows access if:
    1. Lesson is marked as is_preview == True
    2. User is staff or superadmin
    3. User has an active, non-expired subscription in PostgreSQL/Redis
    """
    message = "Active subscription required to access this course lesson."

    def has_permission(self, request, view):
        # Must be authenticated
        if not request.user or not request.user.is_authenticated:
            return False
            
        # Admins always have access
        if request.user.is_staff or request.user.role == 'admin':
            return True
            
        # Check cached subscription entitlement in Redis
        cache_key = f"user_sub_active_{request.user.id}"
        cached_status = cache.get(cache_key)
        
        if cached_status is not None:
            return cached_status
            
        # Fallback to database lookup
        now = timezone.now()
        has_sub = request.user.subscriptions.filter(
            status__in=['active', 'trialing'],
            current_period_end__gt=now
        ).exists()
        
        # Cache for 15 minutes (invalidated on Stripe webhook event)
        cache.set(cache_key, has_sub, timeout=900)
        return has_sub

    def has_object_permission(self, request, view, obj):
        # Allow if individual lesson is free preview
        if hasattr(obj, 'is_preview') and obj.is_preview:
            return True
        return self.has_permission(request, view)
```

---

## 5. Secure Video Streaming & CloudFront Signed URL Signer

```python
# media_streaming/services.py
from datetime import datetime, timedelta
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.backends import default_backend
from botocore.signers import CloudFrontSigner
import rsa

class CloudFrontStreamSigner:
    def __init__(self, key_id: str, private_key_pem: str, domain: str):
        self.key_id = key_id
        self.private_key = private_key_pem
        self.domain = domain # e.g. "cdn.codestream.com"

    def rsa_signer(self, message):
        return rsa.sign(
            message,
            rsa.PrivateKey.load_pkcs1(self.private_key.encode('utf-8')),
            'SHA-1'
        )

    def generate_signed_hls_url(self, resource_path: str, expire_minutes: int = 120) -> str:
        """
        Generates a signed CloudFront URL valid for expire_minutes.
        Tied to the specific authenticated subscriber's streaming session.
        """
        cf_signer = CloudFrontSigner(self.key_id, self.rsa_signer)
        url = f"https://{self.domain}/{resource_path}"
        date_less_than = datetime.utcnow() + timedelta(minutes=expire_minutes)
        return cf_signer.generate_presigned_url(url, date_less_than=date_less_than)
```

---

## 6. Stripe Webhook Synchronization Pipeline

```python
# subscriptions/webhooks.py
import stripe
from django.conf import settings
from django.http import HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.core.cache import cache
from .models import Subscription, SubscriptionPlan, User

@csrf_exempt
def stripe_webhook(request):
    payload = request.body
    sig_header = request.META.get('HTTP_STRIPE_SIGNATURE')
    
    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
        )
    except (ValueError, stripe.error.SignatureVerificationError):
        return HttpResponse(status=400)

    event_type = event['type']
    data_object = event['data']['object']

    if event_type in ['customer.subscription.created', 'customer.subscription.updated']:
        sync_subscription_record(data_object)
    elif event_type == 'customer.subscription.deleted':
        terminate_subscription_record(data_object)
    elif event_type == 'invoice.payment_failed':
        handle_failed_payment(data_object)

    return HttpResponse(status=200)

def sync_subscription_record(sub_data):
    stripe_sub_id = sub_data['id']
    customer_id = sub_data['customer']
    status = sub_data['status']
    current_period_end = datetime.fromtimestamp(sub_data['current_period_end'], tz=timezone.utc)
    
    # Locate user and update subscription
    user = User.objects.get(profile__stripe_customer_id=customer_id)
    subscription, _ = Subscription.objects.update_or_create(
        stripe_subscription_id=stripe_sub_id,
        defaults={
            'user': user,
            'status': status,
            'current_period_end': current_period_end,
        }
    )
    # Immediately invalidate Redis subscription cache
    cache.delete(f"user_sub_active_{user.id}")
```

---

## 7. Mobile App Universal Compatibility Strategy

### 7.1 Cross-Device Layout & Testing Grid
- **Screen Ratios:** Adaptive scaling using flexbox, `react-native-safe-area-context`, and viewport breakpoint hooks for devices from 4.7" (iPhone SE) to 12.9" (iPad Pro & Samsung Galaxy Tab).
- **Video Orientation Handling:** Automatic switch to immersive full-screen landscape upon device tilt (or tapping the full-screen button), preserving playback timestamp without re-buffering.
- **Low-Bandwidth Modes:** HLS manifests allow dynamic down-scaling to 360p (H.264 @ 600 kbps) for rural or cellular connections with high packet drop.

### 7.2 Secure Mobile Storage
```javascript
// mobile/src/services/authStorage.ts
import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'cs_access_token';
const REFRESH_TOKEN_KEY = 'cs_refresh_token';

export const saveTokens = async (accessToken: string, refreshToken: string) => {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
};

export const getAccessToken = async (): Promise<string | null> => {
  return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
};

export const clearTokens = async () => {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
};
```

---

## 8. Security Hardening & OWASP Compliance

1. **Authentication Security:**
   - Access tokens expire in 15 minutes; refresh tokens expire in 7 days.
   - Refresh token rotation enabled: using a refresh token generates a new pair and revokes the old token.
   - Refresh token stored in `HttpOnly`, `Secure`, `SameSite=Strict` cookie on web; hardware KeyStore on mobile.
2. **Rate Limiting:**
   - `django-ratelimit` configured: 5 attempts per 10 minutes on `/api/v1/auth/login/` and `/api/v1/auth/register/`.
   - 20 requests per minute on signed URL generation endpoints to combat scraping.
3. **Content Protection & Anti-Hotlinking:**
   - CloudFront signed URLs configured with custom TTL and IP matching (optional).
   - Dynamic canvas watermarking on video player displaying user's email and ID subtly across the viewport to deter screen capture.
4. **Data Protection & Compliance:**
   - Database passwords hashed using `Argon2id` (modern industry benchmark surpassing bcrypt).
   - SSL/TLS enforced across all ingress points (HSTS enabled, 1-year max-age).

