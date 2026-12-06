# USTAAD — Product Requirements Document

**Version:** 1.0  
**Build context:** 8-hour solo hackathon sprint  
**Product category:** Social impact / workforce technology / employment and skill digitisation

## 1. Product definition

**USTAAD is a voice-first professional identity and trust platform for India's informal skilled workforce.**

It helps workers turn spoken experience and completed projects into a structured, shareable professional identity. Workers can submit project evidence, request client confirmation, and share a QR-based Hunar Card. Customers can describe a real-world work problem and discover suitable workers using evidence-backed matching.

### Product thesis

Workers already possess practical skills and work histories, but those capabilities are often difficult to demonstrate beyond personal recommendations and local networks. USTAAD makes those capabilities easier to document, present, and discover.

### Core promise

**Make a worker's skills visible, their completed work easier to verify, and their professional identity portable.**

## 2. Problem

The challenge brief identifies two sides of the gap:

- Workers such as electricians, plumbers, masons, carpenters, painters and welders often lack a structured digital identity and portfolio for their practical work.
- Customers, homeowners, contractors and businesses struggle to discover suitable local workers and assess their capabilities using reliable evidence.

The product must address accessibility, credibility and discovery. It should not become just another job-listing or service-booking website.

## 3. Target users

### Primary: skilled or semi-skilled worker

- May be more comfortable speaking than filling long forms.
- May use a budget Android smartphone.
- Wants to present trade, skills, experience, location and completed work.
- Wants a simple way to share their professional identity.
- May communicate with customers through calls or WhatsApp.

### Secondary: customer / homeowner / contractor

- Has a concrete repair, installation, maintenance or construction need.
- Wants to find workers by relevant skills and location.
- Wants to inspect work evidence and understand why a worker is recommended.
- Needs a low-friction way to contact a worker.

### Hackathon evaluator

- Needs to understand the problem and product quickly.
- Should be able to test the end-to-end flow without relying on verbal explanation.
- Should see which information is worker-submitted, AI-assisted, or client-confirmed.

## 4. Product principles

1. **Voice reduces friction; it does not remove worker control.** Every extracted profile is editable before saving.
2. **Evidence before claims.** Do not present AI-generated text as proof of work.
3. **Confirmation is specific.** A client confirms one project, not a worker's entire reputation.
4. **Explain every recommendation.** Match reasons must map to actual stored data.
5. **Be honest about uncertainty.** Missing data is unknown, not a positive signal.
6. **Mobile-first and accessible.** Large touch targets, readable type, simple language and clear states.
7. **Small, complete workflow beats feature count.** The hackathon MVP proves one golden path.

## 5. Core user journeys

### Journey A — worker identity

1. Worker opens the onboarding page.
2. Selects a language: English, Hindi or Marathi.
3. Records a short description of their work.
4. Browser speech recognition may provide a transcript fallback where supported.
5. AI extracts a structured draft: name (if spoken), trade, skills, experience, location, indicative daily rate (only if spoken), and short bio.
6. The worker reviews and edits the draft.
7. Worker explicitly confirms and saves the profile.
8. System creates a stable worker ID and public profile URL.

**Requirement:** The system must never invent missing fields. Missing values remain empty and can be entered manually.

### Journey B — project proof and client confirmation

1. Worker opens their profile and adds a completed project.
2. Worker uploads one or more photos and enters any known context.
3. Vision AI proposes a title, trade tag and concise description.
4. Worker reviews and edits the AI proposal.
5. Project is saved as `SUBMITTED`.
6. Worker generates a project-specific verification link.
7. Worker shares the link with the client outside the app.
8. Client opens a minimal page, reviews the project context and confirms or declines completion.
9. On confirmation, the project status becomes `CLIENT_CONFIRMED` and the event is timestamped.
10. The public profile updates its confirmed-project count.

**Important semantic distinction:**
- `SUBMITTED`: worker uploaded the project.
- `AI_ASSISTED`: AI suggested metadata; this is a metadata attribute, not a trust status.
- `CLIENT_CONFIRMED`: a client confirmed that the described project was completed.
- Client confirmation does not independently certify workmanship, safety, quality, or legal identity.

### Journey C — QR Hunar Card

1. Worker opens their public profile.
2. App generates a QR code pointing to the stable public profile URL.
3. Worker can download/print or share the card.
4. A different device scans the QR and opens the public profile.
5. Public profile shows only intentionally public fields and portfolio items.

### Journey D — customer discovery

1. Customer enters or speaks a natural-language request, e.g. “Bathroom pipe leaking in Akurdi, budget ₹2,500.”
2. AI extracts structured requirements: trade, issue/skills, location and budget.
3. Backend filters eligible workers using database facts.
4. A deterministic ranking function orders eligible candidates.
5. Each result displays evidence-backed reasons.
6. Customer can inspect the worker's public profile and use call/WhatsApp links if available.

If no suitable worker meets the hard constraints, return a clear no-match state. Do not fabricate a result.

## 6. MVP scope

### Must ship

- Worker profile creation and editing.
- Voice capture/transcription path with manual fallback.
- AI-assisted profile extraction with schema validation.
- Project photo upload.
- AI-assisted project title/category/summary with manual edit.
- Project-specific verification token.
- Client confirmation page requiring no account.
- Single-use token enforcement and confirmation timestamp.
- Public worker profile.
- QR Hunar Card.
- Problem-first search with structured extraction.
- Deterministic ranking and evidence-backed match reasons.
- English/Hindi/Marathi interface labels for core flows, at minimum.
- Demo seed data clearly identified as simulated.
- Useful loading, error, empty and fallback states.

### Should ship if time allows

- Before/after project image pair.
- Project decline flow with a neutral status.
- Share profile action.
- Download/print card.
- Worker profile completeness indicator.
- Search examples/chips.
- Basic event log for project confirmation.

### Explicit non-goals

- Payments, escrow or commissions.
- In-app chat or real-time messaging.
- Complex OAuth / multi-role enterprise auth.
- Government ID verification or KYC.
- Background checks.
- Public star-rating system.
- Blockchain credentials.
- Nationwide geospatial marketplace.
- Advanced admin dashboard.
- Autonomous multi-agent architecture.
- Claims that the platform certifies workmanship.

## 7. Functional requirements

### Worker profile

- `FR-W1`: Create a worker with a stable public ID.
- `FR-W2`: Store trade, skills, experience, location, optional rate and bio.
- `FR-W3`: Allow edits after AI extraction.
- `FR-W4`: Do not save AI-generated profile data until worker confirms.
- `FR-W5`: Public profile must omit private fields such as phone unless explicitly configured for public display.

### Voice onboarding

- `FR-V1`: Record audio or accept a transcript.
- `FR-V2`: Extract only explicitly supported facts.
- `FR-V3`: Return field-level confidence or missing-field indicators where practical.
- `FR-V4`: Provide editable draft and manual entry fallback.
- `FR-V5`: If AI fails, retain transcript and allow manual completion.

### Portfolio and verification

- `FR-P1`: Create project linked to one worker.
- `FR-P2`: Store uploaded image paths and worker-provided context.
- `FR-P3`: AI may propose metadata; worker must be able to edit it.
- `FR-P4`: Generate cryptographically random, single-use, expiring verification token.
- `FR-P5`: Token must map to exactly one project.
- `FR-P6`: A token can be used only once.
- `FR-P7`: Record confirmation timestamp and optional client name.
- `FR-P8`: Public UI must distinguish submitted from client-confirmed projects.
- `FR-P9`: Do not expose verification tokens in public worker profile responses.

### Matching

- `FR-M1`: Accept natural-language customer request.
- `FR-M2`: Extract structured requirements using AI, with a deterministic fallback.
- `FR-M3`: Filter by trade/skills, location and budget where data exists.
- `FR-M4`: Rank candidates deterministically.
- `FR-M5`: Return match reasons backed by actual worker/project fields.
- `FR-M6`: Do not treat missing availability or rate as a positive match.
- `FR-M7`: Return no-match when no eligible candidate exists.

### Public identity

- `FR-I1`: Stable public worker route.
- `FR-I2`: QR points to that route, not a temporary session.
- `FR-I3`: Show public profile, selected projects and confirmed-work count.
- `FR-I4`: Provide call/WhatsApp links only when worker has opted to display contact information.

## 8. Non-functional requirements

- Mobile-first responsive layout.
- Primary touch targets at least 48 CSS pixels.
- Clear focus states and keyboard accessibility.
- API input validation with Pydantic.
- File type and size validation for uploads.
- Random verification tokens; never use sequential IDs as secrets.
- Rate limit or otherwise protect verification endpoints where feasible.
- No secrets committed to source control.
- AI responses validated against schemas.
- AI timeout/rate-limit fallback must not crash the application.
- Public APIs return only public fields.
- Demo data must be labelled as simulated.
- A fresh database can be seeded reproducibly.

## 9. Success measures for the demo

Do not claim population-scale impact. Measure the prototype:

- Time taken to complete one worker onboarding.
- Number of required fields that needed typing.
- Whether the worker can correct extracted information.
- Whether a project can be submitted and client-confirmed end-to-end.
- Whether QR works on a second device/browser.
- Whether a customer request returns candidates with valid evidence-backed reasons.
- Whether no-match is handled honestly.
- AI failure recovery success.

Record actual observations from test runs. Do not fabricate metrics.

## 10. Acceptance criteria

The MVP is ready to present when:

1. A worker can create and save an editable profile.
2. At least one project can be uploaded and saved.
3. AI metadata is visibly a suggestion and can be edited.
4. A client can confirm the specific project without signing in.
5. Reusing the same verification token fails.
6. Public profile displays client-confirmed status accurately.
7. QR opens the public profile from a second device.
8. A natural-language query returns ranked workers.
9. Each match reason can be traced to stored data.
10. AI/API failure produces a usable fallback rather than a broken screen.

## 11. Product risks

| Risk | Mitigation |
|---|---|
| Speech recognition unavailable | Manual transcript and profile form fallback |
| AI invents fields | Schema validation, source-grounded extraction, worker review |
| Fake project confirmation | Single-use token, project binding, timestamp, clear trust semantics |
| Fake or irrelevant portfolio image | Label as worker-submitted; client confirmation is not image authenticity |
| AI matching overclaims | Database eligibility + deterministic ranking |
| No local workers | Clearly labelled seeded demo data |
| Low bandwidth / mobile constraints | Compressed images, simple pages, clear progress |
| API outage | Deterministic fallback and seeded demo path |

## 12. Positioning statement

USTAAD is not another job board. It helps workers turn practical experience into a portable professional identity, supported by worker-submitted evidence and project-specific client confirmations, then helps customers discover relevant workers through explainable matching.
