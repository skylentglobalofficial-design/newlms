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

export function programmeSubject(programme: CatalogProgramSummary, courses: readonly CatalogCourseSummary[]) {
  return programmeSubjects[programme.slug]
    ?? courses.find(course => programme.linkedCourseSlugs.includes(course.slug))?.category
    ?? "General"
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

export function catalogueDetailPath({ kind, slug }: CatalogueSelection) {
  return `/${kind === "course" ? "course" : "courses"}/${encodeURIComponent(slug)}`
}

export function readCatalogueSelection(value: string | null): CatalogueSelection | null {
  const match = /^(course|program)\/([a-z0-9][a-z0-9_-]*)$/.exec(value ?? "")
  if (!match) return null
  return { kind: match[1] === "course" ? "course" : "program", slug: match[2] }
}
