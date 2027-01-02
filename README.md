# MadhuTechSkills

Subscription-based engineering education platform delivering structured programming courses, adaptive HLS video streaming, interactive quizzes, progress tracking, and verifiable PDF certificates.

## Architecture

```
                         ┌──────────────────────────────┐
                         │  course.madhutechskills.com  │
                         │  Web SPA (Cloudflare Worker) │
                         └──────────────┬───────────────┘
                                        │ HTTPS (JWT Bearer)
                                        ▼
┌───────────────────────────┐   ┌───────────────────────────────┐
│  Private Owner Analytics  │   │    api.madhutechskills.com    │
│  admin/frontend (React)   │   │   Nginx → Gunicorn (Django 5) │
│  SSH Tunnel :8081 only    │   └───────┬───────────┬───────────┘
└──────────────┬────────────┘           │           │
               │                        ▼           ▼
               │                ┌──────────────┐  ┌──────────────┐
               └───────────────►│ PostgreSQL 16│  │   Redis 7 +  │
                                └──────────────┘  │   Celery 5   │
                                                  └──────────────┘

External Services:
• Video Streaming & Storage: Bunny.net (token-signed HLS URLs)
• Email / OTP Delivery:      Resend SMTP (plain-text 6-digit OTP)
• Authentication:            SimpleJWT (HS256) + Firebase Auth (Google)
• Billing:                   Stripe Subscriptions & Webhooks
• DNS & Edge TLS:            Cloudflare (domain registered on Hostinger)
```

## Project Structure

```text
MTS-Courses/
├── backend/                  # Django 5 + DRF REST API
│   ├── config/               # Settings (base, development, production), URLs, Celery
│   ├── users/                # Custom user model, JWT, OTP, Firebase Auth
│   ├── subscriptions/        # Plans, checkout, webhooks, access guards
│   ├── courses/              # Courses, modules, lessons, quizzes, progress, certificates
│   ├── media_streaming/      # Bunny.net token-signed HLS delivery & stream limits
│   ├── core/                 # Health/readiness checks & shared exception handling
│   ├── Dockerfile            # Production multi-stage image (build from repo root)
│   └── entrypoint.sh         # DB wait, optional migrations & collectstatic
├── web/                      # Student Web App (React 19, Vite, TS, Tailwind CSS v4)
│   ├── public/_headers       # Cloudflare security & caching headers
│   ├── Dockerfile            # Production Nginx image (build from repo root)
│   └── nginx.conf
├── admin/                    # Isolated private owner-only analytics system
│   ├── backend/              # Django app (admin_analytics) — 2FA + Excel (.xlsx) export
│   └── frontend/             # React 19 + Bootstrap 5 + Chart.js dashboard
├── sandbox/                  # Isolated CompileBox code execution service (separate EC2)
├── mobile/                   # React Native app (Expo)
├── nginx/
│   ├── nginx.api-only.conf   # EC2 proxy when web/ is hosted on Cloudflare
│   └── nginx.conf            # EC2 proxy when web/ runs in Docker (--profile bundled-web)
├── docker-compose.prod.yml   # AWS EC2 production stack
├── docker-compose.yml        # Local Docker stack
├── .env.aws.example          # Production env template (copy to .env.aws)
└── package.json              # Root npm workspace (web, mobile)
```

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Django 5.2, Django REST Framework, PostgreSQL 16, Redis 7, Celery 5, Gunicorn |
| **Auth** | SimpleJWT (HS256, rotating refresh tokens), Firebase Auth (Google + Email/Password), Resend SMTP Email OTP |
| **Billing** | Stripe Checkout, Billing Portal & Webhooks (INR plans: ₹49/mo, ₹499/yr) |
| **Video & Storage** | Bunny.net Storage & CDN (directory token-signed HLS), `video.js` |
| **Web Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Framer Motion, TanStack Query, Zustand |
| **Admin Analytics** | Isolated React 19 + Bootstrap 5.3 + Chart.js frontend; email-OTP 2FA backend + `openpyxl` Excel export |
| **Mobile** | React Native, Expo |
| **Deployment** | Cloudflare Workers Static Assets / Pages (frontend), AWS EC2 + Docker Compose + Nginx (backend) |

## Key Features

- **Unified Workspace Shell**: Logged-out visitors see the public marketing navbar and footer; signed-in learners stay inside a persistent sidebar workspace (`Overview`, `My Courses`, `Continue Learning`, `Quiz History`, `Certificates`, `Progress`, `Browse Catalog`, `Pricing`, `Profile`, `Billing & Invoices`, `Settings`).
- **Subscription Access Control**: Server-side paywall enforcement with free preview lessons and token-signed HLS playback URLs.
- **Authentication & Verification**:
  - Live frontend & backend password validation
  - 6-digit plain-text Email OTP for signup verification, OTP login (strictly validates existing accounts), and password reset
  - Firebase Google Sign-In
- **Learning & Credentials**: Watch-time and progress tracking, module quizzes, and downloadable/verifiable PDF certificates with unique IDs.
- **Private Owner Analytics (`admin/`)**: Strictly restricted to a single owner email configured via `PRIVATE_ANALYTICS_ADMIN_EMAIL`, protected by email-OTP 2FA and excluded from public OpenAPI schemas and the public Nginx port.

## Local Development

### Prerequisites

- Python 3.12+
- Node.js 22+
- Docker & Docker Compose *(optional for local PostgreSQL/Redis — dev defaults to SQLite + local memory cache)*

### 1. Backend (`http://localhost:8000`)

```bash
cp backend/.env.example backend/.env
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 0.0.0.0:8000
```

### 2. Web Frontend (`http://localhost:3000`)

```bash
cp web/.env.example web/.env
cd web
npm install
npm run dev
```

### 3. Admin Analytics Dashboard (`http://localhost:3001`) *(optional)*

```bash
cd admin/frontend
npm install
npm run dev
```

> **Local Wi-Fi / LAN access**: Both Vite dev servers bind with `host: true` and proxy `/api` (and `/media` for `web/`) to `http://127.0.0.1:8000`. In development, Django automatically adds detected local LAN IPv4 addresses to `CSRF_TRUSTED_ORIGINS`.

### Local API Documentation

- **Swagger UI**: `http://localhost:8000/api/docs/`
- **ReDoc**: `http://localhost:8000/api/redoc/`
- **OpenAPI Schema**: `http://localhost:8000/api/schema/`
- **Health Check**: `http://localhost:8000/health/`

## Testing & Verification

```bash
# Backend + private admin analytics tests
cd backend && ./venv/bin/python -m pytest -q

# Web frontend tests, typecheck, and build
cd web && npm run test:run && npm run typecheck && npm run build

# Admin frontend build
cd admin/frontend && npm run build
```

## Production Deployment (Cloudflare + AWS EC2 Docker)

### Backend on AWS EC2 (`api.madhutechskills.com`)

1. Provision an **Ubuntu 24.04 EC2** instance with an Elastic IP and Security Group rules for `22` (your IP), `80` (`0.0.0.0/0`), and `443` (if terminating TLS on EC2/ALB).
2. Clone the repo and create `.env.aws` (never commit `.env.aws`):
   ```bash
   cp .env.aws.example .env.aws
   nano .env.aws
   ```
   - Ensure `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` match the credentials in `DATABASE_URL` (use alphanumeric passwords to avoid URL-encoding issues).
   - Include `127.0.0.1,localhost` alongside your API domain in `ALLOWED_HOSTS` so container health checks succeed.
   - Set `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, and `FRONTEND_URL` to your exact frontend origin (e.g. `https://course.madhutechskills.com`).
   - Configure Resend SMTP (`EMAIL_HOST_USER=resend`, `EMAIL_HOST_PASSWORD=re_...`), Bunny.net keys, `FIREBASE_PROJECT_ID`, and `PRIVATE_ANALYTICS_ADMIN_EMAIL`.
   - If Cloudflare SSL/TLS is set to **Flexible** (Nginx on `:80`), set `SECURE_SSL_REDIRECT=false` while keeping `SESSION_COOKIE_SECURE=true` and `CSRF_COOKIE_SECURE=true`.
3. Build and start:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.aws up -d --build
   docker compose -f docker-compose.prod.yml --env-file .env.aws exec backend python manage.py createsuperuser
   docker compose -f docker-compose.prod.yml --env-file .env.aws ps
   ```
   *(To also run the `web` container on EC2 instead of Cloudflare, set `NGINX_CONF=./nginx/nginx.conf` and add `--profile bundled-web`.)*
4. Access the **private owner analytics dashboard** via SSH tunnel (`:8081` is bound to `127.0.0.1` only):
   ```bash
   ssh -L 8081:127.0.0.1:8081 ubuntu@<EC2_ELASTIC_IP>
   # Open http://localhost:8081
   ```

### Frontend on Cloudflare (`course.madhutechskills.com`)

1. Connect the GitHub repository in **Cloudflare → Workers & Pages** (Workers Static Assets SPA mode automatically serves `index.html` for client routes; `web/public/_headers` handles security and caching headers).
2. Configure **Build variables and secrets** *(not runtime variables — Vite bakes `VITE_*` at build time)*:
   - `NODE_VERSION=22`
   - `VITE_API_URL=https://api.madhutechskills.com/api/v1`
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN` (`<project>.firebaseapp.com`), `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
   - `VITE_STRIPE_PUBLISHABLE_KEY`
3. Attach your custom subdomain under **Settings → Domains & Routes**, and add the exact frontend subdomain to **Firebase Console → Authentication → Settings → Authorized domains** (and Bunny.net allowed referers if enabled).

### Code Execution Sandbox (Separate EC2 Instance)

The `/playground` code runner proxies authenticated requests through Django (`/api/v1/playground/`) to an isolated **CompileBox** container running on a **separate small EC2 instance** (e.g., `t3.small` or `t3.medium`, same AWS VPC). Untrusted student code never executes on the main API/database server.

1. Launch a second Ubuntu 24.04 EC2 instance in the **same VPC**.
2. Set its **Security Group** inbound rules to:
   - SSH `22` → your IP only
   - Custom TCP `8080` → **main backend EC2 Security Group ID only** *(never `0.0.0.0/0`)*
3. Install Docker & Docker Compose, copy `sandbox/` onto the instance, and configure `.env`:
   ```bash
   cd sandbox
   cp .env.example .env
   # Generate a key: python3 -c "import secrets; print(secrets.token_hex(32))"
   # Set API_KEYS=<generated-key> in sandbox/.env
   docker compose up -d --build
   ```
4. On the **main backend EC2**, add the sandbox's **private VPC IP** and matching key to `.env.aws`:
   ```env
   COMPILEBOX_URL=http://<SANDBOX_PRIVATE_IP>:8080
   COMPILEBOX_API_KEY=<same-generated-key>
   COMPILEBOX_TIMEOUT_SECONDS=20
   ```
5. Restart the backend container:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.aws up -d backend
   ```

### Building Individual Images Manually

Both `backend/Dockerfile` and `web/Dockerfile` must be built from the **repository root**:

```bash
docker build -f backend/Dockerfile -t madhutechskills-backend .
docker build -f web/Dockerfile -t madhutechskills-web .
docker build -t madhutechskills-admin ./admin/frontend
```

## License

Proprietary — All rights reserved.
