import { prisma } from "./prisma.js"

export const attemptHistory = { orderBy: { number: "desc" as const } }
export function campusOutcome(attempt?: {
  reviewedAt: Date | null
  accuracy: number | null
  interpretation: number | null
}) {
  if (!attempt) return "assigned"
  if (!attempt.reviewedAt) return "submitted"
  return (attempt.accuracy ?? 0) >= 2 && (attempt.interpretation ?? 0) >= 2
    ? "passed"
    : "reattempt"
}

export async function collegeWork(collegeId: string) {
  return prisma.campusWork.findMany({
    where: { collegeId },
    include: {
      cohort: { select: { name: true } },
      student: {
        select: { user: { select: { displayName: true, email: true } } },
      },
      attempts: { ...attemptHistory, take: 1 },
    },
    orderBy: [{ cohort: { name: "asc" } }, { studentId: "asc" }],
  })
}

export function campusCsv(
  name: string,
  work: Awaited<ReturnType<typeof collegeWork>>,
) {
  function cell(value: string | number | null | undefined) {
    const raw = String(value ?? "")
    const safe = /^[\s]*[=+@-]|^[\r\n\t]/.test(raw) ? "'" + raw : raw
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  const rows = work.map((w) => {
    const a = w.attempts[0]
    return [
      name,
      w.cohort.name,
      w.studentId,
      w.student.user.displayName ?? w.student.user.email,
      w.id,
      campusOutcome(a),
      a?.number,
      a?.accuracy,
      a?.interpretation,
      a?.feedback,
      a?.reviewedAt?.toISOString(),
    ]
  })
  return [
    [
      "College",
      "Cohort",
      "Student ID",
      "Student",
      "Assignment ID",
      "Outcome",
      "Attempt",
      "SQL accuracy (0–3)",
      "Interpretation (0–3)",
      "Feedback",
      "Reviewed at",
    ],
    ...rows,
  ]
    .map((row) => row.map(cell).join(","))
    .join("\r\n")
}
