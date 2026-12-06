# USTAAD — System Architecture

**Version:** 1.0  
**Architecture style:** Small modular monolith with a typed frontend/backend boundary.

## 1. Architecture goals

- Complete the golden path reliably in an eight-hour solo sprint.
- Keep AI calls isolated behind service modules.
- Keep verification and ranking deterministic wherever possible.
- Use simple local persistence and avoid unnecessary infrastructure.
- Make demo data and simulated confirmations explicit.
- Avoid introducing queues, microservices, vector databases or agent frameworks without a demonstrated need.

## 2. Technology

### Frontend

- React + Vite + TypeScript
- Tailwind CSS
- `lucide-react`
- `qrcode.react`
- Browser MediaRecorder / Web Speech API where supported
- Fetch-based typed API client

### Backend

- Python 3.11+
- FastAPI
- Pydantic v2
- SQLAlchemy 2
- SQLite
- `google-genai` SDK for Gemini
- Local upload directory for hackathon demo

### AI model routing

Use environment-configured Gemini model IDs. Do not hardcode model names in business logic.

- Fast/low-latency model: profile extraction and image metadata suggestions.
- Reasoning-capable model: natural-language request parsing where needed.
- Deterministic code: validation, filtering, scoring, token validation and state transitions.

If one available model can handle both tasks reliably, use one configured model rather than adding complexity.

## 3. High-level component diagram

```mermaid
flowchart TD
  U[Worker / Customer / Client] --> FE[React + Vite frontend]
  FE --> API[FastAPI application]
  API --> DB[(SQLite database)]
  API --> FS[(Local uploaded images)]
  API --> VOICE[Voice extraction service]
  API --> VISION[Portfolio vision service]
  API --> MATCH[Requirement parsing + deterministic matching]
  VOICE --> GEM[Gemini API]
  VISION --> GEM
  MATCH --> GEM
  MATCH --> DB
  API --> DB
```

## 4. Suggested repository structure

```text
ustaad/
├── README.md
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DESIGN_SYSTEM.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── QA_AND_DEMO.md
│   ├── AGENT_INSTRUCTIONS.md
│   └── DECISIONS.md
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── dependencies.py
│   │   ├── services/
│   │   │   ├── ai_voice.py
│   │   │   ├── ai_vision.py
│   │   │   ├── ai_match.py
│   │   │   ├── matching.py
│   │   │   └── verification.py
│   │   └── routers/
│   │       ├── workers.py
│   │       ├── portfolio.py
│   │       ├── discovery.py
│   │       └── public.py
│   ├── uploads/
│   ├── seed.py
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── app/
    │   ├── components/
    │   ├── pages/
    │   ├── lib/
    │   │   ├── api.ts
    │   │   └── i18n.ts
    │   ├── hooks/
    │   └── types/
    ├── .env.example
    └── package.json
```

The agent may adapt the exact structure to an existing repository, but must preserve module boundaries and API contracts.

## 5. Data model

### Worker

| Field | Type | Notes |
|---|---|---|
| id | UUID/string | Internal primary key |
| public_id | string | Stable human-readable ID, e.g. `US-1042` |
| name | string | Required before profile publication |
| phone | string nullable | Private by default |
| show_phone_publicly | boolean | Explicit worker choice |
| primary_trade | string | E.g. electrician |
| skills | JSON list | Normalised skill labels |
| experience_years | integer nullable | Never infer if not stated |
| location | string | Locality/city text for demo |
| daily_rate_inr | integer nullable | Optional, only if provided |
| bio | string nullable | Worker-approved |
| preferred_language | string | `en`, `hi`, `mr` |
| created_at | datetime | UTC |
| updated_at | datetime | UTC |

### PortfolioProject

| Field | Type | Notes |
|---|---|---|
| id | UUID/string | Internal primary key |
| public_project_id | string | Human-readable project reference |
| worker_id | FK | Owner |
| title | string | Worker-approved title |
| trade_tag | string | Worker-approved category |
| skills | JSON list | Skills associated with project |
| description | text | Worker-approved / AI-assisted |
| image_paths | JSON list | Local file paths or URLs |
| before_image_path | string nullable | Optional |
| after_image_path | string nullable | Optional |
| status | enum | `SUBMITTED`, `CLIENT_CONFIRMED`, `DECLINED` |
| ai_assisted | boolean | Metadata assistance marker |
| submitted_at | datetime | UTC |
| confirmed_at | datetime nullable | UTC |
| client_name | string nullable | Optional; avoid exposing publicly unless consented |

### VerificationRequest

| Field | Type | Notes |
|---|---|---|
| id | UUID/string | Internal primary key |
| project_id | FK unique | One active verification request per project for MVP |
| token_hash | string unique | Store hash, not raw token |
| expires_at | datetime | UTC |
| used_at | datetime nullable | Null until consumed |
| created_at | datetime | UTC |

### VerificationEvent

| Field | Type | Notes |
|---|---|---|
| id | UUID/string | Internal primary key |
| project_id | FK | Project confirmed |
| event_type | string | `CLIENT_CONFIRMED` or `CLIENT_DECLINED` |
| client_name | string nullable | Optional |
| created_at | datetime | UTC |
| source | string | e.g. `public_verification_link` |

### Design notes

- Do not store raw verification tokens in the database. Generate a cryptographically random token, return it once to the frontend, store only a secure hash.
- For a hackathon MVP, one active token per project is sufficient. Regenerating a link should revoke the previous request.
- Confirmation must update the project status and consume the token in one database transaction.
- Keep verification event history separate from the current project status.
- Do not expose phone, token hash, internal IDs or client private details from public endpoints.
- SQLite is sufficient for the demo; use UTC timestamps.

## 6. API contract

Base path: `/api`

### Worker endpoints

| Method | Route | Purpose |
|---|---|---|
| POST | `/workers` | Create worker from approved profile |
| POST | `/workers/voice-extract` | Audio/transcript to editable profile draft |
| GET | `/workers/{public_id}` | Worker owner/demo profile view |
| PATCH | `/workers/{public_id}` | Update worker profile |
| GET | `/workers/{public_id}/public` | Public-safe profile |

### Portfolio endpoints

| Method | Route | Purpose |
|---|---|---|
| POST | `/workers/{public_id}/projects` | Upload project and metadata |
| GET | `/workers/{public_id}/projects` | List worker projects |
| POST | `/projects/{project_id}/suggest-metadata` | AI title/tag/description suggestion |
| POST | `/projects/{project_id}/verification-link` | Create/revoke verification token |
| GET | `/verify/{token}` | Fetch minimal confirmation context |
| POST | `/verify/{token}/confirm` | Confirm or decline the project |

### Discovery endpoints

| Method | Route | Purpose |
|---|---|---|
| POST | `/discovery/parse` | Natural-language query to structured requirement |
| POST | `/discovery/match` | Filter, rank and explain eligible workers |

### Health / demo

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/demo/reset` | Optional development-only reset; never expose in production |

## 7. Request / response shapes

### Voice extraction

Request: multipart audio upload OR JSON transcript.

```json
{
  "transcript": "My name is Ramesh. I am an electrician with eight years of experience in Akurdi."
}
```

Response:

```json
{
  "draft": {
    "name": "Ramesh",
    "primary_trade": "electrician",
    "skills": [],
    "experience_years": 8,
    "location": "Akurdi",
    "daily_rate_inr": null,
    "bio": null,
    "preferred_language": "en"
  },
  "missing_fields": ["skills"],
  "needs_review": true
}
```

The example is illustrative. The model must not infer skills or rate from the occupation.

### Project metadata suggestion

```json
{
  "title": "Residential electrical installation",
  "trade_tag": "electrician",
  "skills": ["electrical installation"],
  "description": "Worker-submitted project photo showing an electrical installation.",
  "needs_worker_review": true
}
```

Vision model output is a suggestion only. It must not state that the worker performed the work unless the worker supplied that context.

### Verification link

Response:

```json
{
  "verification_url": "https://frontend.example/verify/<raw-token>",
  "expires_at": "2026-12-06T12:00:00Z"
}
```

Only the raw token in the generated URL is returned once. Never include it in logs.

### Client confirmation

Request:

```json
{
  "decision": "confirm",
  "client_name": "Optional name"
}
```

Response:

```json
{
  "project_id": "project-id",
  "status": "CLIENT_CONFIRMED",
  "confirmed_at": "2026-12-06T10:15:00Z"
}
```

### Discovery

Request:

```json
{
  "query": "Bathroom pipe leaking in Akurdi, budget 2500"
}
```

Parsed requirement:

```json
{
  "trade": "plumber",
  "required_skills": ["pipe repair"],
  "location": "Akurdi",
  "budget_inr": 2500,
  "problem_summary": "Bathroom pipe leakage"
}
```

Match response:

```json
{
  "parsed_requirement": {
    "trade": "plumber",
    "required_skills": ["pipe repair"],
    "location": "Akurdi",
    "budget_inr": 2500
  },
  "matches": [
    {
      "worker_public_id": "US-1042",
      "score": 82,
      "reasons": [
        "Primary trade matches plumbing",
        "Located in Akurdi",
        "Has 2 client-confirmed projects tagged with pipe repair"
      ],
      "evidence_project_ids": ["project-1", "project-2"]
    }
  ],
  "no_match": false
}
```

Example values are illustrative. Every reason must be generated from the database, not copied from model output.

## 8. Matching algorithm

Use AI for natural-language requirement extraction. Use deterministic code for eligibility and ranking.

### Hard filters

- Exclude workers whose primary trade/skills are clearly unrelated.
- Apply location filter when customer specifies a locality and worker location data exists.
- Apply budget ceiling only when worker rate is known; do not silently treat unknown rates as within budget.
- If a hard requirement cannot be satisfied, do not fabricate eligibility.

### Suggested scoring

Normalise each component to 0–100:

- Relevant confirmed-work evidence: 35%
- Location suitability: 25%
- Relevant experience: 20%
- Budget compatibility: 20%

`score = 0.35*R + 0.25*L + 0.20*E + 0.20*B`

Rules:
- If a field is missing, mark it unknown and avoid awarding full points.
- Return score components internally for debugging.
- Return plain-language reasons only when supported by stored data.
- Avoid presenting a score as a probability of job success.
- Do not use a universal star rating.

## 9. AI service boundaries

### `ai_voice.py`

Input: transcript or audio bytes.  
Output: validated `WorkerProfileDraft`.  
Rules: no invented facts; null for missing fields; worker review required.

### `ai_vision.py`

Input: uploaded image and worker-provided context.  
Output: suggested title, trade tag, skills and description.  
Rules: no identity claims, no assertion of ownership, no claim of completion based on image alone.

### `ai_match.py`

Input: natural-language customer query.  
Output: validated structured requirement.  
Rules: extract only what the customer said; unknown fields remain null.

### `matching.py`

Pure deterministic function over structured requirement and database records.  
No LLM call required. Returns ranked matches and evidence IDs.

## 10. Reliability and fallbacks

- Voice AI unavailable: show transcript and manual editable form.
- Browser speech unavailable: allow typed transcript or direct profile entry.
- Vision AI unavailable: allow worker to enter title, trade and description manually.
- Query extraction unavailable: use simple keyword parsing for common trades, localities and budget; show that fallback was used where useful.
- Matching always runs deterministically over stored records.
- Database unavailable: show a clear error; do not display stale success.
- Image upload invalid: reject with a readable message and preserve the rest of the form.

## 11. Security and privacy minimums

- Keep Gemini API key only on backend.
- Restrict upload types to common image formats and enforce a size limit.
- Generate random verification tokens using a cryptographically secure source.
- Store token hashes; use constant-time comparison where appropriate.
- Expire tokens and enforce one-time use.
- Use a transaction for confirmation and token consumption.
- Avoid logging raw tokens, phone numbers or audio contents.
- Public profile endpoints return allowlisted fields only.
- Add basic rate limiting to verification endpoints if feasible.
- Treat seeded records as simulated demo data.
- Do not collect sensitive identity documents for this MVP.

## 12. Deployment notes

For local demo:
- Backend: `uvicorn app.main:app --reload`
- Frontend: `npm run dev`
- SQLite file stored under backend data directory.
- Uploads stored under backend uploads directory.

For hosted demo:
- Ensure persistent storage for SQLite and uploads, or use managed database/object storage.
- Configure CORS explicitly.
- Set frontend API base URL.
- Do not assume local filesystem persistence on serverless hosting.
- Verify QR URLs use the deployed frontend origin, not localhost.
