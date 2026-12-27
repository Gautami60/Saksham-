# SAKSHAM — Pre-Pilot Release Readiness Audit

> **Scope & Honesty Notice:** This document records verified capabilities vs. unverified gates and proposed future work for SAKSHAM. It makes **no** clinical diagnosis claims and **no** DPDP / CERT-In compliance certification claims.

---

## 1. Release Gate Checklist

| Gate | Status | Evidence / Command | Blocker |
|---|---|---|---|
| **Backend unit/security suites (SQLite schema translation)** | **PASS** | `python backend/tests/test_*.py` (5 suites, exit `0`) | SQLite fallback only; not live PostgreSQL |
| **TypeScript strict typecheck** | **PASS** | `npm run typecheck` (`tsc --noEmit`, exit `0`) | None |
| **Next.js production build** | **PASS** | `npm run build` (exit `0`) | None |
| **Alembic PostgreSQL DDL compilation (offline)** | **PASS** | `CreateTable` under `postgresql.dialect()`, all revision IDs `<= 32` chars (`0001`–`0003` cover all Task 04 unique constraints; no `0004` required) | Offline DDL check only |
| **Dedicated `/login`, route guard & error boundaries** | **PASS** | [`app/login/page.tsx`](app/login/page.tsx), [`AppShell.tsx`](components/layout/AppShell.tsx), [`app/error.tsx`](app/error.tsx), [`app/not-found.tsx`](app/not-found.tsx) | None |
| **Live PostgreSQL Gate** (`0001`–`0003`, seed, 5 suites via `TEST_DATABASE_URL`, `pg_dump`/`pg_restore`, `/health/ready`) | **BLOCKED** | [`scripts/verify_postgres.ps1`](scripts/verify_postgres.ps1) written | `psycopg` missing; sandbox denied Docker pipe (`npipe:////./pipe/docker_engine`) |
| **Browser E2E Offline Gate** (`/mobile` IndexedDB, AES-GCM, plaintext refusal, cross-account isolation, key loss) | **BLOCKED** | [`e2e/offline_field.spec.ts`](e2e/offline_field.spec.ts) + [`playwright.config.ts`](playwright.config.ts) written | `@playwright/test` and Chromium not installed |
| **Production SSO / OIDC Integration** | **BLOCKED** | `AuthProvider` interface exists in `backend/core/security.py` | External organizational IdP not connected |

---

## 2. Implemented vs. Proposed Inventory

| Capability | Status | Notes |
|---|---|---|
| Next.js App Shell, 25 sidebar routes, landing page, mobile frame | **Implemented** | Verified via `tsc --noEmit` and `next build`. |
| Opaque DB-backed revocable sessions (`HttpOnly` cookie + SHA-256 hash + CSRF) | **Implemented** | Local bcrypt demo auth provider only; **SSO/OIDC is Proposed**. |
| Deny-by-default RBAC/ABAC & IDOR checks + append-only `audit_events` | **Implemented** | Verified via `test_gateway.py` (SQLite); **live PG verification Blocked**. |
| Operational JSON/CSV ingestion with idempotency & provenance | **Implemented** | External HRMS / Duty Roster connectors are **Proposed (`adapter_only`)**. |
| Deterministic load, fatigue, recovery, and contextual fusion | **Implemented** | Rule-based heuristics only (`backend/core/thresholds.py`); **calibrated ML models are Proposed / Not Built**. |
| Closed-loop human review state machine, interventions, before/after outcomes | **Implemented** | Non-causal caveat stored on every measurement; no autonomous actions. |
| IndexedDB + Web Crypto `AES-GCM` offline queue (`/mobile`) | **Implemented (Limited)** | `wellness_checkin` refuses plaintext storage; `duty_record` falls back to plaintext if Web Crypto is unavailable; `ownerUserId` isolated; browser E2E verification Blocked. |
| Secondary `CommandDashboardView` historical chart series | **Synthetic Exhibition Data** | Overview KPI cards use live `/organizational/dashboard-summary`; cohort heatmap shows `LIVE` when returned by API else `SYNTHETIC`; multi-week chart series are labeled `SYNTHETIC`. |
| Optional wearables / physiological fusion (P1) | **Out of Scope / Not Built** | Placeholder adapter only; no device SDK connected. |
| Service Worker / full PWA offline shell caching | **Not Built** | App requires initial load while online before going offline. |

---

## 3. Trust-Boundary & Data-Flow Summary (ASCII)

```text
[Browser / Field Mobile]
   |-- HTTPS (credentials: include, HttpOnly session cookie + X-CSRF-Token) -->
   |-- Offline only: IndexedDB (saksham_field_offline_v1)
   |      sync_queue: AES-GCM ciphertext + ownerUserId (NO tokens/passwords)
   |      crypto_keys: non-extractable CryptoKey
   v
[FastAPI Modular Monolith — backend/main.py]
   |-- Trust Boundary: get_current_user() -> DB session lookup (SHA-256 hash)
   |-- Trust Boundary: require_roles() / assert_can_access_*() (ABAC / IDOR)
   |-- Trust Boundary: consent check (CNS-01) before wellness writes/reads
   |-- Trust Boundary: login sliding-window rate limit + safe 500 handler
   v
[PostgreSQL 16]
   |-- schema: identity  (users, sessions)         <-- logically separated
   |-- schema: public    (personnel, duty_records, wellness_checkins,
                          consents, review_cases, intervention_decisions,
                          interventions, outcome_measurements,
                          data_sources, ingestion_batches, data_provenance,
                          notifications, audit_events)
```

---

## 4. Remaining Operator Steps Before Controlled Pilot

1. Install Python DB driver and run live PostgreSQL gate:
   ```powershell
   pip install -r backend/requirements.txt
   Copy-Item .env.example .env  # set strong DEMO_PASSWORD_* values & DATABASE_URL
   pwsh -File scripts/verify_postgres.ps1
   ```
2. Install Playwright + Chromium and run browser E2E offline gate (with backend + frontend running):
   ```powershell
   npm install -D @playwright/test
   npx playwright install chromium
   $env:E2E_PASS_A="<seed-pass-a>"; $env:E2E_PASS_B="<seed-pass-b>"
   npx playwright test e2e/offline_field.spec.ts
   ```
3. Wire organizational SSO/OIDC into the `AuthProvider` interface in `backend/core/security.py` and disable `ALLOW_DEMO_SEED=false` in `ENV=production`.
4. Provision TLS/HTTPS termination, explicit production `CORS_ALLOW_ORIGINS`, least-privilege DB role (`DATABASE_URL` separate from `MIGRATION_DATABASE_URL`), and encrypted scheduled `pg_dump` backups.
5. Obtain domain stakeholder, security, and welfare-governance sign-off before any pilot with real personnel.
