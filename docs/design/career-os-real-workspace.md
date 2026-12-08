# Career Portfolio follow-through

Baseline: PR #257. Scope: signed-in Career OS and Career Rise, preserving the approved Heritage Olive public and student workspace, course authoring, and admin styling.

## Decisions

The existing backend access contract and existing `test-career-os-lock` / `test-career-rise` assertions define an explicit CareerOsAccess grant. Career Rise's measured module threshold is a separate activation; no role, local storage, email, or mocked quiz/project progress grants Career OS access. The legacy /career/activate endpoint confirms an existing entitlement and never inserts a grant. Existing grants are unchanged. A different commercial self-enrolment policy needs a separately approved server-side rule, including actual offer, quiz, evidence and validity checks.

The signed-in overview displays real API counts independently. No sample job applications, fixed match percentages, assumed completion, or promise of extra practice. Employer listings remain searchable, including when no jobs are published, and saved jobs have their own empty state. Existing application sharing actions remain in the job detail panel. Interview questions use the existing role-tag API and support additional pages. No Finance or Marketing questions are invented.

## Release checklist

- Exact-head CI: release gate and homepage presentation; added Career Rise and Career OS lock tests.
- Two users in one browser: account A explicitly entitled, B locked; no earlier account data displayed, including on refresh and logout.
- Locked: no course, partially complete modules, eligible Career Rise, activated Career Rise, API failure and retry.
- Entitled: direct nested routes, empty real profile/evidence/jobs/applications/interviews/support, role-tag question search, load more, real saved listing and application persistence. No sample opportunities.
- Desktop/mobile: overview, all subnav destinations, opportunities zero results and saved view, accessible buttons and keyboard focus. No changes to approved Home/Courses/authoring.
- Production verification requires an authorised session and successful deployment. No production rows are changed by this PR.

The remaining product-level audit for SkyLab, SkyAI, other public pages and other role dashboards is separate. This PR is not a claim of complete end-to-end product validation.
