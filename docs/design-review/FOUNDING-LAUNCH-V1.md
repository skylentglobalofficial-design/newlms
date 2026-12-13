# Founding launch V1 — college demo and release handoff

Approved six-section canonical homepage: identity, offers, method, experience, partners, trust. Existing programmes, LMS, degrees, dashboards, lab, account and legacy workshop routes remain. Prior homepage is preserved for dev-only regression tests and the existing preview route.

## Demo: 14 December 2026, 10:00 IST

Open the deployed site in a clean/incognito browser. Show /, /diagnostic (twelve practice questions, contact capture and explanations), /sprint?track=applied, /sprint?track=deployment, /colleges (PDF proposal and WhatsApp), /business (scoped challenges), and /labs/sql-practice?task=returns&from=college. The diagnostic is not a validated employment score. SkyAI homepage hint is a prepared demonstration; the lab is the existing interactive workspace. Colleges/business enquiries use the existing server endpoint and only confirm on a returned reference. Do not submit dummy enquiries to production during a live demo. PDF: /skylent-college-pilot.pdf.

## Payment activation checklist

Both new offers are enquiry-first by default. No event publication, mentor appointment, payment transaction or production configuration is assumed. Founder approved the founding sprint refund policy. Use the existing event admin flow to create a real batch with exact reserved slug, confirmed mentor/host, future start/end, meaningful scope, live online mode, positive capacity (maximum 20 for deployment), and agreed terms. For deployment, confirm client permissions and signed scope. Confirm applicable written refund terms and production PayU keys/callback, then publish and enable the relevant server setting:

- founding-applied-work-sprint — INR 499, 2 days — SKYLENT_APPLIED_SPRINT_CHECKOUT=1
- founding-live-business-deployment — INR 4999, 6 weeks — SKYLENT_DEPLOYMENT_CHECKOUT=1

The server requires both publication and the individual flag, validates fee/availability, and uses existing PayU verification and order handling. Founding registrations cannot bypass payment via the legacy event register endpoint. Legacy INR 99 event fee and coin handling remain. Support handles paid founding cancellation/refund under agreed terms. A failed quote or API leaves the free request-a-place path. The published founding policy is a full refund on request within 24 hours of Session 1.

## Release gate

Merge only after release-readiness and browser verification pass. Deploy the merged commit using the existing hosting workflow. Verify the production routes and enquiry storage; use a permitted test payment in the appropriate merchant environment before enabling paid checkout. The existing public maintenance switch is not bypassed or changed. Guest checkout requires configured account email delivery; a signed successful callback creates or links the account and requires the existing email-based password setup or sign-in. No automatic login from a payment redirect. QA guest-payment tests run against the disposable local database and signed test fixtures only. If the operator authorizes public launch, the existing runtime setting SKYLENT_PUBLIC_MAINTENANCE=0 opens marketing pages. No production access or environment changes are included in this code release.

## 14 December audit correction

Compact responsive hero and dossier, paid offers visible on first viewport, real read-only SQL preview reusing the existing worker and public dataset, server-graded versioned diagnostic completion saved as an idempotent restricted enquiry with policy version 2026-12-14, verified catalogue filtering/counts and shared checkout recovery chrome. Start and completion are distinct enquiry records; deduplicate learners when reporting. The diagnostic is a low-stakes practice check, not a validated Skylent Score. Dossier and institutional report previews remain illustrative until genuine reviewed evidence exists. Removed embedded PayU credential fallbacks and automatic live gateway probing. **Rotate any previously committed merchant credentials with PayU and replace both server environment or admin-saved credentials before taking payments.** Existing historical commits may still contain the old material; a code patch does not revoke credentials. Confirm actual batch publication, dates, mentor, deployment client scope, email delivery, approved refund terms and merchant test before opening payment. Live production verification remains required. No production flags or credentials were changed by this patch.
