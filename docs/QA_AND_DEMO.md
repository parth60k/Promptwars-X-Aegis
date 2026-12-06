# USTAAD — QA, Acceptance Tests and Demo Script

## 1. Golden-path demo

Use clearly labelled simulated data. A suggested worker is Ramesh, an electrician in Akurdi. The name and records are demo fixtures, not claims about a real person.

### Walkthrough

1. Open `/onboard`.
2. Select Marathi or Hindi (English is acceptable if language support is incomplete).
3. Record or enter a short worker introduction.
4. Show the extracted profile draft.
5. Correct one field and save.
6. Open the worker profile.
7. Upload a project image and enter context.
8. Show AI metadata suggestions and edit them.
9. Generate a client verification link.
10. Open the link in a private browser or second device.
11. Confirm that the project was completed.
12. Return to the worker profile and show the updated client-confirmed status.
13. Open/download the Hunar Card.
14. Scan the QR on another device.
15. Enter a customer problem, e.g. “Need an electrician for inverter installation in Akurdi.”
16. Show ranked workers and explain the evidence behind one result.

## 2. Acceptance test checklist

### Worker profile
- [ ] Create worker with valid data.
- [ ] Edit worker after creation.
- [ ] Missing experience remains null if not supplied.
- [ ] Missing daily rate remains null if not supplied.
- [ ] Public endpoint omits private phone unless opted in.

### Voice
- [ ] Microphone permission granted path.
- [ ] Microphone denied path.
- [ ] Browser speech API unavailable path.
- [ ] AI timeout path.
- [ ] Transcript can be edited.
- [ ] Extracted profile can be edited before save.
- [ ] AI does not invent skills or years of experience.

### Portfolio
- [ ] Valid image upload succeeds.
- [ ] Unsupported file type is rejected.
- [ ] Oversized image is rejected.
- [ ] AI suggestion is editable.
- [ ] Project remains `SUBMITTED` before client confirmation.
- [ ] Image failure does not silently create a broken project.

### Verification
- [ ] Valid token loads correct project.
- [ ] Expired token cannot confirm.
- [ ] Used token cannot confirm again.
- [ ] Token for project A cannot confirm project B.
- [ ] Confirmation timestamp is recorded.
- [ ] Confirmation event is recorded once.
- [ ] Public profile shows client-confirmed status accurately.
- [ ] Raw token and token hash are not exposed in public APIs or logs.

### QR and public identity
- [ ] QR points to stable public URL.
- [ ] QR works on another device/browser.
- [ ] QR does not contain a temporary session URL.
- [ ] Public endpoint does not expose private fields.
- [ ] Print layout is readable.

### Matching
- [ ] Trade and skills are parsed.
- [ ] Locality is parsed when stated.
- [ ] Budget is parsed when stated.
- [ ] Ranking is deterministic for same input/data.
- [ ] Every reason maps to a stored fact.
- [ ] Missing rate is not described as within budget.
- [ ] No eligible workers returns no-match.
- [ ] AI parsing failure uses fallback or asks for clarification.

### Overall
- [ ] Frontend builds.
- [ ] Backend starts from a clean database.
- [ ] No critical browser console errors.
- [ ] Mobile layout is usable.
- [ ] No dead buttons.
- [ ] Seed data is labelled as demo data.

## 3. Suggested demo fixtures

Create 4–6 workers across trades and localities. Keep data internally consistent.

Example fixture ideas:
- Electrician in Akurdi, 8 years, 3 client-confirmed electrical projects.
- Plumber in Nigdi, 6 years, 2 client-confirmed plumbing projects.
- Painter in Wakad, 5 years, 1 client-confirmed painting project.
- Carpenter in Ravet, 9 years, 2 client-confirmed carpentry projects.

If using pre-confirmed demo records, label the environment as demo and disclose that those records are simulated. Do not present them as real client verifications.

## 4. Judge questions and honest answers

### “How do you prevent fake work?”

USTAAD does not claim to eliminate fraud. Each project is worker-submitted and can receive a project-specific client confirmation through a unique, expiring, single-use link. That provides a traceable confirmation event, not independent certification of workmanship or identity.

### “Can AI verify the worker's skills from a photo?”

No. AI only suggests project metadata such as a title, category and description. A photo alone cannot establish who performed the work or whether it was completed. The worker reviews the suggestion, and client confirmation is a separate step.

### “Why not just use WhatsApp?”

WhatsApp is useful for communication, but it does not by itself provide a structured, portable portfolio with project-level confirmation and searchable skill information. USTAAD is designed to create that reusable work identity while still allowing workers to share it through WhatsApp.

### “How is this different from a service marketplace?”

USTAAD's core focus is the worker's professional identity and work history, not only booking a service. Discovery is one way that identity creates opportunity.

### “Why use AI?”

Voice extraction reduces form-filling friction; vision assistance reduces the effort of documenting projects; natural-language parsing helps customers describe a problem without knowing the exact trade taxonomy. Verification and final ranking remain deterministic and evidence-based.

### “What happens if Gemini is down?”

The worker can use manual entry, project metadata can be entered manually, and matching can use a deterministic fallback parser. AI failure should reduce convenience, not make the core product unusable.

### “Are these real workers?”

For the hackathon demonstration, seeded records are simulated. The prototype demonstrates the workflow and data model; it does not claim live adoption or real-world impact beyond tests actually conducted.

## 5. Impact measurement sheet

Record real values during testing:

| Metric | Test result |
|---|---|
| Worker onboarding time | Fill after testing |
| Number of fields typed manually | Fill after testing |
| Profile extraction corrections | Fill after testing |
| Project upload completion | Fill after testing |
| Client confirmation completion | Fill after testing |
| QR scan success on second device | Pass/fail |
| Matching query result quality | Notes after testing |
| AI fallback test | Pass/fail |

Do not convert a small prototype test into a nationwide impact claim.
