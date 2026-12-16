import { prisma } from "./prisma.js"

// The caller resolves membership. Never accept a client-supplied roster or
// export profile details, individual results or third-party attendance.
export function department(degree?: string) {
  const name = degree?.toLowerCase().replace(/[^a-z]/g, "") ?? ""
  if (/^(btech|bacheloroftechnology)/.test(name)) return "B.Tech"
  if (/^(bca|bachelorofcomputerapplication)/.test(name)) return "BCA"
  if (/^(mba|masterofbusinessadministration)/.test(name)) return "MBA"
  return "Unassigned"
}

export async function cohortReadiness(memberIds: string[], institution: string) {
  const output = ["B.Tech", "BCA", "MBA", "Unassigned"].map((name) => ({
    name,
    learners: 0,
    enrolled: 0,
    completed: 0,
    attended: 0,
    marked: 0,
    certificates: 0,
    workshopLinked: 0,
    workshopCompleted: 0,
  }))
  const learners = await prisma.user.findMany({
    where: { id: { in: memberIds }, roles: { some: { role: { name: "STUDENT" } } } },
    select: {
      id: true,
      careerProfile: {
        select: {
          profileVisibility: true,
          education: {
            where: { institution: { equals: institution, mode: "insensitive" } },
            orderBy: [{ currentlyStudying: "desc" }, { updatedAt: "desc" }],
            take: 1,
            select: { degree: true },
          },
        },
      },
      enrollments: {
        where: { status: { in: ["active", "completed"] } },
        select: { status: true, courseId: true, course: { select: { slug: true } } },
      },
    },
  })
  if (!learners.length) return output
  const userId = { in: learners.map((l) => l.id) }
  const [marks, certificates] = await Promise.all([
    prisma.eventRegistration.findMany({
      where: {
        userId,
        status: { in: ["ATTENDED", "NO_SHOW"] },
        event: {
          eventType: "WORKSHOP",
          hostId: { in: memberIds },
          status: { in: ["PUBLISHED", "COMPLETED"] },
        },
      },
      select: { userId: true, status: true, event: { select: { courseSlug: true } } },
    }),
    prisma.skylentCertificate.findMany({
      where: { userId, revoked: false },
      select: { userId: true, courseId: true },
    }),
  ])
  const issued = new Set(certificates.map((c) => c.userId + "/" + c.courseId))
  const groups = new Map(
    learners.map((learner) => {
      const name = department(
        learner.careerProfile?.profileVisibility === "PUBLIC"
          ? learner.careerProfile.education[0]?.degree
          : undefined,
      )
      const row = output.find((r) => r.name === name)!
      row.learners++
      if (learner.enrollments.length) row.enrolled++
      if (learner.enrollments.some((e) => e.status === "completed")) row.completed++
      row.certificates += learner.enrollments.filter(
        (e) => e.courseId && issued.has(learner.id + "/" + e.courseId),
      ).length
      return [
        learner.id,
        { row, enrolments: new Map(learner.enrollments.map((e) => [e.course?.slug, e.status])) },
      ] as const
    }),
  )
  for (const mark of marks) {
    const { row, enrolments } = groups.get(mark.userId)!
    row.marked++
    if (mark.status === "ATTENDED") {
      row.attended++
      const slug = mark.event.courseSlug
      if (slug && enrolments.has(slug)) {
        row.workshopLinked++
        if (enrolments.get(slug) === "completed") row.workshopCompleted++
      }
    }
  }
  return output
}
