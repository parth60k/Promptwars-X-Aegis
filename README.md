# USTAAD

**Real skills. Real work. Local trust.**

USTAAD is a voice-first work identity, proof-of-work portfolio, and evidence-backed discovery platform for India's informal skilled workforce. It helps local tradespeople (electricians, plumbers, carpenters, painters, masons, welders, and more) build a portable, shareable professional identity, and helps customers find suitable local workers through real portfolio evidence and project-specific client confirmations.

---

## The Problem

- **For skilled workers**: Most informal tradespeople rely on scattered referrals and have no structured, portable digital record of their skills or completed work. Long English-only forms create unnecessary friction.
- **For customers**: Homeowners, shops, and contractors struggle to identify trustworthy local workers for everyday repairs without knowing trade jargon or having verifiable proof of prior jobs.

## Our Solution & Core Differentiators

USTAAD separates **AI convenience** from **deterministic trust**:

- **AI reduces friction, never replaces truth**: Gemini assists with multilingual voice extraction, project photo metadata drafting, and natural-language customer problem parsing — every AI output is explicitly editable and never saved or treated as proof without human action.
- **Project-specific confirmation, not opaque star ratings**: Clients confirm that a specific completed project took place via a unique, expiring, single-use link with no login required.
- **Explainable deterministic matching**: Workers are ranked by configurable, transparent weights over stored database facts (trade/skills, portfolio evidence, locality compatibility, confirmed history, and experience), with plain-language reasons tied directly to stored records.
- **Graceful offline/fallback resilience**: Every AI path degrades cleanly to deterministic rule-based parsing or manual editing if Gemini is unconfigured or temporarily unavailable.

---

## Core Features

1. **Multilingual Voice-Assisted Worker Onboarding (`/onboard`)**: Record audio or type an introduction in English, Hindi, Marathi, or Hinglish code-switching.
2. **AI-Assisted Profile Extraction (`POST /api/workers/voice-extract`)**: Structured Gemini extraction with strict anti-hallucination grounding (unstated fields remain empty) and per-field provenance (`AI-suggested`, `Rule-extracted`, `Edited`).
3. **Vision-Assisted Portfolio Metadata (`POST /api/projects/suggest-metadata`)**: Upload 1–6 project photos (plus optional before/after images) with magic-byte validation; Gemini Vision proposes editable titles, trade tags, skills, and neutral descriptions.
4. **Single-Use Client Project Confirmation (`/verify/:token`)**: Generate 48-hour, cryptographically random, single-use links for `SUBMITTED` projects. Clients confirm or decline without creating an account; confirmed projects transition atomically to `CLIENT_CONFIRMED` with an immutable audit event.
5. **Printable & Shareable QR Hunar Card (`/worker/:publicId/public`)**: Stable public identity card with QR code, short public URL, PNG/SVG download, print layout, and opt-in Call/WhatsApp contact.
6. **Problem-First Natural-Language Discovery (`/`)**: Customers describe what needs fixing in everyday language, review/edit the parsed work brief (trade, skills, locality, urgency, optional budget), and discover eligible local workers.
7. **Explainable Deterministic Matching (`POST /api/discovery/match`)**: Weighted scoring (`35%` trade/skills, `25%` portfolio evidence, `20%` locality compatibility, `15%` capped confirmed history, `5%` stated experience) that keeps new workers eligible and returns an honest empty state when no worker qualifies.
8. **English, Hindi & Marathi UI (`EN` / `हिं` / `मर`)**: Language switcher across customer discovery, worker onboarding, Hunar Cards, and public profiles.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, TypeScript, Vite 5, Tailwind CSS 3, React Router 6, `lucide-react`, `qrcode.react` |
| **Backend** | Python 3.10+, FastAPI, Pydantic v2, SQLAlchemy 2, Uvicorn, SQLite |
| **AI Services** | Official Google `google-genai` SDK (`gemini-3.5-flash-lite` default) with deterministic fallbacks |
| **Testing** | `pytest` + FastAPI `TestClient` (backend), `esbuild` + Node `node:test` (frontend) |

---

## Architecture Overview

- **Frontend (`frontend/`)**: Single-page React application communicating exclusively with the backend REST API (`VITE_API_BASE_URL`). Handles browser microphone capture (`MediaRecorder` + optional Web Speech API preview), editable AI review flows, QR SVG rendering and client-side PNG/SVG card export, print CSS, and browser-local worker capability tokens (`localStorage`). Never holds or exposes the Gemini API key.
- **Backend (`backend/`)**: FastAPI service exposing versioned `/api/*` routes, SQLite persistence (`workers`, `portfolio_projects`, `verification_requests`, `verification_events`), magic-byte image validation and local storage abstraction (`app/services/storage.py`), SHA-256 capability & verification token verification (`app/services/auth.py`, `app/services/verification.py`), Gemini services (`ai_voice.py`, `ai_vision.py`, `ai_match.py`), and deterministic ranking (`matching.py`).

---

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── config.py              # Pydantic Settings & CORS/weight configuration
│   │   ├── database.py            # SQLAlchemy engine, session & safe init_db()
│   │   ├── dependencies.py        # Bearer token extractors
│   │   ├── main.py                # FastAPI app, CORS, security headers, /uploads mount
│   │   ├── models.py              # Worker, PortfolioProject, VerificationRequest, VerificationEvent
│   │   ├── schemas.py             # Public/owner allowlisted Pydantic schemas
│   │   ├── routers/
│   │   │   ├── discovery.py       # POST /api/discovery/parse, /api/discovery/match
│   │   │   ├── portfolio.py       # Project uploads, Vision suggest, verification links
│   │   │   ├── public.py          # Public worker profile & /api/verify/{token}
│   │   │   └── workers.py         # Worker CRUD & /api/workers/voice-extract
│   │   └── services/
│   │       ├── ai_match.py        # Gemini problem parser + grounding + fallback
│   │       ├── ai_vision.py       # Gemini Vision metadata suggester + fallback
│   │       ├── ai_voice.py        # Gemini voice/transcript extractor + EN/HI/MR fallback
│   │       ├── auth.py            # SHA-256 token generation & constant-time checks
│   │       ├── matching.py        # Configurable deterministic scoring engine
│   │       ├── storage.py         # Magic-byte image validation & safe file persistence
│   │       └── verification.py    # Single-use expiring confirmation workflow
│   ├── tests/                     # 55 automated backend tests (Phases 0–5 + voice fix)
│   ├── seed.py                    # Idempotent simulated demo dataset seeder
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/            # Discovery, Hunar Card, Portfolio, Voice, Verification UI
│   │   ├── lib/                   # API client, EN/HI/MR i18n, public URL & QR export
│   │   ├── pages/                 # Discovery, Onboard, Workspace, Public Profile, Verify
│   │   ├── types/api.ts           # Shared TypeScript API contracts
│   │   └── __tests__/             # 14 automated frontend tests
│   ├── vercel.json                # SPA rewrite rules for Vercel deep links
│   ├── package.json
│   └── .env.example
├── docs/                          # PRD, Architecture, Design System, QA & Demo scripts
├── render.yaml                    # Render Web Service deployment blueprint
└── README.md
```

---

## Environment Variables

### Backend (`backend/.env`, copied from `backend/.env.example`)

| Variable | Example Value | Required | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | `your_gemini_api_key_here` | Optional (enables live AI) | Backend-only Google Gemini API key. Never expose to frontend. |
| `GEMINI_FAST_MODEL` | `gemini-3.5-flash-lite` | No | Default Gemini model for voice and vision extraction. |
| `GEMINI_REASONING_MODEL` | `gemini-3.5-flash-lite` | No | Default Gemini model for customer problem parsing. |
| `DATABASE_URL` | `sqlite:///./ustaad.db` | No | SQLite database connection string. |
| `UPLOAD_DIR` | `./uploads` | No | Directory for uploaded project photos and demo SVGs. |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Yes (prod) | Canonical frontend URL used for CORS and generated `/verify/{token}` links. |
| `ADDITIONAL_CORS_ORIGINS` | `""` | No | Optional comma-separated extra allowed origins (never `*`). |
| `MAX_UPLOAD_MB` | `8` | No | Maximum image/audio upload size in MB. |
| `VERIFICATION_TOKEN_TTL_HOURS` | `48` | No | Expiry window for client verification links. |

### Frontend (`frontend/.env`, copied from `frontend/.env.example`)

| Variable | Example Value | Required | Purpose |
|---|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8000/api` | Yes (prod) | Deployed FastAPI base URL ending in `/api`. |
| `VITE_PUBLIC_APP_URL` | `http://localhost:5173` | Recommended (prod) | Public frontend URL encoded inside QR Hunar Cards. Falls back to `window.location.origin` on non-localhost hosts. |

---

## Local Setup & Running

### Prerequisites
- Python **3.10+** (required by `google-genai`)
- Node.js **20+** and `npm`

### 1. Backend Setup

**Windows (PowerShell):**
```powershell
cd backend
py -3.10 -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env
# Optional: add GEMINI_API_KEY inside backend\.env
.\.venv\Scripts\python.exe seed.py
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Optional: add GEMINI_API_KEY inside backend/.env
python seed.py
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup

**Windows (PowerShell) / macOS / Linux:**
```bash
cd frontend
npm install
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser.

### 3. API Documentation & Health Check
- Interactive Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health endpoint: `http://localhost:8000/api/health`

### 4. Running Automated Tests & Production Build

```powershell
# Backend tests (55 tests — Gemini mocked)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend tests (14 tests), TypeScript check & production build
cd ..\frontend
npm test
npx tsc -b
npm run build
```

---

## Deployment Guide (Render + Vercel)

### Backend on Render (Web Service)
You can deploy directly via `render.yaml` or configure a Render Web Service manually:

- **Root Directory**: `backend`
- **Runtime**: Python (`PYTHON_VERSION=3.11.11`)
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**: `python seed.py && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path**: `/api/health`
- **Environment Variables**:
  - `GEMINI_API_KEY` = *(your secret key — backend only)*
  - `GEMINI_FAST_MODEL` = `gemini-3.5-flash-lite`
  - `GEMINI_REASONING_MODEL` = `gemini-3.5-flash-lite`
  - `FRONTEND_ORIGIN` = `https://<your-vercel-domain>.vercel.app`
  - `DATABASE_URL` = `sqlite:///./ustaad.db` *(or `sqlite:////var/data/ustaad.db` with a Render Persistent Disk)*
  - `UPLOAD_DIR` = `./uploads` *(or `/var/data/uploads` with a Render Persistent Disk)*
  - `MAX_UPLOAD_MB` = `8`
  - `VERIFICATION_TOKEN_TTL_HOURS` = `48`

> **Storage Note (Render Free Tier vs. Persistent Disk):** On Render's Free tier, local disk storage is ephemeral — newly created workers and uploaded photos stay live during an active demo session, but reset on redeploy or inactivity spin-down (the idempotent `python seed.py` start command automatically restores the simulated demo fixtures and their SVG assets on every restart). For full persistence across restarts without code changes, attach a **Render Persistent Disk** mounted at `/var/data` (requires Render Starter) and point `DATABASE_URL=sqlite:////var/data/ustaad.db` and `UPLOAD_DIR=/var/data/uploads`. For free-tier long-term storage later, `app/services/storage.py` can be swapped to object storage (e.g., Cloudflare R2 or Supabase Storage).

### Frontend on Vercel
- **Root Directory**: `frontend`
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Routing**: Handled automatically by `frontend/vercel.json` so deep links (`/worker/:publicId/public`, `/verify/:token`, `/onboard`) never 404.
- **Environment Variables**:
  - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com/api`
  - `VITE_PUBLIC_APP_URL` = `https://<your-vercel-domain>.vercel.app`

*(Remember to update `FRONTEND_ORIGIN` on Render with your final Vercel URL once Vercel finishes its first deploy so CORS and `/verify/{token}` links match.)*

---

## Judge Demo Flow (5 Minutes)

1. **Problem-First Discovery (`/`)**: Click an example chip such as *"Pipe leak near Akurdi"* or type your own repair problem. Review the editable interpreted brief and inspect the ranked worker cards, confirmed vs. submitted project evidence, and plain-language match reasons.
2. **Multilingual Voice Onboarding (`/onboard`)**: Switch to `हिं`, `मर`, or `EN`, speak or paste an introduction (e.g., *"Namaskar, mera naam Ramesh hai. Main pichle 8 saal se electrician ka kaam kar raha hoon. Main Nigdi mein rehta hoon. Mujhe wiring, switchboard repair aur MCB installation aata hai."*), inspect the `AI-suggested` fields alongside the original transcript, make an edit, and save.
3. **Portfolio Upload & Vision Assist (`/worker/:publicId`)**: Click **Add completed work**, upload a photo, click **Suggest details with AI**, review/edit the draft, and save as `Worker submitted`.
4. **1-Tap Client Confirmation (`/verify/:token`)**: Generate a verification link for the new project, open it in a private browser tab or phone (no login required), and click **Confirm work was completed**. Attempt to reuse the same link to see single-use replay protection.
5. **QR Hunar Card (`/worker/:publicId/public`)**: Return to the profile to view the updated `Client confirmed` count, download/print the Hunar Card, or scan the QR from a phone to open the privacy-filtered public identity.

---

## Trust, Demo-Data & AI Disclosures

- **Simulated Demo Data**: Seeded workers (`US-1001` through `US-1005`) and their projects/confirmations created by `backend/seed.py` are **simulated prototype fixtures**, explicitly flagged (`is_demo: true`) and visibly disclosed in the UI. They are not real customer verifications.
- **Scope of Client Confirmation**: A `CLIENT_CONFIRMED` badge records only that someone holding the project's single-use link confirmed completion of that specific project. USTAAD does **not** perform government ID verification/KYC, background checks, official certification, or workmanship quality guarantees.
- **AI Fallback Honesty**: When `GEMINI_API_KEY` is absent or the API fails/times out, USTAAD explicitly discloses that deterministic rule-based fallback parsing was used instead of pretending fallback output is AI-generated.

---

## Security & Privacy Considerations

- **Strict Public Allowlists**: Public profile and discovery endpoints never serialize internal database UUIDs, owner capability tokens or hashes, verification tokens or hashes, `client_name`, unreviewed `worker_context`, or private phone numbers unless the worker explicitly opts in (`show_phone_publicly: true`).
- **Per-Worker Capability Tokens**: Worker mutations (`PATCH`, project uploads, verification-link generation) require a cryptographically random Bearer token returned once at profile creation and stored only as a SHA-256 hash.
- **Verification Link Hardening**: 256-bit single-use tokens stored as SHA-256 hashes, 48-hour expiry, atomic single-use consumption preventing concurrent double-confirmation, plus `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, and `X-Robots-Tag: noindex, nofollow`.
- **Upload Safety**: Magic-byte verification for JPEG, PNG, and WebP (ignoring spoofed extensions/MIME headers), configurable size limits, random server-side filenames, path-traversal protection, and `X-Content-Type-Options: nosniff`.
- **Backend-Only Secrets**: `GEMINI_API_KEY` is read exclusively by the FastAPI backend and excluded from version control via `.gitignore`.

---

## Known Limitations

- **Locality-tier proximity only**: Matching evaluates exact locality matches and curated Pimpri-Chinchwad / Pune cluster compatibility rather than GPS coordinates or exact kilometer distances (explicitly stated in match reasons).
- **Prototype ownership storage**: Worker owner tokens are stored in browser `localStorage`; clearing browser storage or switching devices puts the worker workspace into read-only mode.
- **Ephemeral storage on free hosting**: Render Free tier resets local SQLite and uploaded files on restart unless backed by a mounted Persistent Disk or external storage.
- **No payments, chat, or booking**: Intentionally out of scope for the hackathon MVP.
- **Physical mobile verification pending deployment**: Automated backend, frontend, build, and live Gemini API checks have passed locally; physical phone testing (camera, microphone, and mobile QR scanning) should be performed after deploying to Vercel and Render.
