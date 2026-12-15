# Skylent Scripts Reference (`scripts/`)

This directory contains database preflight utilities, account provisioning tools, the Android APK builder, and automated integration test suites.

---

## 1. Build, Database & Provisioning Scripts

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `build-playstore-apk.ps1` | `powershell -ExecutionPolicy Bypass -File .\scripts\build-playstore-apk.ps1` | Builds `dist/`, syncs Capacitor Android (`v10.4.0`), and compiles signed `.apk` + `.aab` bundles. |
| `bootstrap-superadmin.ts` | `npm run bootstrap:superadmin` | Creates or updates the primary Superadmin account in PostgreSQL. |
| `provision-demo-accounts.ts` | `npm run provision:demo` | Provisions verified test accounts across all 6 roles (`student`, `faculty`, `admin`, `college`, `recruiter`, `organisation`). |
| `check-migration-history.ts` | `npm run db:preflight` | Verifies Prisma migration state against the connected PostgreSQL database. |
| `preflight-program-course-backfill.ts` | `npm run db:preflight:backfill` | Ensures canonical programme-to-course links are synced in the database. |
| `sync-payu-to-db.ts` | `npx tsx scripts/sync-payu-to-db.ts` | Syncs PayU merchant configuration from environment variables into runtime settings. |
| `sync-smtp-to-db.ts` | `npx tsx scripts/sync-smtp-to-db.ts` | Syncs SMTP email credentials into runtime settings. |

---

## 2. Primary Integration & Release Test Suites

Run `node scripts/smoke-student.mjs` with `STUDENT_SMOKE_ORIGIN`, `STUDENT_SMOKE_EMAIL` and `STUDENT_SMOKE_PASSWORD` supplied through the environment. Use a dedicated QA student with an active course enrolment because login replaces prior sessions. Use the same Playwright installation as the homepage browser suite via `HOMEPAGE_PLAYWRIGHT_MODULE`. The smoke checks the dashboard, programme panel, My Courses, SkyLab and SQL results at 390 and 1440 pixels. It signs out via the visible menu, then revisits the protected route and requires a signed-out session and login redirect. It performs no enrolment or payment.

After deploying, run `node --import tsx scripts/smoke-public.ts --expect-sha <deployed-commit>`. This reads both portal URLs, checks the manifest type and theme and validates web readiness. For an archive deployment without a Git checkout, omit the SHA and verify the printed build fingerprint.

All integration tests automatically boot an embedded test API server if port `3000` is not already running:

| Script | Command | Coverage |
| :--- | :--- | :--- |
| `test-release-readiness-hardening.ts` | `npm run test:release-readiness-hardening` | 22-phase release gate covering RBAC, LMS, Elixir, Career Prep, security headers, and UI contracts. |
| `test-lms.ts` | `npm run test:lms` | Course enrollment, lesson progression, quizzes, assignments, and certificate issuance. |
| `test-role-provisioning.ts` | `npm run test:roles` | 6-role authentication, role isolation, and dashboard access guards. |
| `test-college-isolation.ts` | `npm run test:college-isolation` | Multi-tenant college cohort isolation and analytics privacy. |
| `test-employer-jobs.ts` | `npm run test:employer` | Recruiter onboarding, job creation, and candidate application workflows. |
| `test-skylent-ai.ts` | `npm run test:ai` | Grounded in-lesson tutor responses, guardrails, and refusal checks. |
| `test-elixir.ts` | `npm run test:elixir` | Elixir coin ledger idempotency, reward caps, and scholarship redemptions. |

## Portal and learner browser audit

Run `node scripts/test-brand-routes.mjs` with the same Playwright installation and
`STUDENT_SMOKE_ORIGIN`, `STUDENT_SMOKE_EMAIL` and `STUDENT_SMOKE_PASSWORD` as
`smoke-student.mjs`. Use an isolated, enrolled test student. Signing in replaces
that account’s sessions. The audit checks both viewport sizes, walks links, saves
screenshots and writes results to `BRAND_ARTIFACT_DIR` (default
`artifacts/brand-routes`). Keep authenticated captures private.
After deployment, `BRAND_PUBLIC_ONLY=1` repeats the anonymous checks without
signing in. Use the full student run before release.
