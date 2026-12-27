# SAKSHAM — Personnel Resilience & Operational Recovery Intelligence System

**Development Status:** Prototype / Controlled Pilot Preparation

SAKSHAM is an explainable, rules-based personnel resilience and operational recovery intelligence system designed for uniformed services (CAPFs, Armed Forces, and other high-stress environments). It helps authorized welfare personnel review operational workload, recovery patterns, evidence sufficiency, and human-controlled intervention follow-up.

> **Important Scope Notice:** SAKSHAM is **not** a medical or psychiatric diagnosis system, **not** a surveillance platform, and **not** officially adopted or certified by any military, CAPF, or government institution. All bundled datasets and accounts are synthetic demonstration data.

**Core Philosophy:** `Detect → Explain → Recommend → Human Review → Intervene → Measure`

## Current Architecture

SAKSHAM intentionally uses a **Modular Monolith with Domain-Oriented Routers** rather than distributed microservices. This keeps the prototype understandable, maintainable, and appropriate for its current development stage.

- **Frontend (`app/`, `components/`, `hooks/`, `services/`, `types/`, `lib/`, `styles/`):**
  - Public landing page (`/`) with interactive architecture explorer describing the actual modular monolith.
  - Dedicated server-verified sign-in (`/login`) and authenticated workspace (`/dashboard` and `/modules/[slug]`) with persistent, collapsible sidebar navigation across 25 module routes and 6 role-scoped synthetic demonstration accounts.
  - Offline-capable field web view (`/mobile`) supporting duty-record entry and authorized voluntary wellness check-ins via IndexedDB queued synchronization.
- **Backend (`backend/`):**
  - One **FastAPI application** (`backend/main.py`) mounting 12 domain-oriented routers (`backend/services/*`) within a shared application lifecycle.
  - Shared **PostgreSQL** database infrastructure (SQLAlchemy 2.x + Alembic migrations `0001`–`0003`) with logical schema separation (`identity` for `users`/`sessions`; `public` for operational, wellness, consent, review, intervention, outcome, notification, and audit tables).
  - *Note:* `backend/shared/store.py` is retained only as legacy/reference code and is not the primary runtime persistence store.

## Intelligence Methodology

The current intelligence engine (`backend/core/intelligence.py`, `backend/core/thresholds.py`) is **deterministic and rules-based**, not a trained machine-learning model:

- Evaluates persisted operational duty records (recent duty hours, night-duty frequency, average rest, training load, and available personal baseline deltas) alongside consented voluntary wellness check-ins.
- Derives categorical review states, trajectories, and contributing indicators against configurable heuristic thresholds.
- **Evidence Sufficiency vs. Statistical Confidence:** Any "High / Moderate / Limited" tier in the engine is derived strictly from **evidence completeness %**, not statistical model confidence, sensitivity, or predictive accuracy.
- Current threshold values are demonstration heuristics and are **not** clinically validated thresholds or approved operational policy.

## Security Foundations vs. Pending Hardening

### Implemented Foundations (Verified in Code)
- Local bcrypt password hashing for synthetic demonstration accounts (`LocalDemoAuthProvider`).
- Opaque, database-backed, revocable session tokens (SHA-256 hash stored in `identity.sessions`, `HttpOnly` cookie).
- Double-submit `X-CSRF-Token` verification on cookie-authenticated mutations.
- Deny-by-default RBAC/ABAC dependencies (`get_current_user`, `require_roles`) and resource-level authorization checks.
- Security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, conditional `HSTS`) and correlation IDs.
- Append-only `audit_events` recording tied to verified actors (no passwords, tokens, or voluntary wellness notes logged).
- Sliding-window in-memory rate limiting on login.

### Pending Production / Institutional Hardening
- Institutional SSO/OIDC/SAML/AD/PKI integration (`AuthProvider` interface is present, external IdP not connected).
- MFA and privileged access management.
- Distributed rate limiting (current limiter is in-memory per process).
- Independently protected, tamper-evident audit infrastructure.
- Defence-approved hosting, network segmentation, monitoring, and independent security assessment/certification.
- Regulatory/legal compliance certification (no DPDP or CERT-In compliance claim is made).

## Offline Capabilities & Limitations

The `/mobile` view supports **offline-capable field workflows** using IndexedDB (`saksham_field_offline_v1`) and queued synchronization with server-side idempotency:

- Supports only **duty-record entry** and **voluntary wellness check-ins**.
- Uses browser Web Crypto `AES-GCM` with a non-extractable `CryptoKey` when available.
  - `wellness_checkin`: refuses unencrypted offline storage (`PermanentQueueError`) if Web Crypto is unavailable.
  - `duty_record`: currently falls back to plaintext IndexedDB storage (`encrypted: false`) if Web Crypto is unavailable.
- Never stores passwords, auth tokens, or session cookies in IndexedDB.
- Browser-side encryption is **not** hardware-backed device encryption and does not provide remote device wipe or managed-device security.
- A locally queued item is **not** considered synchronized until confirmed by the server (`pending → syncing → synced`).
- Live Playwright browser E2E verification has not yet been executed in this sandbox environment.

## Demonstration Data

The application combines **live API-backed PostgreSQL records** (when authenticated and connected) with **synthetic demonstration data** (`lib/syntheticData.ts`):

- **LIVE:** Dashboard KPI summary (`/api/v1/organizational/dashboard-summary`), cohort heatmap when returned by API, operational ingestion/provenance endpoints, review cases, interventions, outcomes, and audit logs.
- **SYNTHETIC:** Multi-week historical trend charts on the Command Dashboard, static showcase cards on the landing page, `MODEL_REGISTRY` demonstration entries, and fallback cohort/source visualizations.
- Synthetic data is never intended to represent real personnel or live operational telemetry.

## Running Locally

### Option A: Vercel Services
Runs both `app` (Next.js) and `backend` (FastAPI) as configured in `vercel.json`:
```bash
vercel dev
```

### Option B: Standalone Processes
1. **Backend (FastAPI modular monolith):**
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
Health check: `http://127.0.0.1:8000/api/v1/health`.

2. **Frontend (Next.js):**
```bash
npm install
npm run dev
```
Open `http://localhost:3000`. In development, `next.config.ts` rewrites `/api/:path*` to `http://127.0.0.1:8000/api/:path*` so session cookies remain same-origin.

For migrations, seeding, backup/restore, and deployment details, see [DEPLOYMENT.md](DEPLOYMENT.md) and [RELEASE_READINESS.md](RELEASE_READINESS.md).

## Roadmap (Planned / Not Yet Implemented)
- Institutional SSO/OIDC/SAML identity provider integration.
- Live external HRMS, duty-roster, and leave-ledger connectors (currently controlled CSV/JSON ingestion).
- Calibrated, validated ML models (only if justified with real institutional data, governance review, and bias evaluation).
- Optional P1 wearable/device SDK integration (currently placeholder adapter only).
- Full PWA service worker shell caching and device-level security hardening.

## Non-Negotiable Privacy & Safety Boundaries
- Non-diagnostic decision support only — no clinical or psychiatric diagnosis.
- Commanders see aggregate cohort patterns (`n >= 15`), never individual wellness records.
- No emotion surveillance, continuous microphone monitoring, or private-message monitoring.
- Wearable/device integration (`P1`) is strictly optional.
- Explicit urgent safety disclosures trigger a deterministic human-support workflow.
- Human review is mandatory before intervention decisions.

