import type { ApiEnrollmentSummary } from "./lms-api"

export type MyCourseRow = {
  key: string
  enrolmentId: string
  title: string
  slug: string | null
  programmeName: string | null
  status: string
  progressPct: number | null
  completedCount: number | null
  totalLessons: number | null
  createdAt: string
}

/** One row per course the learner can open. A programme enrolment expands to each linked course. */
export function myCourseRows(enrollments: readonly ApiEnrollmentSummary[]): MyCourseRow[] {
  const rows: MyCourseRow[] = []
  const seen = new Set<string>()
  for (const item of enrollments) {
    const courses = item.courses ?? []
    if (courses.length === 0) {
      const slug = item.courseSlug
      const key = slug ? `course:${slug}` : `enrolment:${item.id}`
      if (seen.has(key)) continue
      seen.add(key)
      rows.push({
        key,
        enrolmentId: item.id,
        title: item.courseTitle ?? item.programName ?? "Enrolment",
        slug,
        programmeName: item.programName,
        status: item.status,
        progressPct: null,
        completedCount: null,
        totalLessons: null,
        createdAt: item.createdAt,
      })
      continue
    }
    for (const course of courses) {
      const key = `course:${course.slug}`
      if (seen.has(key)) continue
      seen.add(key)
      rows.push({
        key,
        enrolmentId: item.id,
        title: course.title,
        slug: course.slug,
        programmeName: item.programName,
        status: item.status,
        progressPct: course.progress.progressPct,
        completedCount: course.progress.completedCount,
        totalLessons: course.progress.totalLessons,
        createdAt: item.createdAt,
      })
    }
  }
  return rows
}


type ResumeCourse = Pick<MyCourseRow, "slug" | "status" | "progressPct" | "completedCount" | "totalLessons">

export function learnerCourseComplete(row: ResumeCourse): boolean {
  return row.status === "completed" || (row.totalLessons !== null && row.totalLessons > 0 &&
    row.completedCount !== null && row.completedCount >= row.totalLessons)
}

/** A device preference can choose among accessible courses, never grant access.
 * Prefer unfinished learning over review; use the server workspace before other courses.
 * Unknown or rounded progress is not evidence of completion.
 */
export function chooseLearnerResume<T extends ResumeCourse>(rows: readonly T[], currentSlug?: string | null, lastSlug?: string | null): T | undefined {
  const accessible = rows.filter(row => Boolean(row.slug) && (row.status === "active" || row.status === "completed"))
  const unfinished = accessible.filter(row => !learnerCourseComplete(row))
  const candidates = unfinished.length ? unfinished : accessible
  return candidates.find(row => row.slug === lastSlug)
    ?? candidates.find(row => row.slug === currentSlug)
    ?? [...candidates].sort((a, b) => (b.completedCount ?? -1) - (a.completedCount ?? -1))[0]
}
