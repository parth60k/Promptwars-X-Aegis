# USTAAD — Design System

**Visual direction:** sunlit utility, trustworthy, human, practical.  
**Reference metaphor:** a well-designed UPI app meets a physical professional identity card.

## 1. Design principles

1. **Worker-first, not dashboard-first.** One primary action per screen.
2. **Readable in bright daylight.** High contrast, simple surfaces, no subtle low-contrast text.
3. **Respect the user's time.** Short forms, progressive disclosure, visible progress.
4. **Make trust legible.** Submitted, AI-assisted and client-confirmed must look different.
5. **No AI slop.** No neon gradients, glassmorphism, excessive blur, fake charts or decorative AI badges.
6. **Mobile-first.** Design for a budget Android phone before desktop.
7. **Plain language.** Avoid technical terms such as “semantic embedding” or “verification token” in worker-facing UI.

## 2. Visual tokens

### Colour

| Role | Token | Value | Usage |
|---|---|---|---|
| Background | Stone 50 | `#FAFAF9` | Main page canvas |
| Surface | White | `#FFFFFF` | Cards and forms |
| Border | Stone 200 | `#E7E5E4` | Dividers and card outlines |
| Primary text | Stone 900 | `#1C1917` | Main copy |
| Secondary text | Stone 600 | `#57534E` | Labels and supporting text |
| Primary accent | Terracotta | `#C2410C` | Primary CTA, active states |
| Accent hover | Terracotta dark | `#9A3412` | Hover/pressed state |
| Confirmed | Emerald 700 | `#047857` | Client-confirmed state only |
| Confirmed surface | Emerald 50 | `#ECFDF5` | Confirmed badge background |
| Warning | Amber 700 | `#B45309` | Expiring link / caution |
| Error | Red 700 | `#B91C1C` | Failed actions |

Do not use green for generic success unrelated to client confirmation if it could be mistaken for project verification.

### Typography

Use a highly legible sans-serif such as Inter or system UI.

- Page title: 28–32px, bold.
- Section title: 20–24px, semibold.
- Card title: 16–18px, semibold.
- Body: 15–16px.
- Supporting label: 13–14px.
- Avoid tiny text below 12px.
- Use sentence case, not all-caps labels.

### Spacing and shape

- Base spacing: 4px scale.
- Main content max width: 1120px.
- Mobile page gutters: 16px.
- Desktop page gutters: 24–32px.
- Card radius: 12–16px.
- Input/button radius: 10–12px.
- Border: 1px solid `#E7E5E4`.
- Avoid heavy shadows; use subtle border and surface contrast.

## 3. Navigation and information architecture

Top-level routes:

- `/` — customer discovery.
- `/onboard` — worker voice onboarding.
- `/worker/:publicId` — worker profile / Hunar Card.
- `/verify/:token` — client confirmation.
- `/worker/:publicId/edit` — worker profile edit (can be a simple demo route).

Keep navigation simple:
- USTAAD wordmark.
- “Find a worker” link.
- “Create worker profile” CTA.
- Language switcher: EN / हिं / मर.

Avoid a complex sidebar.

## 4. Core screens

### A. Customer discovery (`/`)

Purpose: customer can describe a problem without knowing the exact trade name.

Layout:
1. Header with USTAAD wordmark and language control.
2. Strong headline: “What needs fixing?”
3. Large natural-language input.
4. Example chips:
   - “Bathroom leakage in Akurdi”
   - “Need a painter for a 2BHK in Wakad”
   - “Install an inverter near Nigdi”
5. Search CTA.
6. Results with worker name, trade, locality, experience, rate if known, confirmed project count and match reasons.
7. Clear no-match state.

Do not display unsupported star ratings or fake “98% match” confidence.

### B. Worker onboarding (`/onboard`)

Purpose: create a profile without forcing a long form.

Layout:
1. Short explanation: “Tell us about your work.”
2. Language switcher.
3. Large microphone control with clear recording state.
4. Recording timer and stop action.
5. Transcript preview/edit field.
6. “Create my profile” action.
7. Editable structured preview.
8. Missing fields shown as optional prompts, not blockers unless essential.
9. Save profile CTA.

States:
- idle
- requesting microphone permission
- recording
- processing
- draft ready
- AI unavailable / manual entry
- saved

Never imply recording is active without a visible indicator. Provide a stop/cancel action.

### C. Worker profile and Hunar Card (`/worker/:publicId`)

Purpose: present a portable professional identity.

Layout:
1. Worker name, trade and locality.
2. Download/share Hunar Card.
3. QR code linked to stable public profile.
4. Skills and experience.
5. Work history with project cards.
6. Confirmed project count.
7. Call/WhatsApp buttons only if public contact is enabled.
8. Worker-only controls for adding a project and requesting confirmation.

Each project card shows:
- Project image(s).
- Title and trade.
- Short description.
- Status badge.
- If confirmed: “Client confirmed” and date.
- If submitted: “Worker submitted — not yet client-confirmed”.

### D. Client confirmation (`/verify/:token`)

Purpose: client can confirm a specific project with minimal friction.

Layout:
1. USTAAD wordmark.
2. “Confirm completed work” heading.
3. Worker name and project title.
4. Project photo/context.
5. Plain-language statement: “You are confirming that this work was completed. This does not rate or certify its quality.”
6. Optional client name field.
7. Confirm and Decline actions.
8. Success / expired / already-used state.

No account creation. No dark patterns. No preselected confirmation.

### E. Hunar Card print view

- High-contrast white/stone card.
- Worker name and trade are prominent.
- Worker public ID.
- QR code with adequate quiet zone.
- Confirmed project count with exact label.
- Short URL fallback under QR.
- Avoid displaying private phone unless opted in.
- Print stylesheet hides navigation and buttons.

## 5. Component inventory

- `AppHeader`
- `LanguageSwitcher`
- `VoiceRecorder`
- `TranscriptEditor`
- `WorkerProfileForm`
- `WorkerProfileHeader`
- `HunarCard`
- `ProjectCard`
- `ProjectStatusBadge`
- `ProjectUploadForm`
- `VerificationRequestPanel`
- `ClientVerificationPage`
- `ProblemSearch`
- `SearchExampleChips`
- `WorkerMatchCard`
- `MatchReasonList`
- `EmptyState`
- `ErrorState`
- `LoadingState`
- `Toast` or inline feedback

## 6. Trust status language

Use exact labels consistently:

- **Worker submitted** — the worker added this project.
- **AI-assisted details** — AI suggested metadata, reviewed by the worker.
- **Client confirmed** — a client confirmed completion through the project-specific link.

Do not use:
- “AI verified”
- “Authentic worker”
- “Certified professional”
- “Guaranteed quality”
- “Fraud-proof”
- “Trusted 100%”

## 7. Interaction rules

- Primary buttons minimum 48px high.
- Inputs minimum 48px high.
- Microphone control at least 64px.
- Every async action has loading and error states.
- Disable duplicate submission while request is pending.
- Preserve form data after recoverable errors.
- Confirm destructive or irreversible actions.
- Use inline validation near the field.
- Provide keyboard focus indicators.
- Do not rely on colour alone to communicate status.
- Keep motion subtle and respect reduced-motion preferences.

## 8. Responsive behaviour

### Mobile
- Single-column layout.
- Sticky bottom CTA only when it does not obscure content.
- Full-width inputs and primary buttons.
- Project cards stacked.
- Hunar Card fits viewport and can be downloaded/printed.

### Desktop
- Main content max width 1120px.
- Discovery input and results use a clear hierarchy.
- Worker profile may use two columns, but do not shrink text.
- Verification page remains narrow and focused.

## 9. Content tone

Friendly, respectful and direct. Avoid patronising language.

Prefer:
- “Tell us about your work”
- “Review your profile”
- “Add completed work”
- “Ask your client to confirm”
- “Client confirmed”
- “Find someone for this job”

Avoid:
- “Digitise your human capital”
- “Leverage AI-powered synergies”
- “Unleash your potential”
- “Revolutionary blockchain reputation”
