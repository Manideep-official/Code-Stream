# CodeStream (MTS Courses)

> **Next-Generation OTT Subscription Platform for Programming Education**

CodeStream is a Netflix-style subscription platform for learning programming. One subscription unlocks unlimited access to all courses across C, C++, Python, Java, Go, Rust, JavaScript/TypeScript, Full Stack, Systems Engineering, Data Structures & Algorithms, DevOps, and more.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Clients Layer                                │
├─────────────────────────────────────────────────────────────────────┤
│  React Web SPA (Vite + Tailwind)    │  React Native Mobile (Expo)  │
└──────────────────┬────────────────────┴────────────────┬────────────┘
                   │ HTTPS/WSS                          │ HTTPS/WSS
                   ▼                                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│                  API Gateway / Reverse Proxy (Nginx)               │
└────────────────────────────────────┬────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Application Server (Django 5.x)                 │
├─────────────────────────────────────────────────────────────────────┤
│  • JWT Auth (SimpleJWT)           • OTT Paywall Permission Guard   │
│  • CloudFront Signed URL Signer   • Stripe Webhook Processor       │
└────────────┬────────────────────┬────────────────────┬─────────────┘
             │                    │                    │
      ┌──────▼──────┐     ┌──────▼──────┐     ┌──────▼──────┐
      │ PostgreSQL 16│     │ Redis 7 +  │     │ AWS S3 +    │
      │  (Primary)   │     │ Celery 5    │     │ CloudFront  │
      └─────────────┘     └─────────────┘     └─────────────┘
```

## 🚀 Quick Start

### Prerequisites

- Docker & Docker Compose
- Node.js 20+ (for frontend development)
- Python 3.12+ (for backend development)
- Stripe account (for payments)
- AWS account (for media storage & streaming)

### Development Setup

1. **Clone and configure**
   ```bash
   cd MTS-Courses
   cp backend/.env.example backend/.env
   # Edit backend/.env with your credentials
   ```

2. **Start infrastructure**
   ```bash
   docker-compose up -d postgres redis
   ```

3. **Backend setup**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate
   pip install -r requirements-dev.txt
   python manage.py migrate
   python manage.py createsuperuser
   python manage.py runserver
   ```

4. **Frontend setup** (in separate terminal)
   ```bash
   cd web
   npm install
   npm run dev
   ```

5. **Mobile setup** (in separate terminal)
   ```bash
   cd mobile
   npm install
   npm run start
   ```

### Using Docker Compose (Full Stack)

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Run migrations
docker-compose exec backend python manage.py migrate

# Create superuser
docker-compose exec backend python manage.py createsuperuser
```

## 📁 Project Structure

```
MTS-Courses/
├── .github/workflows/     # CI/CD pipelines
├── backend/               # Django REST API
│   ├── config/           # Django settings & config
│   ├── users/            # Custom user model & auth
│   ├── subscriptions/    # Stripe subscription engine
│   ├── courses/          # Course, module, lesson models
│   ├── media_streaming/  # CloudFront signed URLs
│   └── core/             # Shared utilities
├── web/                  # React Web SPA (Vite + Tailwind)
├── mobile/               # React Native App (Expo)
├── docker-compose.yml    # Local development stack
└── README.md
```

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend** | Django 5.x, DRF, PostgreSQL 16, Redis 7, Celery 5 |
| **Auth** | SimpleJWT (RS256), OAuth2 (Google, GitHub) |
| **Payments** | Stripe Billing & Checkout |
| **Media** | AWS S3, MediaConvert, CloudFront (Signed URLs) |
| **Web Frontend** | React 18, Vite, Tailwind CSS, shadcn/ui, video.js |
| **Mobile** | React Native, Expo, expo-av, expo-secure-store |
| **CI/CD** | GitHub Actions, Docker, Trivy |
| **Monitoring** | Sentry, CloudWatch |

## 🔐 Key Features

### OTT Subscription Model
- **Zero per-course purchases** - One subscription, unlimited access
- **Strict server-side paywall** - Video URLs never exposed publicly
- **CloudFront signed URLs** - 120-minute expiration, tied to user session
- **Concurrent stream limits** - Max 2 simultaneous streams per user

### Content Protection
- Private S3 bucket with Origin Access Control (OAC)
- Dynamic watermarking (user email/ID on video)
- HLS adaptive bitrate streaming (1080p/720p/480p/360p)
- Token rotation with HttpOnly cookies (web) / KeyStore (mobile)

### Learning Experience
- Cross-platform progress sync (web ↔ mobile)
- Interactive quizzes with code evaluation
- Auto-generated verified certificates
- Offline viewing architecture (planned)

## 📚 API Documentation

Once running, visit:
- **Swagger UI**: http://localhost:8000/api/docs/
- **ReDoc**: http://localhost:8000/api/redoc/
- **OpenAPI Schema**: http://localhost:8000/api/schema/

## 🧪 Testing

```bash
# Backend tests
cd backend
pytest --cov=. --cov-report=html

# Frontend tests
cd web
npm run test

# Mobile tests
cd mobile
npm run test
```

## 🚢 Deployment

### Production Checklist
- [ ] Set `DEBUG=False` in production settings
- [ ] Configure `ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`
- [ ] Use strong `SECRET_KEY` (generate with `django-secret-key-generator`)
- [ ] Set up PostgreSQL with connection pooling (PgBouncer)
- [ ] Configure Redis with persistence (AOF)
- [ ] Set up CloudFront with custom domain & SSL
- [ ] Configure Stripe webhook endpoint
- [ ] Enable Sentry for error tracking
- [ ] Set up automated backups

### Docker Production Build
```bash
docker build -t codestream-backend:prod -f backend/Dockerfile.prod backend/
docker build -t codestream-web:prod -f web/Dockerfile web/
```

## 📋 Roadmap

| Phase | Timeline | Focus |
|-------|----------|-------|
| **Phase 1** | Months 1-2 | MVP: Backend, Auth, Subscriptions, Web App |
| **Phase 2** | Months 3-4 | Mobile App (iOS & Android) |
| **Phase 3** | Months 5-6 | Quizzes, Certificates, Search |
| **Phase 4** | Months 7+ | Enterprise, Localization, Analytics |

## 📄 License

Proprietary - All rights reserved.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

---

Built with ❤️ for developers who want to learn.