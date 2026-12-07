# Skylent approved ecosystem — design review / integration

Approved visual reference: [standalone HTML](./skylent-reference-matched.html). Open the file locally in a browser. The reference is deliberately stored under docs, not shipped as an application route; its local demo dashboard, metrics, and simulated AI must not replace real accounts or data.

## Changes in this PR
- Native React homepage: learner portrait, original approved headline, responsive violet/white design, programme explorer using existing live catalogue hooks, degree pathways, SkyLab project presentation, SkyAI learning companion, mentor-support section and footer.
- Existing programme selection remains in-page; catalogue availability, links, loading and retry behavior remain data-backed.
- Degree detail heroes use approved portrait treatment with actual record titles and existing admissions enquiry. Current repository has no confirmed B.Sc. Data Science & AI listing. No fake degree, faculty, admissions dates or university association is introduced.
- Learner navigation adds SkyAI and labels existing projects/labs as SkyLab. Both guided product surfaces are reused in the authenticated dashboard. Existing enrollment, project, certificate, payment, role and AI lesson authorization remain intact.
- Dashboard summary displays current real course progress and counts already loaded by dashboard. No fake public learner metrics, testimonials, ratings, logos or endorsements.
- Developer-managed verified learner metric is off by default. To publish, update src/pages/home/public-learner-metric.ts only with a verified lower bound, source and activity window. An authenticated admin editor and server persistence are a separate feature.
- Two illustrative portrait crops and coded robot SVG from the approved design. Reference art is limited resolution; replace only with approved higher-resolution assets in a later asset-quality pass.

## Review / release checklist
- [ ] CI frontend TypeScript and production build
- [ ] Existing catalogue parity, security, role and learner flow checks
- [ ] Browser visual review of homepage, catalogue tabs and mobile drawer, both degree modes, SkyLab and SkyAI, authenticated dashboard (320/390/768/1024/1440px)
- [ ] Verify real enrolled learner flow to contextual lesson AI; public example does not call AI
- [ ] Verify no fake public statistics / testimonials; review asset provenance and production asset quality
- [ ] Confirm degree listing facts and institution before advertising an exact degree title
- [ ] Confirm developer-managed metric configuration is adequate, or add authenticated admin support in follow-up

The approved standalone prototype was browser-tested in the previous review. This native integration was assembled using the GitHub connector against the pinned base; local clone/build is blocked by DNS in the current environment. Do not merge until CI and visual review pass.
