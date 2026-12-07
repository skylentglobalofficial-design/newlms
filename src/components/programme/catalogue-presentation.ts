import type { CatalogCourseSummary, CatalogProgramSummary } from "../../lib/catalog-api"
import { catalogueDetailPath, type CatalogueSelection } from "../../lib/learner-discovery"
import { isPublicProgrammeIndexRow } from "../../lib/programme-catalogue"
import { programmeTruth } from "./programme-truth"

export type CatalogueCardRow = {
  key: string
  slug: string
  selection: CatalogueSelection
  href: string
  title: string
  subject: string
  level: string
  line: string
  type: "Skill Course" | "Pro Programme"
  duration: string
  format: string
  open: boolean
  coverUrl?: string
  moduleCount: number
}

/** Presentation comes from published records; static slug maps never replace an editor's copy. */
export function catalogueCardRows(programmes: readonly CatalogProgramSummary[], courses: readonly CatalogCourseSummary[]): CatalogueCardRow[] {
  const publicProgrammes = programmes.filter(isPublicProgrammeIndexRow)
  const represented = new Set(publicProgrammes.filter(program => {
    const truth = programmeTruth(program)
    return truth.authored && truth.enrollable
  }).flatMap(program => program.linkedCourseSlugs))
  const programmeRows = publicProgrammes.map((program): CatalogueCardRow => {
    const selection: CatalogueSelection = { kind: "program", slug: program.slug }
    const linkedCourse = courses.find(course => program.linkedCourseSlugs.includes(course.slug))
    const truth = programmeTruth(program)
    return {
      key: `program:${program.slug}`, slug: program.slug, selection, href: catalogueDetailPath(selection),
      title: program.name, line: program.desc, subject: program.category || linkedCourse?.category || "",
      level: program.level, type: program.programType.toUpperCase() === "CERTIFICATE" ? "Skill Course" : "Pro Programme",
      duration: program.duration, format: program.format, open: truth.authored && truth.enrollable,
      coverUrl: program.coverUrl || linkedCourse?.coverUrl, moduleCount: program.moduleCount,
    }
  })
  const courseRows = courses.filter(course => !represented.has(course.slug)).map((course): CatalogueCardRow => {
    const selection: CatalogueSelection = { kind: "course", slug: course.slug }
    return {
      key: `course:${course.slug}`, slug: course.slug, selection, href: catalogueDetailPath(selection),
      title: course.title, line: course.description || course.outcome || "", subject: course.category,
      level: course.level, type: "Skill Course", duration: course.duration, format: course.mode,
      open: course.enrollable === true, coverUrl: course.coverUrl, moduleCount: course.moduleCount,
    }
  })
  return [...new Map([...programmeRows, ...courseRows].map(row => [row.key, row])).values()]
    .sort((a, b) => Number(b.open) - Number(a.open) || a.title.localeCompare(b.title))
}
