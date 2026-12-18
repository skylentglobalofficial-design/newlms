import { isNativeAppShell } from "./api-base"
import type { CatalogCourseDetail, CatalogCourseSummary, CatalogProgramSummary } from "./catalog-api"
import { catalogueProgrammeIsOpen } from "./programme-catalogue"

const programmeSubjects: Record<string, string> = {
  "data-analytics-pro": "Data & SQL",
  "product-management": "Product Strategy",
  "data-science-ai": "SQL + Python Dual Track",
  "full-stack": "Web Engineering",
  "generative-ai-program": "Applied AI Systems",
  "sql-certificate": "SQL Foundation",
}

// These two offers already advertise an eight-week study plan on their enrolment pages.
const flagshipStudyDurations: Record<string, string> = {
  "data-analytics-pro": "8 weeks",
  "product-management": "8 weeks",
}

export function programmeStudyDuration(programme: Pick<CatalogProgramSummary, "slug" | "duration">) {
  return flagshipStudyDurations[programme.slug] ?? programme.duration.trim()
}

export function catalogueCourseType(programme: Pick<CatalogProgramSummary, "slug" | "programType">) {
  const type = programme.programType.toUpperCase()
  if (["data-analytics-pro", "data-analytics", "product-management", "python-programming", "sql-for-business-analytics"].includes(programme.slug) || type === "CERTIFICATE") return "certification"
  if (type === "PROFESSIONAL" || !type) return "professional"
  return null
}

export function catalogueSubjectLabel(category: string) {
  const label = category.trim()
  return label.toLowerCase() === "dm" ? "Digital Marketing" : label || "General"
}

export function programmeSubject(programme: CatalogProgramSummary, courses: readonly CatalogCourseSummary[]) {
  return catalogueSubjectLabel(programmeSubjects[programme.slug]
    ?? courses.find(course => programme.linkedCourseSlugs.includes(course.slug))?.category
    ?? "")
}

export function standalonePublishedCourses(
  programmes: readonly CatalogProgramSummary[],
  courses: readonly CatalogCourseSummary[],
) {
  const represented = new Set(programmes.filter(catalogueProgrammeIsOpen).flatMap(programme => programme.linkedCourseSlugs))
  return courses.filter(course => course.authoredInApp === true && !represented.has(course.slug))
}

export function firstPublicActivity(course: CatalogCourseDetail) {
  return course.curriculum.flatMap(module => module.nodes).find(node => node.nodeType !== "TOPIC")
}

export type CatalogueSelection = {
  kind: "course" | "program"
  slug: string
}

// These LMS programmes have different public catalogue slugs. Never translate
// a course, preview selection or checkout identifier into a live batch offer.
export const programmePublicSlugs = new Map([
  ["data-analytics-pro", "analytics-generative-ai"],
  ["data-science-ai", "analytics-generative-ai"],
  ["full-stack", "full-stack-engineering"],
  ["generative-ai-program", "analytics-generative-ai"],
  ["product-management", "product-management-foundations"],
  ["sql-certificate", "analytics-sql"],
])

export function catalogueDetailPath({ kind, slug }: CatalogueSelection) {
  if (kind === "course") return "/course/" + encodeURIComponent(slug)
  const target = isNativeAppShell() ? slug : programmePublicSlugs.get(slug) ?? slug
  return "/programmes/" + encodeURIComponent(target)
}

export function readCatalogueSelection(value: string | null): CatalogueSelection | null {
  const match = /^(course|program)\/([a-z0-9][a-z0-9_-]*)$/.exec(value ?? "")
  if (!match) return null
  return { kind: match[1] === "course" ? "course" : "program", slug: match[2] }
}
