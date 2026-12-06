# USTAAD — Eight-Hour Implementation Plan

**Goal:** deliver one complete, reliable product loop rather than a large collection of partial features.

## 0. Before coding

- Open the repository in the IDE.
- Ask the agent to inspect the current files and report what exists.
- Do not overwrite a working project without understanding it.
- Confirm Python and Node versions.
- Create `.env` files from examples.
- Start the backend and frontend health checks early.
- Keep one terminal for backend and one for frontend.

## 1. Time-boxed phases

| Phase | Time | Duration | Deliverable |
|---|---:|---:|---|
| 0. Foundation | 00:00–00:35 | 35m | Repo, schema, API skeleton, seed plan |
| 1. Worker identity + voice | 00:35–01:35 | 60m | Editable profile creation |
| 2. Proof-of-work portfolio | 01:35–02:45 | 70m | Upload project and AI metadata suggestion |
| 3. Client confirmation | 02:45–03:35 | 50m | Single-use project-specific confirmation |
| 4. QR Hunar Card | 03:35–04:20 | 45m | Stable public profile and QR |
| 5. Problem-first matching | 04:20–05:30 | 70m | Parsed request, deterministic ranking |
| 6. UI integration and polish | 05:30–06:35 | 65m | Responsive coherent interface |
| 7. Golden-path QA | 06:35–07:35 | 60m | End-to-end tested flow |
| 8. Pitch and submission | 07:35–08:00 | 25m | Stable demo and explanation |

## Phase 0 — Foundation (35 minutes)

### Tasks
- Inspect repo; preserve useful existing work.
- Create backend and frontend skeleton.
- Add config, database connection, health endpoint.
- Define SQLAlchemy models and Pydantic schemas.
- Define API route contracts before building pages.
- Add `.env.example`.
- Seed 5–10 realistic but explicitly simulated local workers and sample projects only if time allows.

### Exit criteria
- Backend starts.
- `/health` returns healthy.
- Database tables create successfully.
- Frontend starts and can call backend health endpoint.
- No API keys committed.

### If behind
Use 4–5 seed workers, not 10. Do not spend time polishing seed content.

## Phase 1 — Worker identity and voice (60 minutes)

### Tasks
- Build onboarding page.
- Add voice capture or transcript input.
- Add Web Speech API fallback only where supported.
- Implement `POST /workers/voice-extract`.
- Validate model output with Pydantic.
- Show editable preview.
- Save only after explicit worker confirmation.
- Implement create/get/update worker endpoints.

### Exit criteria
- A worker can create a profile.
- Missing fields remain missing.
- User can edit before save.
- Manual entry works without microphone permission.
- AI failure does not block onboarding.

### Scope cut
If raw audio upload becomes a time sink, accept browser transcript text and demonstrate voice capture through browser speech recognition. Keep manual transcript editing.

## Phase 2 — Proof-of-work portfolio (70 minutes)

### Tasks
- Add project upload form.
- Validate image MIME type and size.
- Store file under uploads directory.
- Save project record.
- Implement AI metadata suggestion endpoint.
- Show proposed title, category and description as editable suggestions.
- Keep status as `SUBMITTED` until client confirmation.

### Exit criteria
- Project and image persist.
- AI suggestion can be edited.
- UI clearly says worker-submitted.
- AI never changes trust status.

### Scope cut
If vision API integration is unstable, use manual metadata entry and keep the AI service behind an interface for later. Do not fake a vision call.

## Phase 3 — Client confirmation (50 minutes)

### Tasks
- Generate secure random token.
- Store only token hash.
- Create expiry.
- Build public verification page.
- Fetch project-specific details.
- Confirm or decline.
- Consume token and record event in a transaction.
- Prevent reuse and expired-token confirmation.

### Exit criteria
- One project produces one link.
- Client can confirm without account.
- Confirmed timestamp appears.
- Second use fails.
- Public project status changes correctly.

### Priority
This is a signature feature. Do not cut the single-use check.

## Phase 4 — QR Hunar Card (45 minutes)

### Tasks
- Build public-safe profile endpoint.
- Build public profile page.
- Generate QR from stable public URL.
- Add short URL fallback.
- Add print/share action.
- Test QR on a second device/browser.

### Exit criteria
- QR does not point to localhost in deployed demo.
- Public response omits private fields and verification tokens.
- Confirmed project count is accurate.
- Card labels are honest.

## Phase 5 — Problem-first matching (70 minutes)

### Tasks
- Build natural-language search UI.
- AI parses trade, skills, locality and budget.
- Validate parsed query.
- Deterministic backend filters and ranks workers.
- Generate match reasons from actual records.
- Return no-match state when appropriate.
- Add deterministic fallback parser for common demo requests.

### Exit criteria
- Query returns eligible workers.
- Reasons map to stored facts.
- Unknown rate/availability is not treated as a positive match.
- No suitable worker produces a no-match state.

### Scope cut
Do not build embeddings, vector search or agent orchestration. A well-designed deterministic matching layer is enough for this MVP.

## Phase 6 — Integration and polish (65 minutes)

### Tasks
- Ensure navigation and API calls are connected.
- Add loading, empty and error states.
- Add mobile responsive layout.
- Add language switcher for core labels.
- Ensure all forms preserve user input on failure.
- Check keyboard focus and touch target sizes.
- Remove dead buttons and placeholder links.

### Exit criteria
- No obvious broken route.
- No button that appears functional but does nothing.
- No critical console errors.
- Mobile experience is usable.

## Phase 7 — Golden-path QA (60 minutes)

Run the exact sequence in `QA_AND_DEMO.md`.

Test:
- Worker onboarding.
- Profile edit.
- Project upload.
- Metadata suggestion.
- Verification link.
- Confirmation.
- Token reuse.
- Public profile.
- QR scan on second device.
- Customer matching.
- No-match.
- AI failure fallback.

Do not add features during this phase unless a critical bug is fixed.

## Phase 8 — Pitch and submission (25 minutes)

Prepare:
- One-line definition.
- 30-second problem pitch.
- 90-second product walkthrough.
- Clear explanation of what is AI-assisted and what is deterministic.
- Demo data disclaimer.
- README with setup steps.
- Backup screen recording or screenshots if permitted by event rules.

## 2. Priority ladder

### P0 — must work
- Worker profile.
- Project upload.
- Client confirmation with single-use token.
- Public profile / QR.
- Matching based on real stored data.
- End-to-end demo.

### P1 — should work
- AI voice extraction.
- AI vision metadata.
- AI requirement parsing.
- Multilingual labels.
- Print/share card.

### P2 — only if time remains
- Before/after image pairs.
- Advanced follow-up interview.
- Profile completeness indicator.
- More polished analytics.

## 3. Agent workflow

Use one coding agent with small, verifiable tasks. After each phase:

1. Ask it to list files changed.
2. Ask it to run relevant tests/build.
3. Inspect the diff.
4. Test the workflow yourself.
5. Commit or checkpoint before proceeding.

Do not ask an agent to “build the entire app” in one prompt. It increases the chance of mismatched assumptions, duplicate components and untested integration.

## 4. Stop conditions

Stop adding features when:
- The golden path works.
- The main screens are coherent on mobile.
- The verification token cannot be reused.
- Matching reasons are evidence-backed.
- The demo can be reset and replayed.

A stable, explainable MVP is the target.
