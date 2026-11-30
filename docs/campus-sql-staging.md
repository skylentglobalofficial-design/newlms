# SQL campus pilot

The public practice route already executes SQL locally. College membership currently identifies people, while personal course enrolments lack college ownership. The existing LMS assignment and faculty grading routes are course-scoped. Importing their historical records would misattribute work to colleges.

Add a college-owned SQL cohort with a faculty membership, one assigned record per learner and numbered submission attempts. College operators add an existing student or faculty account by email. These memberships grant participation only. The existing admin workflow grants college operator access. A college operator assigns the SQL case to existing members. Student and faculty operations check the current membership and role. The college dashboard and export derive results solely from campus assignments. Personal enrolments remain available through the learner LMS.

Apply the additive migration on staging, then exercise two colleges, a shared learner, a reattempt, independent feedback, and CSV after logging in again. Existing colleges start with an empty campus report. Roll back the release before removing the new tables. Preserve any pilot records and do not restore the former personal-enrolment report on a public system. Production migration and deployment require a separate release decision.

## Hosted staging

Use a separate Hostinger Node.js application and a staging PostgreSQL database. Build with npm ci and npm run build. Apply migrations with npx prisma migrate deploy against the staging database and use server.js as the Node entry point. Bind DATABASE_URL and DIRECT_URL to the staging database. Generate a new SESSION_SECRET of at least 32 characters. Set FRONTEND_URL to the staging HTTPS origin, COOKIE_SECURE=true, NODE_ENV=production and VITE_API_BASE=/api/v1 at build time. Keep payment and external email credentials out of staging until test integrations are configured. Retain the application and PostgreSQL volume together between releases.

The read-only readiness check is GET /api/v1/health/ready. The integration regression is scripts/test-college-isolation.ts. Run it against an isolated test database as it creates test accounts. The browser verification used 390 px and 1366 px viewports, an institutional enquiry matched by its reference in the admin inbox, and separate college, student and faculty sessions.
