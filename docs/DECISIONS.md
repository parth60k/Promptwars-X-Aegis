# USTAAD — Product and Technical Decisions

This document records decisions so the implementation agent does not silently change the product direction.

| Decision | Choice | Reason |
|---|---|---|
| Product centre | Portable worker identity and proof-of-work | More distinctive than generic job listing |
| Onboarding | Voice-led with editable draft | Reduce typing friction without removing user control |
| AI profile extraction | Suggestion only | Prevent invented worker facts |
| Portfolio | Worker-submitted project records | Create structured work history |
| Verification | Project-specific client confirmation | Add a traceable trust signal |
| Verification semantics | Confirms completion, not quality | Avoid overclaiming what the event proves |
| Verification token | Random, expiring, single-use; store hash | Reduce replay and token leakage risk |
| QR | Stable public profile URL | Identity remains useful as portfolio grows |
| Matching | AI parses request; deterministic code filters/ranks | Explainability and reliability |
| Ranking | Evidence-aware weighted score | Avoid LLM-invented recommendations |
| Ratings | No public star-rating MVP | Avoid false precision and reputation gaming |
| Backend | FastAPI + SQLite | Fast, typed, simple hackathon stack |
| Frontend | React + Vite + TypeScript | Fast iteration and clear typing |
| AI | Gemini via backend SDK | Keep API key private and AI calls isolated |
| Storage | Local uploads for demo | Avoid infrastructure overhead; replaceable later |
| Auth | Lightweight demo worker context | Complex auth is out of scope for eight hours |
| Payments/chat | Out of scope | Not needed to prove the core product loop |
| Blockchain | Out of scope | Does not solve the MVP's core trust problem |
| Demo data | Simulated and disclosed | Honest judging and reproducible demo |

## Open questions for post-hackathon validation

- How do workers want to share and manage their public identity?
- What verification methods work for clients with limited digital literacy?
- How should disputed or incorrect confirmations be handled?
- What privacy controls should workers have for phone, locality and project photos?
- How should worker identity be checked if the platform expands beyond a prototype?
- What local partnerships could support initial worker onboarding?
- Which ranking factors actually predict a useful customer-worker connection?
