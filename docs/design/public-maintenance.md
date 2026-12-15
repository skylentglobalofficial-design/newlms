# Temporary public website maintenance

User requested that skylent.live display an under-construction page while the new design is developed and reviewed locally. This branch is based on production main, not the pending visual redesign PR #261.

Production Express serves a standalone branded HTML page with HTTP 503, Retry-After and no-store for public marketing pages, including the homepage and direct catalogue links. On the canonical skylent.live domain this temporary release defaults to maintenance. Local development, CI and other preview hosts remain open unless explicitly opted in. A meta flag also takes in-app public marketing navigation to the server's maintenance response on the updated SPA.

Operational routes are deliberately preserved: login/signup/reset, dashboards, lessons, labs, Career Prep, checkout, APIs, credential verification, legal and contact pages. This is a presentation switch, not a security boundary or a registration/payment shutdown. Old already-loaded browser tabs may need a refresh. No database records, DNS, credentials or payment settings are changed.

## Deploy and reopen

1. Run both normal CI gates. Merge only this maintenance PR (not #261 or the local prototype). Verify Railway production is deployed at the resulting commit.
2. From a signed-out browser and with HTTP probes, verify / and /courses return 503, Retry-After, and no-store; /login and /verify still load; /api/v1/health is healthy. With authorised learner/admin accounts, smoke test their existing workspace. Do not submit a payment for the check.
3. Keep design work local until approved. To reopen the website, set SKYLENT_PUBLIC_MAINTENANCE=0 in the production service's variables, review and deploy that change. Alternatively revert the maintenance commit. Explicit 1 forces maintenance on a production preview host; local Vite is unaffected. After reopening verify public pages return 200 and the maintenance meta is absent.
4. This is intentionally a temporary release; do not carry the default-on behaviour into unrelated later releases. A prolonged 503 can affect search visibility, so keep the maintenance window as short as practical.

Live host and authenticated production sessions were not verified in this environment.
