-- REVIEW ONLY. Nothing in this file has been run against any database.
-- Every statement that changes data is commented out and sits in a transaction that ends in ROLLBACK.
--
-- Why there is no UPDATE for product-management (₹6,999):
--   /api/public/programmes is `programmes` rows (the CMS) plus rows built on the fly from published
--   Course Builder courses (server/src/lib/builder-catalogue.ts). product-management and data-analytics
--   are the second kind. They have no row in `programmes`, so an UPDATE would change nothing, and an INSERT
--   with the same slug would replace the generated row and drop its `course` object (self-paced mode,
--   audience, lab flags) and freeze a copy of the curriculum. Their hero image, FAQs, tools, roles,
--   featured flag and display order are therefore filled in code (src/lib/programme-fallbacks.ts),
--   not in the database.

-- ───────────────────────────── A. Evidence (read-only) ─────────────────────────────

-- A1. CMS rows for both pairs. Expect NO row for product-management or data-analytics.
SELECT slug, title, status, fee_inr, checkout_kind, checkout_slug, tuition_slot,
       is_featured, display_order, hero_image_url, revision
FROM programmes
WHERE slug IN ('product-management', 'product-management-foundations', 'data-analytics', 'analytics-sql')
ORDER BY slug;

-- A2. The Course Builder rows behind product-management and data-analytics.
SELECT slug, title, price, mode, duration, "publicationStatus", "authoredInApp",
       "coverStorageKey" IS NOT NULL AS has_cover, "updatedAt"
FROM "Course"
WHERE slug IN ('product-management', 'data-analytics')
ORDER BY slug;

-- A3. Learners attached to those courses. Do not unpublish a course that has active or completed learners.
SELECT c.slug, e.status, count(*) AS enrolments
FROM "Course" c
LEFT JOIN "UserEnrollment" e ON e."courseId" = c.id
WHERE c.slug IN ('product-management', 'data-analytics')
GROUP BY c.slug, e.status
ORDER BY c.slug, e.status;

-- ─────────────── B. Optional: unpublish the two non-checkout duplicates (after you confirm) ───────────────
-- Effects to check before committing:
--   * product-management-foundations leaves /programmes, the homepage curriculum studio and the cross-sell.
--   * data-analytics leaves the catalogue; /programmes/data-analytics then redirects to /programmes/analytics-sql.
--   * Neither statement touches product-management (₹6,999), the ₹499 workshop or the ₹4,999 builder sprint.
--   * The legacy alias product-management -> product-management-foundations only applies if product-management
--     itself is unpublished, so B1 does not affect the paid course.

-- B1. product-management-foundations (CMS row)
-- BEGIN;
-- SELECT slug, status, revision FROM programmes WHERE slug = 'product-management-foundations';   -- before
-- UPDATE programmes
--    SET status = 'draft', revision = revision + 1, updated_at = now()
--  WHERE slug = 'product-management-foundations' AND tuition_slot IS NULL AND checkout_kind IS NULL;
-- SELECT slug, status, revision FROM programmes WHERE slug = 'product-management-foundations';   -- after (expect draft)
-- ROLLBACK;   -- replace with COMMIT only after review

-- B2. data-analytics (Course Builder row). Skipped automatically when any learner is active or has completed it.
-- BEGIN;
-- SELECT slug, "publicationStatus" FROM "Course" WHERE slug = 'data-analytics';                  -- before
-- UPDATE "Course" AS c
--    SET "publicationStatus" = 'DRAFT', "updatedAt" = now()
--  WHERE c.slug = 'data-analytics' AND c."authoredInApp" = true
--    AND NOT EXISTS (SELECT 1 FROM "UserEnrollment" e WHERE e."courseId" = c.id AND e.status <> 'withdrawn');
-- SELECT slug, "publicationStatus" FROM "Course" WHERE slug = 'data-analytics';                  -- after (expect DRAFT)
-- ROLLBACK;   -- replace with COMMIT only after review

-- C. Final check after any approved change (read-only)
-- SELECT slug, status, fee_inr FROM programmes
--  WHERE slug IN ('product-management-foundations', 'analytics-sql') ORDER BY slug;
-- SELECT slug, "publicationStatus", price FROM "Course"
--  WHERE slug IN ('product-management', 'data-analytics') ORDER BY slug;
