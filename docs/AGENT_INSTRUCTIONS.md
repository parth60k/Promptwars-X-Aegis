# Instructions for the IDE Coding Agent

You are the implementation agent for **USTAAD**, an eight-hour solo hackathon MVP.

## 1. Read before coding

Read these documents in order:

1. `docs/PRD.md`
2. `docs/ARCHITECTURE.md`
3. `docs/DESIGN_SYSTEM.md`
4. `docs/IMPLEMENTATION_PLAN.md`
5. `docs/QA_AND_DEMO.md`

Then inspect the existing repository. Do not assume it is empty. Report:
- Current framework and versions.
- Existing routes and components.
- Existing backend endpoints and models.
- What can be reused.
- Any conflicts with the product documents.

Do not overwrite working code without explaining why.

## 2. Product truth

USTAAD is a **portable worker identity and trust platform**, not a generic AI job board.

The core loop is:

Worker voice onboarding → editable profile → project portfolio → project-specific client confirmation → QR public identity → evidence-backed customer matching.

Keep this product loop visible in architecture, UI and demo.

## 3. Non-negotiable rules

- Do not invent worker facts, skills, experience, rates, availability or client confirmations.
- AI-generated metadata is a suggestion, never proof.
- A project is not client-confirmed until a valid client action succeeds.
- Client confirmation means the client confirmed completion; it does not certify quality or workmanship.
- Use unique, expiring, single-use verification tokens.
- Store token hashes, not raw tokens.
- Never expose verification tokens, token hashes, internal secrets or private contact details in public APIs.
- Every match reason must be backed by database fields.
- Missing data is unknown; do not treat it as a positive match.
- Seed data must be visibly labelled as simulated demo data.
- No fake buttons or dead-end interactions.
- Do not add payments, chat, blockchain, complex auth, vector databases, multi-agent orchestration or admin dashboards unless explicitly requested.
- Keep Gemini API keys on the backend only.

## 4. Coding approach

Work in small phases. Do not generate the entire application in one pass.

For each phase:
1. State the implementation plan briefly.
2. Make the smallest coherent change.
3. Run relevant tests, type checks or builds.
4. Report files changed and commands run.
5. Report remaining issues honestly.
6. Wait for the next phase instruction unless the user explicitly asks you to continue.

Keep API contracts and types aligned. Prefer a typed API client on the frontend and Pydantic schemas on the backend.

## 5. Code quality

- Use clear names and small modules.
- Keep AI calls in dedicated service modules.
- Keep deterministic verification and matching logic outside LLM prompts.
- Validate all external inputs.
- Handle loading, empty and error states.
- Avoid duplicate state and duplicated API logic.
- Do not add dependencies without a clear reason.
- Keep secrets out of source control.
- Add a small test for security-sensitive logic, especially token reuse/expiry and matching explanations.

## 6. Visual quality

Follow `docs/DESIGN_SYSTEM.md`:
- Warm stone background, white surfaces, terracotta primary action, emerald reserved for client-confirmed status.
- Mobile-first, high contrast, 48px minimum touch targets.
- No neon gradients, glassmorphism, fake analytics, excessive animation or generic AI dashboard aesthetics.
- Worker-facing language should be simple and respectful.

## 7. First task prompt

Start by inspecting the repository and returning a concise implementation report. Do not write application code until the inspection is complete.

After inspection, implement **Phase 0 only** from `docs/IMPLEMENTATION_PLAN.md`. Stop and report when Phase 0 exit criteria pass.
