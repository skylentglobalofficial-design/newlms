# Skylent Engineering Handoff Guide

This guide provides engineers with a concise map of the Skylent monorepo, core product subsystems, and verification workflows.

---

## 1. Codebase Map

| Path | Responsibility |
| :--- | :--- |
| `src/App.tsx` | Main React Router v7 configuration, lazy route splitting, and role redirects. |
| `src/pages/` | Page-level views: Public catalogue (`HomePage.tsx`, `ProgramsPage.tsx`), LMS (`LearnPage.tsx`), Labs (`LabsPage.tsx`, `NorthwindLabPage.tsx`), and the 6 Role Dashboards (`DashboardStudentPage.tsx`, `DashboardFacultyPage.tsx`, `DashboardAdminPage.tsx`, `DashboardCollegePage.tsx`, `DashboardRecruiterPage.tsx`, `DashboardOrgPage.tsx`). |
| `src/components/lms/` | Course player (`LessonContent.tsx`), role-aware anti-piracy watermark, video player, quizzes (`AssessmentSurface.tsx`), assignments (`AssignmentResponse.tsx`), and the lesson tutor (`SkylentAI.tsx`). |
| `src/components/learner/` | Student navigation (`learner-nav.tsx`), header notification bell & student-only Elixir pill (`HeaderWalletAndNotifications.tsx`), and `ElixirWallet.tsx`. |
| `src/components/skylent/` | `NativeAppShellController.tsx` (OTA auto-update polling, Android back-button guard, and `SkylentNativeBridge.setScreenshotProtection`), public navbar (`shared.tsx`), and primitives. |
| `src/content/` | Authored markdown lessons (`l1.md`–`l15.md`), quizzes, and assignment briefs across all 6 career tracks. |
| `server/src/index.ts` | Express 5 API server entry point, security middleware, and SPA static file serving. |
| `server/src/routes/` | Modular API routers (`/api/v1/auth`, `/api/v1/lms`, `/api/v1/catalog`, `/api/v1/elixir`, `/api/v1/faculty`, `/api/v1/admin`, `/api/v1/college`, `/api/v1/career`, `/api/v1/payments`, `/api/v1/health`). |
| `prisma/schema.prisma` | Single source of truth for all PostgreSQL tables and enums. |

---

## 2. Key Architectural Invariants

1. **Elixir Visibility Rule:**
   - The personal Elixir Coin chip in the header (`HeaderWalletAndNotifications.tsx`) and `<ElixirWalletPanel />` on the Student Dashboard render **strictly for `user.role === "student"`**.
   - Admin (`admin` / `superadmin`) manages platform-wide Elixir rules and manual grants exclusively inside `/dashboard/admin` → `Payments & Pricing`.
2. **Role-Based Screenshot & DRM Policy:**
   - Students and logged-out users have Android hardware `FLAG_SECURE` enabled (`setScreenshotProtection(true)`), dynamic video watermarks, and copy/print locks.
   - Admin and Superadmin accounts automatically call `SkylentNativeBridge.setScreenshotProtection(false)` and set `html[data-admin-screenshot-allowed="true"]` so they can capture screenshots and print freely.
3. **Dynamic Build Stamp for OTA Auto-Update:**
   - `server/src/routes/health.ts` computes `DEPLOYED_BUILD_ID` dynamically from the SHA-1 hash of `dist/index.html` + Git commit SHA on every build.
   - `NativeAppShellController.tsx` polls `/api/v1/health/app-config` and prompts users to reload whenever a new deployment goes live.

---

## 3. Pre-Release Verification Suite

```bash
npm run build
npx tsx scripts/test-release-readiness-hardening.ts
npx tsx scripts/test-college-isolation.ts
npx tsx scripts/test-employer-jobs.ts
npx tsx scripts/test-role-provisioning.ts
npx tsx scripts/test-lms.ts
```


---

## 4. Website release acceptance (December 2026)

The website-first release sequence is PR #267 (technical and product-truth foundation), #268 (product-first homepage), #269 (offer/checkout recovery), #270 (learner-first dashboard and account-scoped local notes), followed by the consolidated website completion candidate. Android packaging and Play Store approval are explicitly separate.

### Product and visual contract

- Preserve the white/teal homepage, the existing approved tagline and a programme-first path. The stock hero image is illustrative, not a real Skylent student. Do not add fake outcomes or invent a founder biography.
- Published courses, offers and degree pathways come from the API and authorised publishing controls. No static price or availability markup should override a withdrawn offering.
- SkyLab public case checkers are illustrative, not executed code, saved grades or proof of skill. The SQL runner and signed-in course studios have their own access and capability checks.
- SkyAI uses lesson context and server policy. Faculty review requests are separate; the internal response target is not a customer guarantee. The current queue uses process memory plus a best-effort local disk snapshot, not a confirmed multi-instance durable service. Verify persistence and real staffing before advertising any SLA.
- Career Portfolio requires a separate entitlement. Kept evidence is not automatically shared, and target-role readiness is not implemented. Use actual employer listings and explicit sharing.
- A faculty role is distinct from a course assignment. Administrators assign specific teaching scope through Course & Lecture Studio. No silent bulk grants from the role editor.
- Real mentor cards, consented student stories, approved company names and images, actual faculty bios and founder information must come from approved content. Existing empty states and review examples are intentional; do not substitute invented people.

### Release checklist (all items require evidence; a green CI is not a production sign-off)

| Area | Acceptance evidence |
| --- | --- |
| Exact-head CI | Release gate and homepage presentation pass on the final combined commit; review errors and artifacts. |
| Hostinger | Deployment succeeded for the approved SHA, previous working deployment retained, health/database/migration checks pass. |
| Public experience | Review desktop and mobile hero, programmes, course detail, lab and career pages, loading/error/empty states and accessibility. |
| Learner | Test an authorised learner account through sign-in, enrolment, resume, notes isolation, quiz/assignment, SQL and written project, and certificate eligibility. |
| Payment | Verify current server offer and payment callback/idempotency with test credentials; no real charges during QA. |
| SkyAI | Verify configured service, unavailable state, assessment guardrails, faculty queue receipt and recovery. |
| Career | Verify entitled and locked accounts, actual evidence, explicit sharing, no-opportunity state, real employer permissions. |
| Teaching and administration | Verify assigned-course scope, faculty authoring/grading/doubts, admin publishing and explicit role/course grants. |
| Institutional and recruiter | Verify college/organisation isolation, reports, employer job ownership and learner-approved application sharing. |
| Content and operations | Approved mentor and founder content, consented stories, verified partnership claims, pricing, policies, support staffing, backup/rollback and performance review. |
| Public opening | Explicitly approve disabling the maintenance gate only after all applicable launch checks pass. |

Read-only production probe (from a machine that can reach the deployed service):

```bash
npm run smoke:public -- --base https://skylent.live --expect-sha <approved-commit-sha>
```

If the probe reports BLOCKED, record the actual reason; never mark the release as production-ready. Use test accounts and the QA database for integration checks, not a production seed or reset. Public maintenance, payment configuration, secrets, production database and deployment are not changed by the website candidate.
