# Career Portfolio follow-through

Baseline: PR #257. Scope: signed-in Career Prep and Career Rise, preserving the approved Heritage Olive public and student workspace, course authoring, and admin styling.

## Decisions

The existing backend access contract and existing `test-career-os-lock` / `test-career-rise` assertions define an explicit CareerOsAccess grant. Career Rise's measured module threshold is a separate activation; no role, local storage, email, or mocked quiz/project progress grants Career Prep access. The legacy /career/activate endpoint confirms an existing entitlement and never inserts a grant. Existing grants are unchanged. A different commercial self-enrolment policy needs a separately approved server-side rule, including actual offer, quiz, evidence and validity checks.

The signed-in overview displays real API counts independently. No sample job applications, fixed match percentages, assumed completion, or promise of extra practice. Employer listings remain searchable, including when no jobs are published, and saved jobs have their own empty state. Existing application sharing actions remain in the job detail panel. Interview questions use the existing role-tag API and support additional pages. No Finance or Marketing questions are invented.

## Release checklist

- Exact-head CI: release gate and homepage presentation; added Career Rise and Career Prep lock tests.
- Two users in one browser: account A explicitly entitled, B locked; no earlier account data displayed, including on refresh and logout.
- Locked: no course, partially complete modules, eligible Career Rise, activated Career Rise, API failure and retry.
- Entitled: direct nested routes, empty real profile/evidence/jobs/applications/interviews/support, role-tag question search, load more, real saved listing and application persistence. No sample opportunities.
- Desktop/mobile: overview, all subnav destinations, opportunities zero results and saved view, accessible buttons and keyboard focus. No changes to approved Home/Courses/authoring.
- Production verification requires an authorised session and successful deployment. No production rows are changed by this PR.

## Consolidated remaining workspace follow-through

- SkyLab: local checks require an explicit run and invalidate stale results on edit/reset. SQL examples link to the real read-only runner. Illustrative case tables are labelled and do not claim a timed execution, grade or saved progress. Project, practice and assignment drafts are scoped to authenticated account identity; unowned legacy drafts are deliberately not restored.
- SkyAI: lesson status is checked before asking, unavailable and blocked states are visible, server refusals and grounded replies are preserved, failures retain the question, and faculty requests require CSRF and actual API confirmation. Prepared examples remain separate from live lesson assistance.
- Faculty: no pre-filled grade or feedback; selected-submission response sequencing, validation and errors. College, organisation and recruiter states are account-keyed, with explicit setup inputs, API errors and honest verification/empty states. Role pages except admin use editorial palette tokens. No permissions were expanded.
- Public routes: university page uses the shared palette; existing hero and catalogue stay unchanged. Eight additional public routes and local lab checker regressions are wired into the fixture browser workflow at desktop and mobile sizes.

## Limits and acceptance

This is a source-level implementation and CI test expansion, not a claim that a private production account was exercised. The local environment cannot clone the private repository or run the actual browser. CI must validate the exact consolidated head. The browser workflow uses synthetic public fixture data, not private learners. The existing release gate runs PostgreSQL integration tests. Authenticated production smoke tests remain necessary before final acceptance. No production content, job records, enrolments, provider settings, or private user data have been written.

No new subject-specific lab engine, real Finance/Marketing question bank, organisation batch administration, or AI provider credentials were invented. Those require actual authored content or infrastructure and are shown only when supported.

### CI follow-up
Exact-head 7a4be94: TypeScript and Career Prep access integration passed. Browser artifact metrics showed only the standalone Labs page heading checks failed (desktop and mobile); the release hardening test still expected an unconditional mock-defence label. Added a semantic standalone h1 (embedded stays h2), an explicitly gated interview-preparation link and matching regression assertion. Organisation API now states that cohort analytics are unavailable when its own flag is false. Re-run both exact-head gates.

Visual review of the previous run's desktop and mobile screenshots exposed a missing University editorial CSS layer (unstyled heading, buttons, photo and jump links). Restored scoped responsive university layout and introduced browser geometry checks. Aligned public Career Portfolio and its shared journey copy with the entitlement contract; no unconditional placement, internship or automatic portfolio unlock is promised. Retained the existing public homepage composition.
