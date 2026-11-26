# Project Master Plan & Product Requirement Document (PRD)

**Project Name:** CodeStream (MTS Courses)  
**Business Model:** Subscription-Based "All-You-Can-Learn" OTT Platform for Programming Education  
**Document Version:** 1.0.0  
**Target Delivery:** Web Application & Universal Mobile Application (iOS & Android)  
**Primary Architect:** Principal Systems Architect & Lead Product Designer  

---

## 1. Executive Summary & Vision

CodeStream is a next-generation online programming education platform architected around an **Over-The-Top (OTT) subscription model**—analogous to Netflix or Spotify, but engineered specifically for software engineering education. 

### Core Differentiator: Pure OTT All-Access Model
Unlike traditional e-learning marketplaces (e.g., Udemy, Coursera) where learners purchase individual, siloed courses:
- **Zero Per-Course Purchases:** Users do not buy courses individually.
- **One Subscription, Unlimited Access:** A single active subscription (Monthly or Annual) unlocks instant, unrestricted access to the complete catalog of programming curricula (C, C++, Python, Java, Go, Rust, JavaScript/TypeScript, Full Stack, Systems Engineering, Data Structures & Algorithms, DevOps, and more).
- **Strict Server-Side Paywall:** Unsubscribed users can browse marketing pages, course syllabi, and sample preview lessons. Full course videos, source code files, interactive quizzes, and certification tracks are strictly gated behind backend-verified subscription checks.

---

## 2. Problem Statement & Market Opportunity

| Traditional E-Learning Friction | CodeStream OTT Solution |
| :--- | :--- |
| **High Cumulative Cost:** Buying 5–10 courses for a full curriculum costs \$300–\$1000+. | **Predictable Flat Pricing:** Low recurring subscription gives access to all tracks. |
| **Inconsistent Quality:** Courses are produced by hundreds of fragmented creators with disparate quality. | **Vetted & Standardized:** High-production, vetted, modular curriculum with consistent pedagogical structure. |
| **Outdated Content:** Once bought, courses often rot without updates. | **Living Content Library:** Continuously updated library with new languages, modern versions, and framework updates. |
| **Fragmented Mobile Experience:** Many course platforms offer poor or broken mobile apps. | **Native Multi-Platform Parity:** Optimized streaming, offline bookmarking, and progress sync across Web, iOS, and Android devices. |

---

## 3. Product Goals & Objectives

### 3.1 Business Goals
1. Establish recurring revenue predictability through Monthly and Annual subscription tiers.
2. Maximize Lifetime Value (LTV) and minimize subscriber churn through regular new course drops and learning paths.
3. Serve both domestic (India - UPI/RuPay/NetBanking via Stripe) and international markets (Cards, Apple Pay, Google Pay).

### 3.2 Technical & Security Goals
1. **Zero-Leakage Content Protection:** Video assets must never have public URLs; all streams are delivered via short-lived, cryptographically signed CloudFront CDN URLs tied to authenticated, subscribed sessions.
2. **Sub-Second API Response Times:** Redis caching for course structures, user session claims, and subscription entitlement flags.
3. **99.9% High Availability:** Decoupled architecture where video streaming load is offloaded to CDN edges, keeping Django backend API lightweight.
4. **Universal Device Compatibility:** Responsive web (desktop, laptop, tablet) and React Native mobile app tested across various Android screen densities and iOS form factors.

---

## 4. User Personas & Target Demographics

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Target Demographics                             │
├───────────────────┬─────────────────────────┬──────────────────────────┤
│ Computer Science  │ Self-Taught Developers  │ Working Software         │
│ College Students  │ & Career Switchers      │ Engineers                │
│ (Ages 18 - 23)    │ (Ages 22 - 38)          │ (Ages 24 - 45)           │
├───────────────────┼─────────────────────────┼──────────────────────────┤
│ Needs: C, C++,    │ Needs: Python, JS/TS,   │ Needs: Go, Rust, System  │
│ Java, DSA, OS,    │ React, Node, Web3,      │ Design, Kubernetes,      │
│ DBMS fundamentals │ Full-Stack portfolio    │ Microservices, Cloud     │
└───────────────────┴─────────────────────────┴──────────────────────────┘
```

---

## 5. Role-Based Access Control (RBAC) Matrix

Access control is enforced at both the API gateway / Django middleware layer and the database layer.

| Feature / Resource | Anonymous Guest | Registered (No Sub) | Active Subscriber | Instructor | Super Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Browse Course Catalog & Syllabi | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes |
| Watch Free Preview Lessons (Lesson 1) | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes |
| Watch Paid Video Lessons | ❌ No | ❌ No | ✅ Full Access | ✅ Own Courses | ✅ Full Access |
| Download Source Code & Materials | ❌ No | ❌ No | ✅ Full Access | ✅ Own Courses | ✅ Full Access |
| Attempt Lesson Quizzes | ❌ No | ❌ No | ✅ Full Access | ✅ Full Access | ✅ Full Access |
| Track Learning Progress & History | ❌ No | ❌ No | ✅ Full Access | ✅ Full Access | ✅ Full Access |
| Earn & Verify Course Certificates | ❌ No | ❌ No | ✅ Full Access | ❌ No | ✅ Full Access |
| Manage Billing & Subscriptions | ❌ No | ✅ View Plans | ✅ Upgrade/Cancel | ✅ View | ✅ Manage All |
| Upload & Edit Course Videos | ❌ No | ❌ No | ❌ No | ✅ Own Content | ✅ All Content |
| View Revenue & Platform Analytics | ❌ No | ❌ No | ❌ No | ❌ No | ✅ Full Access |
| Manage User Roles & Permissions | ❌ No | ❌ No | ❌ No | ❌ No | ✅ Full Access |

---

## 6. Strict OTT Backend Paywall & Subscription Enforcement Logic

To guarantee that only active subscribers can consume content:

```
[ Client Request: GET /api/v1/courses/{slug}/lessons/{id}/stream/ ]
                         │
                         ▼
        ┌──────────────────────────────────┐
        │  1. JWT Authentication Check     │
        │  Is token valid and non-expired? │
        └─────────────────┬────────────────┘
                          │ YES
                          ▼
        ┌──────────────────────────────────┐
        │  2. Free Preview Check           │
        │  Is lesson.is_preview == True?   │
        └───────┬──────────────────┬───────┘
                │ NO               │ YES ──> [ Generate Short-Lived Signed URL ]
                ▼                  
        ┌──────────────────────────────────────────────┐
        │  3. Role-Based Bypass Check                  │
        │  Is user.is_staff or user.role == 'admin'?   │
        └───────┬──────────────────────────────┬───────┘
                │ NO                           │ YES ──> [ Generate Short-Lived Signed URL ]
                ▼
        ┌──────────────────────────────────────────────┐
        │  4. Active Subscription Validation           │
        │  Check Redis Cache: sub:{user_id}:is_active  │
        │  If cache miss: Query PostgreSQL             │
        │  WHERE user = user                           │
        │    AND status IN ('active', 'trialing')      │
        │    AND current_period_end > NOW()            │
        └───────┬──────────────────────────────┬───────┘
                │ ACTIVE                       │ EXPIRED / NONE
                ▼                              ▼
  [ Generate CloudFront Signed URL ]      [ HTTP 403 Forbidden: "SUBSCRIPTION_REQUIRED" ]
  [ Expiration: 120 minutes ]             [ Payload contains pricing plans payload ]
  [ Return: Stream manifest URL ]
```

### Critical Enforcement Rules:
1. **Never Expose Direct S3 URIs:** The S3 bucket permissions are 100% private. Direct access is denied by bucket policy; only the CloudFront Origin Access Control (OAC) can read objects.
2. **Dynamic CloudFront Signed URLs / Cookies:** Django backend generates cryptographic signatures using a private RSA key pair. Signed URLs expire within 2 hours (`120 minutes`), preventing URL sharing across non-paying users.
3. **Concurrent Stream Limits:** Session monitoring restricts a single user token from running more than 2 simultaneous video streams, preventing account sharing.
4. **Subscription Webhook Synchronization:** Stripe events (`customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_succeeded`, `invoice.payment_failed`) immediately trigger state updates in PostgreSQL and invalidate the user's Redis entitlement cache.

---

## 7. Database Evaluation & Selection Rationale

### Choice: PostgreSQL 16 (Relational DBMS)

The user raised a critical question regarding database security, stability, and suitability:

| Evaluation Factor | PostgreSQL | MySQL | MongoDB | Rationale for CodeStream |
| :--- | :--- | :--- | :--- | :--- |
| **Financial / Subscription Integrity** | **ACID compliant** with robust transaction isolation levels | ACID compliant with InnoDB | Eventual consistency by default | Subscription states, payments, and enrollments require strict relational integrity. Partial writes can lead to unauthorized access. |
| **Django ORM Integration** | **Native First-Class Citizen** (full support for JSONB, ArrayField, Postgres search) | Standard ORM support | Requires third-party unmaintained engines | Django's most mature features (ArrayField, Full-Text Search, JSONField) are engineered specifically for PostgreSQL. |
| **Security Features** | Row-Level Security (RLS), SSL/TLS native, SCRAM-SHA-256 password hashing | Standard user grants | Role-based, historically weaker defaults | PostgreSQL offers enterprise-grade encryption at rest and in transit, SCRAM authentication, and fine-grained RLS. |
| **Course & Progress Analytics** | Complex relational joins between Users, Lessons, Progress, Quizzes, Certificates | Capable of joins, slower on high-concurrency window functions | Weak on complex joins; requires duplicate denormalization | Aggregating student progress across 500+ lessons per course requires fast relational joins and indexed foreign keys. |
| **Search Capabilities** | Built-in Full-Text Search (`tsvector`, `tsquery`, Trigram) | Basic full-text search | Search index requires Atlas or external | Allows instant search across course titles, descriptions, and transcripts without needing Elasticsearch on day 1. |

**Verdict:** **PostgreSQL** is selected as the secure, high-performance, and scalable database for CodeStream.

---

## 8. High-Level User Journeys

### 8.1 Student / Learner Journey
```
[ Visit Landing Page ] ──> [ Free Account Registration / Social Login ]
                                    │
               ┌────────────────────┴────────────────────┐
               ▼                                         ▼
   [ Browse Course Catalog ]                [ Click "Subscribe to Unlock All" ]
   [ Watch Lesson 1 Preview ]                            │
               │                                         ▼
               │                              [ Select Monthly / Annual Plan ]
               │                                         │
               │                                         ▼
               │                              [ Stripe Checkout Session ]
               │                                         │
               │                              [ Webhook confirms Payment ]
               │                                         │
               └───────────────> ◄───────────────────────┘
                                 │
                                 ▼
                     [ Instant Full OTT Access ]
                                 │
           ┌─────────────────────┼─────────────────────┐
           ▼                     ▼                     ▼
 [ Watch Python Track ]   [ Watch Java Track ]   [ Watch C Track ]
           │                     │                     │
           └─────────────────────┼─────────────────────┘
                                 │
                                 ▼
                     [ Complete Lessons & Quizzes ]
                                 │
                                 ▼
                     [ Progress Hits 100% ]
                                 │
                                 ▼
                [ Auto-Generate Verified Certificate ]
```

### 8.2 Instructor & Content Management Journey
```
[ Instructor Login ] ──> [ Instructor Dashboard ]
                                │
                                ▼
                   [ Create Course Draft ]
                   (Title, Slug, Language, Description)
                                │
                                ▼
                   [ Organize Modules & Lessons ]
                                │
                                ▼
                   [ Upload Raw Video (Direct S3 Multipart) ]
                                │
                                ▼
                   [ Celery Task: AWS MediaConvert Transcoding ]
                   (Converts to HLS 1080p, 720p, 480p, 360p)
                                │
                                ▼
                   [ Admin Review & Quality Gate ]
                                │
                                ▼
                   [ Publish to Live Platform Catalog ]
```

---

## 9. Platform Compatibility & Multi-Device Strategy

```
                          ┌─────────────────────────┐
                          │   Shared REST API       │
                          │   (Django REST / JWT)   │
                          └────────────┬────────────┘
                                       │
                ┌──────────────────────┴──────────────────────┐
                ▼                                             ▼
  ┌───────────────────────────┐                 ┌───────────────────────────┐
  │      React Web SPA        │                 │    React Native Mobile    │
  │  (Desktop, Tablet, PWA)   │                 │      (iOS & Android)      │
  ├───────────────────────────┤                 ├───────────────────────────┤
  │ • React 18 + Vite         │                 │ • Expo / React Native     │
  │ • Responsive Tailwind UI  │                 │ • Single universal code   │
  │ • Keyboard shortcuts      │                 │ • Hardware-accelerated    │
  │ • Code snippets / tabs    │                 │   video player (Expo AV)  │
  │ • PiP (Picture-in-Picture)│                 │ • Portrait / Landscape    │
  │ • Large screen workspace  │                 │ • Background audio sync   │
  └───────────────────────────┘                 └───────────────────────────┘
```

### Universal Compatibility Standards:
1. **Mobile Operating System Targets:**
   - **Android:** Android 8.0 (Oreo / API level 26) through Android 15+. Tested across HD, Full HD, and dynamic refresh screens (Samsung, Xiaomi, OnePlus, Pixel).
   - **iOS:** iOS 15.0 through iOS 18+. Tested on iPhones (SE to Pro Max) and iPad tablets.
2. **Adaptive Bitrate Streaming (HLS):**
   - Stream automatically switches between 1080p, 720p, 480p, and 360p based on user connection bandwidth (4G/5G/Wi-Fi), avoiding buffering.
3. **Token & Storage Security:**
   - **Web:** HttpOnly, Secure, SameSite cookies for refresh tokens; in-memory access token.
   - **Mobile:** Keystore (Android) and Keychain (iOS) via `Expo SecureStore` for JWT tokens.

---

## 10. Phased Roadmap & Release Strategy

### Phase 1: MVP & Core Subscription Engine (Months 1 - 2)
- PostgreSQL database schema, migrations, and indexing.
- Django REST backend with JWT authentication and RBAC permissions.
- Stripe subscription integration (Monthly & Annual) + webhook event processor.
- S3 + CloudFront private media streaming pipeline with signed URLs.
- React Web SPA: Course browsing, video player with playback progress sync, pricing page, checkout.
- Initial course catalog: C Programming, Python Fundamentals, Java Mastery.

### Phase 2: Universal Mobile App Launch (Months 3 - 4)
- React Native (iOS & Android) application development.
- Secure storage integration (Keychain/Keystore).
- Landscape/portrait auto-rotation video player with 10s skip and speed controls (0.75x to 2x).
- Cross-platform progress synchronization (start on mobile, resume on web seamlessly).
- Push notifications for new course launches and study reminders (Firebase FCM / Expo Notifications).

### Phase 3: Interactive Learning & Gamification (Months 5 - 6)
- Lesson-level quizzes with code-evaluation multiple-choice questions.
- Automated certificate generation engine (cryptographically verified PDF + unique URL).
- Downloadable lesson resources (exercise starter code, cheat sheets).
- Search optimization with PostgreSQL Full-Text Search.

### Phase 4: Enterprise Scale, Localization & Analytics (Months 7+)
- Instructor onboarding and revenue-share / royalty dashboard.
- Dual payment gateway support: Stripe (Global) + Razorpay (India local payment methods).
- ElasticSearch integration for multi-language syntax search.
- Enterprise B2B team licensing tier (Group subscriptions).

---

## 11. Key Performance Indicators (KPIs)

1. **Monthly Recurring Revenue (MRR) & Annual Run Rate (ARR)**
2. **Visitor-to-Subscriber Conversion Rate:** Target > 3.5%
3. **Monthly Churn Rate:** Target < 4.0%
4. **Course Completion Rate:** Target > 25% (industry standard is ~10%)
5. **Video Playback Quality of Experience (QoE):** < 0.5% buffering interruption rate.

