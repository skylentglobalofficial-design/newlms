# Skylent scoped launch readiness — 2026-12-15

## Baseline (live, read-only)
- Main and public readiness release matched `49f3dfe02738cde854d4aa5b509b6ccfb830090e`.
- GET https://skylent.live/api/v1/health/ready returned status/db/migrations/ai all `ok`. This does not prove authenticated SkyAI functionality.
- The public programme API returned the existing published specialization records. Their individual checkout mappings and next batch dates are null; do not map these to an unrelated offer or collect payment until confirmed.
- Live public college PDF text includes WhatsApp +91 6370044001. The shared contact constants also use 6370044001 / https://wa.me/916370044001. GitHub code search returned no hits for the previous number (not an exhaustive scan of all binaries or CMS data). Existing PDF byte/hash browser assertion is retained.
- The availability-only GET quotes for both `founding-applied-work-sprint` (₹499) and `founding-live-business-deployment` (₹4,999) returned `{"data":null}`. Neither public offer is currently payable. Public event detail retrieval was not successful. No merchant transaction, payment callback or webhook was tested; no production flags were changed.
- The supplied shared conversation URL could not be retrieved; the prior release was independently matched to GitHub and the live readiness endpoint.

## Scoped patch
- Product preview executes the existing read-only SQL worker against its practice CSV; example project card explicitly distinguishes review criteria from a real credential. No AI result is fabricated.
- Decided specialization aliases resolve only to the exact published record; one enquiry CTA is used when the verified checkout target is unavailable. No other-track recommendations, no reserve-workshop CTA in the focused header.
- Public degree marketing routes redirect to the campus portal; admin/native and legacy test routes are preserved. Do not enable public degree marketing before the approved agreement.
- Campus value block includes the requested deliverables. ₹500 credit is subject to eligibility and confirmation; no new credit ledger/payment feature is implemented. Assessment-based readiness is not a hiring prediction.
- Existing database, LMS, payment code, manifest, sitemap and deployment flags are untouched.

## Release gates — pending execution
- `npx tsc --noEmit`
- `npm run backend:typecheck`
- `npm run build`
- `node --import tsx scripts/test-homepage-links.ts`
- Public Playwright regressions at desktop/mobile: hero query, focused views, campus block, contact.
- Authenticated Playwright: student/admin/college/faculty with isolated QA identities; screenshots and exact per-tab errors required. Not verified in the production browser. No credentials available in this chat and the container could not resolve GitHub or skylent.live, so local execution was blocked. The supplied QA script is loopback-only and records navigation results and control inventory, not a claim that every mutation is tested.

**Release decision: HOLD until new-commit checks and four-role screenshot evidence pass. Do not merge/deploy or change production PayU flags merely because a previous release passed.**

## CI run 49594558699 — first patch commit
- Failed: frontend TypeScript TS2550 (`Object.hasOwn` requires a newer lib); fixed with `Object.prototype.hasOwnProperty.call` without changing compiler target.
- Failed: dashboard navigation static assertion for the original unfiltered route expression; updated to assert both exact focused route and legacy/unfiltered fallback.
- Passed: backend typecheck, production build, Prisma validation, QA migration replay, auth/LMS, role authorization, AI integration, labs, projects, PayU sandbox fixture and learner journey.
- Homepage presentation run 49594558628 passed link/state checks; browser step was still running when this update was prepared.
- These results are from the first commit, not the corrected branch tip. Full rerun required.
