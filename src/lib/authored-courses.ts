/**
 * Authored-course registry.
 *
 * Architecture audit (Phase 9)
 *
 * Already reusable: Course / Module / CurriculumNode, enrolment, sequential
 * lesson lock, quiz and assignment progress, dashboard resume via primary
 * enrolment, LearnerProject unique on (userId, projectType), Skylent Career Support
 * evidence FK, intent matching on catalogue rows.
 *
 * Data Analytics-specific (keep): SkyLab SQL Practice, SQL engine, chart adapter,
 * northwind CSVs, DA lesson text, Retail Sales Review lab-backed
 * tasks, DA AI Retail Sales facts.
 *
 * Extracted here: which courses have authored teaching content. Product copy,
 * lab/project entry points, and lesson bodies live in per-course packs.
 *
 * Remain DA-specific: Lab runtime and Retail Sales evidence rules.
 *
 * Minimum proof of reuse: Product Management runs through the same LMS
 * without a second LMS implementation and without a Lab.
 */

export const FLAGSHIP_COURSE_SLUG = "data-analytics"
export const PRODUCT_MANAGEMENT_SLUG = "product-management"

export const AUTHORED_COURSE_SLUGS = [
  FLAGSHIP_COURSE_SLUG,
  PRODUCT_MANAGEMENT_SLUG,
  "python-programming",
  "data-science-ai",
  "generative-ai",
  "full-stack-web",
] as const

/**
 * Programmes a new learner can enter through POST /lms/enrollments.
 * Keep this list identical to server/src/lib/authored-courses.ts.
 * Data Science stays off it while it is in development.
 */
export const AUTHORED_PROGRAM_SLUGS = ["data-analytics-pro", "product-management"] as const

export type AuthoredCourseSlug = (typeof AUTHORED_COURSE_SLUGS)[number]

/** Data Analytics remains the homepage flagship. Prefer isAuthoredCourse for “is this teachable?”. */
export const AUTHORED_COURSE_SLUG = FLAGSHIP_COURSE_SLUG

export function isAuthoredCourse(slug: string): boolean {
  return (AUTHORED_COURSE_SLUGS as readonly string[]).includes(slug)
}

export function isAuthoredProgramme(slug: string): boolean {
  return (AUTHORED_PROGRAM_SLUGS as readonly string[]).includes(slug)
}

export function isAuthoredCourseSlug(slug: string): slug is AuthoredCourseSlug {
  return isAuthoredCourse(slug)
}
