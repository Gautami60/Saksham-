# SAKSHAM — Personnel Resilience & Welfare Intelligence Platform

SAKSHAM is an AI-assisted, privacy-preserving personnel welfare intelligence platform designed for CAPFs, Armed Forces, and high-stress uniformed services.

**Core Philosophy:** `Detect → Explain → Recommend → Human Review → Intervene → Measure`

## Architecture

- **Frontend (`app/`, `components/`, `hooks/`, `services/`, `types/`, `lib/`, `styles/`):**
  - Public cinematic landing page (`/`) with Three.js 3D topographic terrain sphere, GSAP ScrollTrigger choreography, and interactive 5-layer microservices architecture explorer.
  - Authenticated command workspace (`/dashboard` and `/modules/[slug]`) with a persistent, collapsible sidebar covering 25 modules across groups A–G and RBAC/ABAC role switching across 6 personas.
  - Field-ready offline-first mobile companion (`/mobile`) with encrypted local vault simulation and delayed sync.
- **Backend (`backend/`):**
  - Unified FastAPI API Gateway (`backend/main.py`) routing across 12 bounded domain services (`backend/services/*`) with domain-segregated synthetic data stores (`backend/shared/store.py`) and ABAC privacy enforcement.

## Running Locally

### 1. Frontend (Next.js)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

### 2. Backend API Gateway (FastAPI)
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
Health check: `http://127.0.0.1:8000/api/v1/health`.

## Non-Negotiable Privacy & Safety Boundaries
- Synthetic demonstration data only; non-diagnostic decision support.
- Commanders see aggregate cohort patterns (`n >= 15`), never individual wellness scores.
- Wearable/device integration (`P1`) is strictly optional.
- Explicit urgent safety disclosures trigger a deterministic human-support workflow.

