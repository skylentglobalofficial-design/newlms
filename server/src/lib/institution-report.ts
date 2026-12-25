import type { Response } from "express"
import { cohortReadiness } from "./cohort-readiness.js"
import { dashboardProgress } from "./dashboard-progress.js"
import { csvText, memberCsv, memberRows, programmeBreakdown, type Member, type Readiness } from "./institution-rows.js"

export async function institutionReport(name: string, members: Member[]) {
  const memberIds = members.map(member => member.id)
  const [{ enrolments, courses }, departments] = await Promise.all([
    dashboardProgress({ memberIds }),
    cohortReadiness(memberIds, name),
  ])
  const completed = enrolments.filter(row => row.status === "completed").length
  const readiness: Readiness = {
    enrolledLearners: new Set(enrolments.map(row => row.userId)).size,
    activeCourses: new Set(courses.filter(row => row.active).map(row => row.courseId)).size,
    totalEnrolments: enrolments.length,
    completedEnrolments: completed,
    completionRatePercent: enrolments.length ? Math.round(100 * completed / enrolments.length) : null,
    issuedCertificates: departments.reduce((sum, row) => sum + row.certificates, 0),
  }
  return { members, enrolments, readiness, departments }
}

export function exportReport(
  res: Response, view: unknown, label: "College" | "Organisation",
  institution: { slug: string; name: string }, report: Awaited<ReturnType<typeof institutionReport>>,
) {
  const { members, enrolments, readiness } = report
  if (view !== undefined && view !== "readiness" && view !== "members" && view !== "enrolments") {
    return res.status(400).json({ error: "Invalid report" })
  }
  const summary = view === "readiness"
  const csv = summary ? csvText([
    [label, "Enrolled learners", "Active courses", "Completion rate", "Issued certificates"],
    [institution.name, readiness.enrolledLearners, readiness.activeCourses,
      readiness.completionRatePercent == null ? "—" : readiness.completionRatePercent + "%", readiness.issuedCertificates],
    [],
    ["Programme or Course", "Learners", "Completed", "Average progress"],
    ...programmeBreakdown(enrolments).map(row => [row.name, row.learners, row.completed, row.averageProgress + "%"]),
  ]) : memberCsv(label, institution.name, memberRows(members, enrolments, view !== "enrolments"))
  res.attachment(institution.slug + (summary ? "-readiness.csv" : "-cohort-report.csv"))
  return res.type("text/csv").send(csv)
}
