# SAKSHAM Deployment Runbook

> **Verification Status:** Static build, TypeScript checks, and Python backend tests (SQLite schema translation) passed locally. **Live PostgreSQL migrations, Docker startup, and Playwright browser E2E tests have not yet been executed in this environment** (Docker daemon unavailable / `psycopg` and Playwright not installed). Treat live deployment steps as requiring verification on the target host.

## 1. Prerequisites
- Python 3.11+ with `pip`
- Node.js 20+ with `npm`
- PostgreSQL 16 (via `docker-compose.yml` or managed PostgreSQL)
- HTTPS reverse proxy / TLS termination for production (`ENV=production`)

## 2. Environment Variables
Copy `.env.example` to `.env` (never commit `.env`):
- `ENV`: `development`, `exhibition`, or `production`
- `DATABASE_URL`: least-privilege app role (`postgresql+psycopg://saksham_app:<secret>@<host>:5432/saksham`)
- `MIGRATION_DATABASE_URL`: optional elevated role used strictly during `alembic upgrade head`
- `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_CONNECT_TIMEOUT_SECONDS`
- `COOKIE_SECURE=true` (mandatory in production; enforced at startup)
- `COOKIE_SAMESITE=lax`
- `ALLOW_DEMO_SEED=false` (mandatory in production; enforced at startup)
- `CORS_ALLOW_ORIGINS`: explicit comma-separated HTTPS origins (no `*`, `localhost`, or `127.0.0.1` in production)
- `LOGIN_RATE_LIMIT_MAX=10`, `LOGIN_RATE_LIMIT_WINDOW_SECONDS=60`

On invalid production config, `lifespan` records non-disclosing rule codes (`collect_runtime_issues`) and fails closed with HTTP `503` on all non-health routes while keeping `/api/v1/health` alive for diagnostics. Direct calls to `validate_runtime_settings` raise `RuntimeError`.

## 3. PostgreSQL Startup & Migrations
```bash
pip install -r backend/requirements.txt
docker compose up -d postgres
cd backend
alembic upgrade head   # Applies 0001 -> 0002 -> 0003
cd ..
```

## 4. Exhibition Seed (Non-Production Only)
Only when `ENV != production` and `ALLOW_DEMO_SEED=true` with all `DEMO_PASSWORD_*` variables set in `.env`:
```bash
python backend/db/seed.py
python backend/db/seed.py   # Idempotent: zero duplicates
```
For production, provision accounts through the organizational identity provider (`AuthProvider` interface in `backend/core/security.py`).

## 5. Starting Backend & Frontend
```bash
# Backend (modular monolith)
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000

# Frontend
npm install
npm run build
npm run start
```
On Vercel, `vercel.json` routes `/api/(.*)` to `backend` and `/(.*)` to `app`.

## 6. Health Checks
- Liveness: `GET /api/v1/health` (returns status, router count, and `startupIssues` rule codes if any; exposes no env or credentials)
- Readiness: `GET /api/v1/health/ready` (runs `SELECT 1`; returns `503` if database is unreachable)

## 7. Backup & Restore (PostgreSQL)
```bash
# Backup
pg_dump -Fc -U saksham_app -h 127.0.0.1 -d saksham > saksham_backup.dump

# Restore
pg_restore --clean --if-exists -U saksham_app -h 127.0.0.1 -d saksham saksham_backup.dump
```

## 8. Common Failures
- **`Production configuration validation failed`**: Set `COOKIE_SECURE=true`, `ALLOW_DEMO_SEED=false`, valid `DATABASE_URL`, and explicit HTTPS `CORS_ALLOW_ORIGINS`.
- **`503` on `/api/v1/health/ready`**: Confirm PostgreSQL is running and `DATABASE_URL` is reachable within `DB_CONNECT_TIMEOUT_SECONDS`.
- **`403 Invalid or missing CSRF token`**: Ensure browser sends `credentials: "include"` and echoes the `saksham_csrf` cookie in `X-CSRF-Token`.
- **`429 Too many login attempts`**: Sliding-window rate limit triggered; retry after `Retry-After` seconds.
