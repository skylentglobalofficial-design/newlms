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
        select: { status: true, courseId: true },
      },
    },
  })
  if (!learners.length) return output
  const userId = { in: learners.map((l) => l.id) }
  const [marks, certificates] = await Promise.all([
    prisma.eventRegistration.groupBy({
      by: ["userId", "status"],
      where: {
        userId,
        status: { in: ["ATTENDED", "NO_SHOW"] },
        event: { hostId: { in: memberIds }, status: { in: ["PUBLISHED", "COMPLETED"] } },
      },
      _count: { _all: true },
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
      return [learner.id, row] as const
    }),
  )
  for (const mark of marks) {
    const row = groups.get(mark.userId)!
    row.marked += mark._count._all
    if (mark.status === "ATTENDED") row.attended += mark._count._all
  }
  return output
}
