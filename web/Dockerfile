# syntax=docker/dockerfile:1
# Build from repository root because web/ uses the root npm workspace lockfile:
#   docker build -f web/Dockerfile -t madhutechskills-web .

FROM node:22-alpine AS builder

WORKDIR /workspace

COPY package.json package-lock.json ./
COPY web/package.json ./web/package.json
COPY mobile/package.json ./mobile/package.json

RUN npm ci --workspace=web --include-workspace-root=false

COPY web ./web

ARG VITE_API_URL=/api/v1
ARG VITE_STRIPE_PUBLISHABLE_KEY=
ARG VITE_ENABLE_MOBILE_APP=false
ARG VITE_ENABLE_OFFLINE=false
ARG VITE_FIREBASE_API_KEY=
ARG VITE_FIREBASE_AUTH_DOMAIN=
ARG VITE_FIREBASE_PROJECT_ID=
ARG VITE_FIREBASE_APP_ID=

ENV VITE_API_URL=$VITE_API_URL \
    VITE_STRIPE_PUBLISHABLE_KEY=$VITE_STRIPE_PUBLISHABLE_KEY \
    VITE_ENABLE_MOBILE_APP=$VITE_ENABLE_MOBILE_APP \
    VITE_ENABLE_OFFLINE=$VITE_ENABLE_OFFLINE \
    VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY \
    VITE_FIREBASE_AUTH_DOMAIN=$VITE_FIREBASE_AUTH_DOMAIN \
    VITE_FIREBASE_PROJECT_ID=$VITE_FIREBASE_PROJECT_ID \
    VITE_FIREBASE_APP_ID=$VITE_FIREBASE_APP_ID

RUN npm --workspace=web run build


FROM nginx:1.27-alpine AS runtime

COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /workspace/web/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
