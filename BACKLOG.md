# Product Engineering Backlog & Sprint Roadmap (BACKLOG.md)

**Project Name:** CodeStream (MTS Courses)  
**Methodology:** Agile Scrum  
**Document Version:** 1.0.0  
**Priority Legend:**  
- 🔴 **P0 (Blocker / MVP):** Must be completed for initial launch  
- 🟠 **P1 (High):** Critical core capability  
- 🟡 **P2 (Medium):** Value-add enhancement  
- 🟢 **P3 (Future / Nice-to-Have):** Post-launch expansion  

**Effort Sizing Legend:**  
- **XS:** 1–3 hours  
- **S:** 0.5–1 day  
- **M:** 2–3 days  
- **L:** 1 sprint week  
- **XL:** Multi-week epic  

---

## Sprint Overview Summary

| Epic ID | Epic Name | Priority | Total Stories | Target Phase |
| :--- | :--- | :---: | :---: | :---: |
| **EPIC-01** | Infrastructure, Repository Setup & CI/CD Pipeline | 🔴 P0 | 4 | Phase 1 (MVP) |
| **EPIC-02** | User Authentication, Security & RBAC Enforcement | 🔴 P0 | 6 | Phase 1 (MVP) |
| **EPIC-03** | PostgreSQL Database Modeling & Schema Migrations | 🔴 P0 | 4 | Phase 1 (MVP) |
| **EPIC-04** | OTT Subscription Engine & Stripe Webhook Pipeline | 🔴 P0 | 7 | Phase 1 (MVP) |
| **EPIC-05** | Course & Curriculum CMS (Admin & Instructor) | 🔴 P0 | 6 | Phase 1 (MVP) |
| **EPIC-06** | Secure Media Pipeline & CloudFront HLS Streaming | 🔴 P0 | 5 | Phase 1 (MVP) |
| **EPIC-07** | React Web Application (SPA UI/UX & Player) | 🔴 P0 | 7 | Phase 1 (MVP) |
| **EPIC-08** | React Native Universal Mobile App (iOS & Android) | 🟠 P1 | 8 | Phase 2 (Mobile) |
| **EPIC-09** | Learning Telemetry, Quizzes & Certification Engine | 🟠 P1 | 5 | Phase 3 (Learning) |
| **EPIC-10** | Multi-Channel Notifications (Email & Mobile Push) | 🟡 P2 | 4 | Phase 3 (Learning) |
| **EPIC-11** | Admin Analytics, Revenue Reports & Audit Logs | 🟡 P2 | 4 | Phase 4 (Scale) |
| **EPIC-12** | QA Automation, Security Audits & Production Deploy | 🔴 P0 | 5 | Phase 1 (MVP) |

---

## Detailed Epics & User Stories

### EPIC-01: Infrastructure, Repository Setup & CI/CD Pipeline
*Set up repository architecture, monorepo/polyrepo structure, local containerization, and automated GitHub Actions pipelines.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-101** | **Monorepo / Workspace Architecture Setup**<br>*As a developer*, I want a clean repo structure with backend, web, and mobile folders so that development is modular and consistent. | 🔴 P0 | S | `[ ] Ready` |
| **CS-102** | **Dockerized Local Development Environment**<br>*As a developer*, I want `docker-compose.yml` orchestrating Django, PostgreSQL 16, and Redis 7 so that local setup requires a single command. | 🔴 P0 | M | `[ ] Ready` |
| **CS-103** | **Continuous Integration (CI) with GitHub Actions**<br>*As a team lead*, I want automated linting (flake8, black, eslint) and test runners on every Pull Request to maintain code quality. | 🔴 P0 | S | `[ ] Ready` |
| **CS-104** | **Nginx & Reverse Proxy Configuration**<br>*As a DevOps engineer*, I want Nginx configured with SSL, gzip compression, and rate limiting rules for production ingress. | 🟠 P1 | M | `[ ] Ready` |

---

### EPIC-02: User Authentication, Security & RBAC Enforcement
*Implement secure user registration, login, JWT token rotation, social login, and role-based permissions.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-201** | **Custom User Model & Database Migration**<br>*As a system*, I want an extensible `User` model using email as the primary identifier with role designations (`student`, `instructor`, `admin`). | 🔴 P0 | S | `[ ] Ready` |
| **CS-202** | **JWT Authentication Engine with Token Rotation**<br>*As a user*, I want secure login returning a 15-minute access token and a 7-day auto-rotating refresh token. | 🔴 P0 | M | `[ ] Ready` |
| **CS-203** | **OAuth2 Social Login (Google & GitHub)**<br>*As a developer*, I want to log in using my GitHub or Google account with a single click. | 🟠 P1 | M | `[ ] Ready` |
| **CS-204** | **Password Reset & Email Verification**<br>*As a user*, I want to securely verify my email address and reset my password via time-limited signed tokens. | 🟠 P1 | M | `[ ] Ready` |
| **CS-205** | **Strict RBAC Middleware & DRF Permissions**<br>*As an admin*, I want role-based endpoint protection preventing students or instructors from accessing unauthorized routes. | 🔴 P0 | S | `[ ] Ready` |
| **CS-206** | **Brute-Force Rate Limiting (OWASP)**<br>*As a security engineer*, I want login and registration endpoints throttled to 5 attempts per 10 minutes per IP. | 🔴 P0 | XS | `[ ] Ready` |

---

### EPIC-03: PostgreSQL Database Modeling & Schema Migrations
*Design, index, and migrate the relational database models for courses, modules, lessons, and progress tracking.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-301** | **Course, Module & Lesson Schema Design**<br>*As a content creator*, I want relational models with slugs, ordering indexes, preview flags, and HLS manifest keys. | 🔴 P0 | M | `[ ] Ready` |
| **CS-302** | **Subscription & Plan Relational Models**<br>*As a system*, I want robust subscription tables storing Stripe customer IDs, period dates, and status enum types. | 🔴 P0 | S | `[ ] Ready` |
| **CS-303** | **Student Progress & Telemetry Schema**<br>*As a student*, I want my lesson watch time and completion status recorded with foreign key constraints. | 🔴 P0 | S | `[ ] Ready` |
| **CS-304** | **PostgreSQL Indexing & Full-Text Search Config**<br>*As a user*, I want fast keyword searching across course titles and descriptions using `tsvector` indexes. | 🟠 P1 | S | `[ ] Ready` |

---

### EPIC-04: OTT Subscription Engine & Stripe Webhook Pipeline
*Implement the core business engine: subscription checkout, automatic recurring billing, and strict server-side paywall gating.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-401** | **Subscription Plan Definitions in Stripe & DB**<br>*As a product manager*, I want Monthly and Annual subscription plans synchronized between Stripe and PostgreSQL. | 🔴 P0 | S | `[ ] Ready` |
| **CS-402** | **Stripe Checkout Session API Integration**<br>*As a student*, I want to be redirected to a secure Stripe Checkout page to subscribe to the all-access catalog. | 🔴 P0 | M | `[ ] Ready` |
| **CS-403** | **Stripe Webhook Signature Verification Endpoint**<br>*As a backend service*, I want an idempotent, signature-verified webhook listener processing Stripe lifecycle events. | 🔴 P0 | M | `[ ] Ready` |
| **CS-404** | **Strict OTT Access Paywall Permission Class**<br>*As a platform owner*, I want an uncompromised permission class (`HasActiveSubscriptionOrPreview`) that blocks non-subscribers from streaming full lessons. | 🔴 P0 | M | `[ ] Ready` |
| **CS-405** | **Redis Entitlement Caching Layer**<br>*As an architect*, I want active subscription status cached in Redis for fast authorization checks, invalidated immediately via webhooks. | 🔴 P0 | S | `[ ] Ready` |
| **CS-406** | **Stripe Customer Portal Integration**<br>*As a subscriber*, I want to easily update payment methods, view past invoices, or cancel my renewal via Stripe's hosted portal. | 🟠 P1 | S | `[ ] Ready` |
| **CS-407** | **Failed Payment Grace Period & Churn Mitigation**<br>*As a system*, I want past-due subscriptions flagged with a 3-day grace period and automated payment retry alerts. | 🟠 P1 | M | `[ ] Ready` |

---

### EPIC-05: Course & Curriculum CMS (Admin & Instructor)
*Build the administration and creator tools to curate, organize, and publish programming courses.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-501** | **Curriculum Hierarchy Management API**<br>*As an admin*, I want CRUD endpoints to create courses (C, Python, Java, etc.), organize modules, and reorder lessons. | 🔴 P0 | M | `[ ] Ready` |
| **CS-502** | **S3 Pre-Signed Multipart Direct Video Upload**<br>*As an instructor*, I want to upload raw 4K/1080p lesson videos directly from browser to S3 via pre-signed multipart URLs. | 🔴 P0 | L | `[ ] Ready` |
| **CS-503** | **Course Publication Workflow & Quality Review**<br>*As an admin*, I want a draft/published toggle ensuring courses are only visible to students after quality approval. | 🔴 P0 | S | `[ ] Ready` |
| **CS-504** | **Source Code Asset Attachment Management**<br>*As an instructor*, I want to attach downloadable zip files (starter code, completed code) to individual lessons. | 🟠 P1 | S | `[ ] Ready` |
| **CS-505** | **Custom Django Admin Portal Polish**<br>*As an operations lead*, I want the Django Admin interface customized with search, filters, inline lessons, and user management. | 🔴 P0 | S | `[ ] Ready` |
| **CS-506** | **Lesson Free Preview Flag Controller**<br>*As a marketer*, I want the ability to toggle `is_preview = True` on select lessons (e.g., Lesson 1) to convert guests. | 🔴 P0 | XS | `[ ] Ready` |

---

### EPIC-06: Secure Media Pipeline & CloudFront HLS Streaming
*Build zero-leakage media distribution using AWS MediaConvert, S3, CloudFront, and dynamic cryptographic signing.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-601** | **AWS MediaConvert HLS Transcoding Pipeline**<br>*As a system*, I want uploaded MP4 videos automatically transcoded into multi-bitrate HLS streams (1080p, 720p, 480p, 360p). | 🔴 P0 | L | `[ ] Ready` |
| **CS-602** | **CloudFront Distribution with Origin Access Control (OAC)**<br>*As a security architect*, I want S3 media completely isolated, accessible only through CloudFront edge caches. | 🔴 P0 | M | `[ ] Ready` |
| **CS-603** | **CloudFront Dynamic Signed URL Generator**<br>*As a backend service*, I want an endpoint generating time-limited (120 min) signed URLs for verified active subscribers. | 🔴 P0 | M | `[ ] Ready` |
| **CS-604** | **Playback Position Heartbeat API**<br>*As a student*, I want my playback timestamp updated every 10 seconds so I can resume watching seamlessly on any device. | 🔴 P0 | S | `[ ] Ready` |
| **CS-605** | **Forensic Video Canvas Watermarking**<br>*As a creator*, I want subtle user email watermarks rendered over video playback to prevent screen recording piracy. | 🟠 P1 | M | `[ ] Ready` |

---

### EPIC-07: React Web Application (SPA UI/UX & Player)
*Develop a responsive, high-performance web interface built with React 18, Vite, and Tailwind CSS.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-701** | **Responsive Design System & Component Library**<br>*As a user*, I want a clean dark-mode UI built with Tailwind and shadcn/ui that works on 4K monitors, laptops, and tablets. | 🔴 P0 | M | `[ ] Ready` |
| **CS-702** | **Course Catalog & Filtering by Language**<br>*As a learner*, I want to browse courses filtered by programming language (C, Python, Java) and difficulty level. | 🔴 P0 | M | `[ ] Ready` |
| **CS-703** | **OTT Video Player with HLS Adaptive Bitrate**<br>*As a viewer*, I want an uninterrupted streaming video player with speed controls (0.75x to 2x), 10s skip, and quality selectors. | 🔴 P0 | L | `[ ] Ready` |
| **CS-704** | **OTT Subscription Paywall Modal & Pricing Cards**<br>*As an unsubscribed user*, I want a high-converting pricing modal showing Monthly vs Annual savings when I click locked lessons. | 🔴 P0 | M | `[ ] Ready` |
| **CS-705** | **Curriculum Sidebar with Real-Time Progress Checkmarks**<br>*As a student*, I want a collapsible course outline showing which lessons are completed and which is currently playing. | 🔴 P0 | M | `[ ] Ready` |
| **CS-706** | **Interactive Code Snippet Viewer & Tabbed Notes**<br>*As a coder*, I want syntax-highlighted code tabs next to the video player for copying and reviewing lesson code. | 🟠 P1 | M | `[ ] Ready` |
| **CS-707** | **Student Dashboard: Continue Watching & Stats**<br>*As a returning student*, I want a "Jump Back In" hero card on my dashboard that opens my last-watched video instantly. | 🔴 P0 | M | `[ ] Ready` |

---

### EPIC-08: React Native Universal Mobile App (iOS & Android)
*Develop a native mobile app ensuring complete device compatibility, hardware playback acceleration, and cross-platform synchronization.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-801** | **Expo / React Native Universal Project Scaffold**<br>*As a mobile developer*, I want a modular architecture supporting iOS 15+ and Android 8+ (API 26) with shared API clients. | 🟠 P1 | M | `[ ] Ready` |
| **CS-802** | **Hardware-Backed Secure Token Storage (SecureStore)**<br>*As a security engineer*, I want JWT tokens encrypted in iOS Keychain and Android KeyStore to prevent token extraction. | 🟠 P1 | S | `[ ] Ready` |
| **CS-803** | **Native Video Streaming with Auto-Landscape Rotation**<br>*As a mobile viewer*, I want video playback that smoothly flips into full-screen landscape mode on phone tilt without stuttering. | 🟠 P1 | L | `[ ] Ready` |
| **CS-804** | **Cross-Platform Playback State Synchronization**<br>*As a learner*, I want to pause a video on my phone and resume at the exact second on my desktop web browser. | 🟠 P1 | M | `[ ] Ready` |
| **CS-805** | **Mobile Course Browsing & Curriculum Navigation**<br>*As a mobile user*, I want fast, native bottom-tab navigation across Catalog, Search, My Learning, and Profile. | 🟠 P1 | M | `[ ] Ready` |
| **CS-806** | **Mobile Subscription In-App Flow**<br>*As a mobile user*, I want an in-app subscription flow (or secure web checkout redirect) to activate my all-access pass. | 🟠 P1 | M | `[ ] Ready` |
| **CS-807** | **Offline Video Playback Research & DRM Prep**<br>*As a commuter*, I want research and architectural spike for encrypted offline video downloads via HLS FairPlay/Widevine. | 🟢 P3 | L | `[ ] Ready` |
| **CS-808** | **Universal Device Compatibility Testing & Tablet Support**<br>*As a QA engineer*, I want the app tested across low-end Android phones, notch displays, and iPad tablets. | 🟠 P1 | M | `[ ] Ready` |

---

### EPIC-09: Student Progress Tracking, Quizzes & Certification Engine
*Build interactive learning reinforcement through module quizzes, progress tracking, and verifiable certificates.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-901** | **Lesson Completion Automatic State Machine**<br>*As a student*, I want a lesson automatically marked completed when I watch > 90% of its duration. | 🟠 P1 | S | `[ ] Ready` |
| **CS-902** | **Lesson Quiz Engine (Multiple Choice & Code Output)**<br>*As a student*, I want to test my knowledge with quick quizzes after lessons, receiving instant score feedback. | 🟠 P1 | M | `[ ] Ready` |
| **CS-903** | **Course Completion Calculation & Certificate Generation**<br>*As a student*, I want an automated PDF certificate generated via Celery once 100% of lessons and quizzes are passed. | 🟠 P1 | M | `[ ] Ready` |
| **CS-904** | **Public Certificate Verification Page**<br>*As an employer*, I want to enter a unique certificate ID or scan a QR code to verify a student's completion credentials. | 🟠 P1 | S | `[ ] Ready` |
| **CS-905** | **Course Discussion & Q&A Forum Thread**<br>*As a student*, I want to ask questions under specific lessons and receive answers from instructors or peers. | 🟡 P2 | L | `[ ] Ready` |

---

### EPIC-10: Multi-Channel Notifications (Email & Mobile Push)
*Implement event-driven transactional emails and mobile push notifications to drive student engagement.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-1001** | **Celery & SendGrid / AWS SES Transactional Email Engine**<br>*As a system*, I want async email dispatch for welcome emails, payment receipts, and certificate delivery. | 🟡 P2 | S | `[ ] Ready` |
| **CS-1002** | **Firebase Cloud Messaging (FCM) & Expo Push Setup**<br>*As a mobile user*, I want push notifications alerting me when a new course in my favorite language is added. | 🟡 P2 | M | `[ ] Ready` |
| **CS-1003** | **Subscription Expiry & Renewal Warning Reminders**<br>*As a subscriber*, I want automated notifications 3 days before my annual subscription renews or if my card payment fails. | 🟡 P2 | S | `[ ] Ready` |
| **CS-1004** | **Study Habit Reminders ("Streak Maintenance")**<br>*As a student*, I want optional weekly reminders encouraging me to continue my unfinished programming courses. | 🟢 P3 | S | `[ ] Ready` |

---

### EPIC-11: Admin Analytics, Revenue Reports & Audit Logs
*Provide executives and operations teams with real-time financial metrics, subscriber churn rates, and content telemetry.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-1101** | **MRR / ARR & Subscriber Metrics Dashboard**<br>*As a business owner*, I want a dashboard displaying Monthly Recurring Revenue, active subscriber count, and churn rate. | 🟡 P2 | M | `[ ] Ready` |
| **CS-1102** | **Course Popularity & Drop-Off Analytics**<br>*As an instructor*, I want heatmaps showing which lessons have high drop-offs to improve curriculum quality. | 🟡 P2 | M | `[ ] Ready` |
| **CS-1103** | **Security Audit Logs & Concurrent Session Tracker**<br>*As a security admin*, I want an audit log tracking login IPs, multiple simultaneous streams, and potential account sharing. | 🟠 P1 | M | `[ ] Ready` |
| **CS-1104** | **User Management & Subscription Override Console**<br>*As a support rep*, I want the ability to grant complimentary trial access, cancel subscriptions, or issue refunds. | 🟡 P2 | S | `[ ] Ready` |

---

### EPIC-12: QA Automation, Security Audits & Production Deploy
*Execute comprehensive automated testing, load testing, penetration testing, and production deployment.*

| Story ID | Story Title & Description | Priority | Effort | Status |
| :--- | :--- | :---: | :---: | :---: |
| **CS-1201** | **Backend Test Suite (pytest-django)**<br>*As a QA engineer*, I want > 85% test coverage covering auth views, paywall permission classes, and Stripe webhook handling. | 🔴 P0 | L | `[ ] Ready` |
| **CS-1202** | **E2E Playwright Automation (Web Subscription Flow)**<br>*As a developer*, I want end-to-end tests validating user registration -> subscription checkout -> video streaming. | 🔴 P0 | M | `[ ] Ready` |
| **CS-1203** | **OWASP Penetration Test & Security Hardening**<br>*As a security auditor*, I want automated checks for SQL injection, XSS, CSRF, insecure CORS, and signed URL leakage. | 🔴 P0 | M | `[ ] Ready` |
| **CS-1204** | **Production AWS / DigitalOcean Deployment Pipeline**<br>*As a DevOps lead*, I want zero-downtime deployment configuring RDS PostgreSQL, ElastiCache Redis, and Docker containers. | 🔴 P0 | L | `[ ] Ready` |
| **CS-1205** | **Sentry Error Tracking & CloudWatch Observability**<br>*As an SRE*, I want real-time exception alerting via Sentry and API latency dashboards via AWS CloudWatch. | 🔴 P0 | S | `[ ] Ready` |

