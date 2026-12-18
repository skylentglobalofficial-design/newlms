// Shared by the scoped API exports and the dashboard's filtered CSV download.
export type Member = { id: string; name: string }
export type Enrolment = {
  userId: string
  courseSlug?: string | null
  programSlug?: string | null
  courseTitle?: string | null
  programName?: string | null
  status?: string | null
  completionPercent?: number
}

export function memberRows(members: Member[], enrolments: Enrolment[], includeUnenrolled: boolean) {
  const byUser = new Map<string, Enrolment[]>()
  for (const row of enrolments) {
    const entries = byUser.get(row.userId) ?? []
    entries.push(row)
    byUser.set(row.userId, entries)
  }
  return members.flatMap(member => {
    const entries = byUser.get(member.id)
    if (!entries) return includeUnenrolled ? [{ ...member, course: "None", status: "not_enrolled", completion: "—" }] : []
    return entries.map(row => ({
      ...member, course: row.programName ?? row.courseTitle ?? "Enrolment", status: row.status ?? "active",
      completion: row.completionPercent == null ? "—" : row.completionPercent + "%",
    }))
  })
}

export function csvText(rows: (string | number)[][]) {
  return rows.map(row => row.map(value => {
    // Escape quotes and prevent spreadsheet formula execution in user-controlled fields.
    const field = String(value)
    const safe = /^\s*[=+@-]|^[\t\r\n]/.test(field) ? "'" + field : field
    return '"' + safe.replace(/"/g, '""') + '"'
  }).join(",")).join("\r\n")
}

export function memberCsv(label: string, institution: string, rows: ReturnType<typeof memberRows>) {
  return csvText([
    [label, "Member ID", "Learner Name", "Programme or Course", "Status", "Completion %"],
    ...rows.map(row => [institution, row.id, row.name, row.course, row.status, row.completion]),
  ])
}

export type Readiness = {
  enrolledLearners: number
  activeCourses: number
  completionRatePercent: number | null
  issuedCertificates: number
  totalEnrolments: number
  completedEnrolments: number
}

export function programmeBreakdown(enrolments: Enrolment[]) {
  const groups = new Map<string, { name: string; learners: Set<string>; completed: number; total: number; progress: number }>()
  for (const row of enrolments) {
    const name = row.programName ?? row.courseTitle ?? "Enrolment"
    const key = row.programName ? "program/" + (row.programSlug ?? name) : "course/" + (row.courseSlug ?? name)
    const group = groups.get(key) ?? { name, learners: new Set<string>(), completed: 0, total: 0, progress: 0 }
    group.learners.add(row.userId)
    group.total++
    group.progress += row.completionPercent ?? 0
    if (row.status === "completed") group.completed++
    groups.set(key, group)
  }
  return [...groups.values()].map(group => ({
    name: group.name, learners: group.learners.size, completed: group.completed,
    averageProgress: Math.round(group.progress / group.total),
  })).sort((a, b) => a.name.localeCompare(b.name))
}
