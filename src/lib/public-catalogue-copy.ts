/**
 * Public copy the catalogue pages are allowed to show.
 *
 * Published catalogue records are authoritative. Static records are reserved
 * for the explicitly offline fallback; they never override an editor’s fields.
 * Prices, enrolment status and course links are not changed here.
 */
import type { Course } from "../data"
import { numberWord } from "../components/programme/programme-truth"
import type { CatalogCurriculumModule, CatalogProgramSummary } from "./catalog-api"

/** Spelled count plus a singular noun when the count is one: "One module", "Five modules". */
export function modulePhrase(count: number): string {
  return `${numberWord(count, true)} ${count === 1 ? "module" : "modules"}`
}

/** Lowercase, for a heading that already started with a capitalised module phrase. */
export function lessonPhrase(count: number): string {
  return `${numberWord(count)} ${count === 1 ? "lesson" : "lessons"}`
}

/** Curriculum heading. One of either noun stays singular. */
export function curriculumHeading(moduleCount: number, lessonCount: number): string {
  return `${modulePhrase(moduleCount)}, ${lessonPhrase(lessonCount)}.`
}

export function dataAnalyticsModuleSummary(moduleCount: number): string {
  const verb = moduleCount === 1 ? "takes" : "take"
  return `${modulePhrase(moduleCount)} ${verb} you from a first question to a commercial review. Spreadsheets, SQL and dashboards, all on one dataset you get to know properly.`
}

export function productManagementModuleSummary(moduleCount: number): string {
  return `${modulePhrase(moduleCount)} on a real-world retail operations case study. You read the notes, frame a problem that can be tested, choose one bet under a stated constraint and specify it.`
}

export function pythonProgrammingModuleSummary(moduleCount: number): string {
  return `${modulePhrase(moduleCount)} on core Python engineering, stream processing, object-oriented architecture, and production automation testing.`
}

export type PublicCourseFields = {
  slug: string
  desc: string
  longDesc: string
  outcomes: string[]
  forWhom: string[]
  mode: string
}

export type PublicProgrammeFields = {
  desc: string
  format: string
  /** Modules the public page may call taught. Zero when nothing is linked. */
  taughtModuleCount: number
}

/** The published API record is authoritative, including intentionally empty fields. */
export function effectiveAuthoredCourseCopy<T extends PublicCourseFields>(course: T): T {
  return course
}

/**
 * The API supplies the actual linked-course module total.
 * A programme with no linked course contributes none; its outline is not a taught count.
 */
export function effectiveProgrammePublicFacts(
  program: Pick<CatalogProgramSummary, "slug" | "desc" | "format" | "moduleCount" | "linkedCourseSlugs">,
): PublicProgrammeFields {
  const links = program.linkedCourseSlugs
  return { desc: program.desc, format: program.format, taughtModuleCount: links.length ? program.moduleCount : 0 }
}

/** Explicit offline/legacy fallback only; published pages use their API curriculum. */
export function authoredCourseCurriculum(course: Course): CatalogCurriculumModule[] {
  return course.modules.map((module, order) => ({
    sourceId: module.id,
    order,
    title: module.title,
    nodes: module.lessons.map((lesson, lessonOrder) => ({
      sourceId: lesson.id,
      order: lessonOrder,
      title: lesson.title,
      nodeType: lesson.type.toUpperCase(),
      duration: lesson.duration ?? null,
    })),
  }))
}
