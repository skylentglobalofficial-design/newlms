import { Router, type Response } from "express"
import { randomBytes } from "node:crypto"
import { Prisma } from "@prisma/client"
import { z } from "zod"
import { prisma } from "../lib/prisma.js"
import { requireAuth, requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import { requireRoles, hasApiRole } from "../lib/roles.js"
import { recordAdminAudit } from "../lib/admin-audit.js"
import { settings, flagAllowed } from "../lib/portal-settings.js"
import { FOUNDING_OFFERS } from "../lib/founding-offers.js"
import { certificateLearnerName } from "./skylent/certificates.js"

export const campus = Router()
campus.use(requireAuth, (req, res, next) => {
  res.set("Cache-Control", "private, no-store")
  if (req.method === "GET" || req.method === "HEAD") return next()
  requireCsrf(req, res, next)
})
type Req = AuthenticatedRequest
type Tx = Prisma.TransactionClient
const manager = requireRoles("admin", "superadmin")
const staff = requireRoles("admin", "superadmin", "college", "organisation")
const faculty = requireRoles("faculty", "superadmin")
const learner = requireRoles("student", "superadmin")
const owner = (req: Req) => hasApiRole(req, "admin") || hasApiRole(req, "superadmin")
const uuid = z.uuid()
const label = z.string().trim().min(2).max(120)
const meeting = z.url({ protocol: /^https$/ }).max(500)
const instant = z.iso.datetime({ offset: true }).transform((d) => new Date(d))
const person = { id: true, displayName: true, email: true }
const code = () => randomBytes(12).toString("hex")
class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
function check(
  value: unknown,
  message = "This action is outside your workspace.",
  status = 403,
): asserts value {
  if (!value) throw new Problem(message, status)
}
function handle(fn: (r: Req) => Promise<unknown>) {
  return async (req: Req, res: Response) => {
    try {
      const data = await fn(req)
      if (req.method !== "GET" && owner(req))
        await recordAdminAudit({
          actorId: req.auth!.user.id,
          action: "campus." + req.method.toLowerCase(),
          targetType: "workspace",
          targetId: typeof req.params.id === "string" ? req.params.id : null,
          summary: req.path,
        })
      res.json({ data })
    } catch (e) {
      if (e instanceof Problem) return res.status(e.status).json({ error: e.message })
      if (e instanceof z.ZodError) return res.status(400).json({ error: e.issues[0]?.message })
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        ["P2002", "P2003", "P2025", "P2034"].includes(e.code)
      )
        return res
          .status(409)
          .json({ error: "Record changed, already exists or is in use. Reload and check your selection." })
      console.error("Campus operation failed", req.route?.path, e instanceof Error ? e.name : "unknown")
      res.status(503).json({ error: "Workspace unavailable. Please retry." })
    }
  }
}
async function tenant(req: Req) {
  const userId = req.auth!.user.id
  if (owner(req)) return { scope: "public", workspaceId: null, name: "Skylent" }
  if (hasApiRole(req, "college")) {
    const row = await prisma.collegeMembership.findFirst({
      where: { userId },
      include: { college: true },
      orderBy: { createdAt: "asc" },
    })
    check(row, "Join a college first.")
    return { scope: "college", workspaceId: row.collegeId, name: row.college.name }
  }
  check(hasApiRole(req, "organisation"))
  const org = await prisma.organisationMembership.findFirst({
    where: { userId },
    include: { organisation: true },
    orderBy: { createdAt: "asc" },
  })
  check(org, "Join an organisation first.")
  return { scope: "organisation", workspaceId: org.organisationId, name: org.organisation.name }
}
async function controlled(req: Req) {
  const id = uuid.parse(req.params.id)
  const row = await prisma.teachingCohort.findUnique({ where: { id } })
  check(row && !row.archived)
  if (!owner(req)) {
    const t = await tenant(req)
    check(row.scope === t.scope && row.workspaceId === t.workspaceId)
  }
  return row
}
async function allowed(t: Awaited<ReturnType<typeof tenant>>) {
  if (!t.workspaceId) return {}
  const approved = await prisma.skylentEnquiry.findMany({
    where: { workspaceType: t.scope, workspaceId: t.workspaceId, approvedAt: { not: null } },
    select: { approvedProgrammeId: true },
  })
  return { id: { in: approved.flatMap((a) => (a.approvedProgrammeId ? [a.approvedProgrammeId] : [])) } }
}
const outline = { id: true, title: true, courseId: true, seat_limit: true }
campus.get(
  "/office",
  manager,
  handle(async () => {
    const [requests, mentors, courses, programmes, bookings, config, receipts, enrolled, active] =
      await Promise.all([
        prisma.skylentEnquiry.findMany({
          where: { kind: "institution" },
          orderBy: [{ approvedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
          take: 200,
        }),
        prisma.user.findMany({
          where: { roles: { some: { role: { name: "FACULTY" } } } },
          select: person,
          orderBy: { displayName: "asc" },
        }),
        prisma.course.findMany({ select: { id: true, title: true, slug: true }, orderBy: { title: "asc" } }),
        prisma.publicProgramme.findMany({
          where: { status: "published" },
          select: { ...outline, tuition_slot: true, checkout_slug: true, price_inr: true },
        }),
        prisma.mockBooking.findMany({
          where: { status: "requested" },
          include: { user: { select: person }, programme: { select: { title: true } } },
          orderBy: { requested: "asc" },
        }),
        settings(),
        prisma.verifiedPayment.findMany({
          select: { id: true, externalRef: true, eligibleNetRupees: true, status: true, createdAt: true },
          take: 50,
          orderBy: { createdAt: "desc" },
        }),
        prisma.userEnrollment.count({ where: { status: "active" } }),
        prisma.teachingCohort.count({ where: { archived: false } }),
      ])
    const orders = await prisma.$queryRaw<
      Array<{ reference: string; amount: string; status: string; programme: string; created: string }>
    >`
  SELECT receipt->>'txnid' AS reference,receipt->>'amount' AS amount,receipt->>'status' AS status,
  receipt->>'targetSlug' AS programme,receipt->>'createdAt' AS created FROM
  (SELECT "value"::jsonb AS receipt FROM "_skylent_runtime_config" WHERE starts_with("key",'payu_txn_') ORDER BY "updatedAt" DESC LIMIT 50) AS orders`.catch(
      () => null,
    )
    return {
      requests,
      mentors,
      courses,
      programmes,
      bookings,
      config,
      receipts,
      enrolled,
      active,
      orders,
      locked: FOUNDING_OFFERS.map((o) => !flagAllowed(o.flag)),
    }
  }),
)
campus.post(
  "/config",
  manager,
  handle(async (req) => {
    const data = z
      .strictObject({
        announcement: z.string().trim().max(92),
        collegeAnnouncement: z.string().trim().max(92),
        whatsappLabel: label.max(45),
        workshop: z.boolean(),
        sprint: z.boolean(),
        partners: z.array(label).max(30),
      })
      .parse(req.body)
    const approved = await prisma.skylentEnquiry.findMany({
      where: { kind: "institution", approvedAt: { not: null } },
      select: { institutionName: true },
    })
    check(
      data.partners.every((name) => approved.some((a) => a.institutionName === name)),
      "Showcases require approved institutions.",
      400,
    )
    return prisma.portalSettings.upsert({
      where: { id: "site" },
      create: { ...data, id: "site" },
      update: data,
    })
  }),
)
campus.post(
  "/request",
  requireRoles("college", "organisation"),
  handle(async (req) => {
    const t = await tenant(req)
    const input = z
      .strictObject({ proposedTitle: label, message: z.string().trim().min(10).max(1200) })
      .parse(req.body)
    return prisma.skylentEnquiry.create({
      data: {
        ...input,
        kind: "institution",
        name: t.name,
        email: req.auth!.user.email,
        institutionName: t.name,
        workspaceId: t.workspaceId,
        workspaceType: t.scope,
      },
      select: { id: true },
    })
  }),
)
campus.post(
  "/approve/:id",
  manager,
  handle(async (req) => {
    const id = uuid.parse(req.params.id)
    const { programmeId, scope } = z
      .strictObject({ programmeId: uuid, scope: z.enum(["college", "organisation"]) })
      .parse(req.body)
    return prisma.$transaction(
      async (tx) => {
        const request = await tx.skylentEnquiry.findFirst({
          where: { id, kind: "institution", approvedAt: null },
        })
        check(request, "Request already processed or missing.", 409)
        const institutionName = request.institutionName
        check(institutionName, "An institution name is required.", 400)
        const programme = await tx.publicProgramme.findFirst({
          where: { id: programmeId, status: "published" },
        })
        check(programme?.courseId, "Link a teaching course to the approved programme first.", 400)
        let workspaceId = request.workspaceId
        let approvedProgrammeId = programmeId
        if (workspaceId) {
          check(request.workspaceType === scope && request.proposedTitle)
          const { id: _, updated_at: _u, revision: _r, ...fields } = programme
          const published = await tx.publicProgramme.create({
            data: {
              ...fields,
              price_inr: programme.price_inr ?? programme.fee_inr,
              title: request.proposedTitle,
              slug: "campus-" + id,
              portal: "colleges",
              type: "campus_bootcamp",
              offering: "campus_bootcamp",
              tuition_slot: null,
              short_summary: request.message ?? programme.short_summary,
              checkout_slug: null,
              checkout_kind: null,
              checkout_enabled: false,
              is_featured: true,
              curriculum_modules: programme.curriculum_modules as Prisma.InputJsonValue,
              faqs: programme.faqs as Prisma.InputJsonValue,
              capstone_project: programme.capstone_project as Prisma.InputJsonValue,
            },
          })
          approvedProgrammeId = published.id
        } else {
          const contact = await tx.user.findUnique({
            where: { email: request.email.toLowerCase() },
            select: { id: true },
          })
          check(
            contact,
            "The contact must first register using the request email. Verify their affiliation before approval.",
            409,
          )
          const userId = contact.id
          const name = scope === "college" ? "COLLEGE_ADMIN" : "ORGANISATION_ADMIN"
          const role = await tx.role.upsert({ where: { name }, create: { name }, update: {} })
          await tx.userRole.upsert({
            where: { userId_roleId: { userId, roleId: role.id } },
            update: {},
            create: { userId, roleId: role.id },
          })
          const data = { name: institutionName, slug: "partner-" + id, memberships: { create: { userId } } }
          if (scope === "college") {
            const membership = await tx.collegeMembership.findFirst({
              where: { userId },
              include: { college: true },
            })
            check(
              !membership || membership.college.name === institutionName,
              "Contact already belongs to another institution.",
              409,
            )
            workspaceId = membership?.collegeId ?? (await tx.college.create({ data })).id
          } else {
            const membership = await tx.organisationMembership.findFirst({
              where: { userId },
              include: { organisation: true },
            })
            check(
              !membership || membership.organisation.name === institutionName,
              "Contact already belongs to another organisation.",
              409,
            )
            workspaceId = membership?.organisationId ?? (await tx.organisation.create({ data })).id
          }
        }
        return tx.skylentEnquiry.update({
          where: { id, approvedAt: null },
          data: {
            workspaceType: scope,
            workspaceId,
            approvedProgrammeId,
            approvedAt: new Date(),
            status: "closed",
          },
          select: { id: true },
        })
      },
      { isolationLevel: "Serializable" },
    )
  }),
)
const cohortInput = z.strictObject({
  title: label,
  department: label,
  capacity: z.int().positive().max(5000),
})
campus.post(
  "/cohorts",
  staff,
  handle(async (req) => {
    const t = await tenant(req)
    const { programmeId, ...data } = cohortInput.extend({ programmeId: uuid }).parse(req.body)
    const programme = await prisma.publicProgramme.findFirst({
      where: { AND: [await allowed(t), { id: programmeId, status: "published" }] },
      select: outline,
    })
    check(programme?.courseId, "Choose an approved programme with a linked course.", 400)
    check(
      !programme.seat_limit || data.capacity <= programme.seat_limit,
      "Capacity exceeds the approved seat limit.",
      400,
    )
    return prisma.teachingCohort.create({
      data: {
        ...data,
        scope: t.scope,
        workspaceId: t.workspaceId,
        courseId: programme.courseId,
        programmeId,
        code: "SK-" + code().slice(0, 10).toUpperCase(),
        invite: code(),
      },
      select: { id: true },
    })
  }),
)
campus.patch(
  "/cohorts/:id",
  staff,
  handle(async (req) => {
    const row = await controlled(req)
    const data = cohortInput
      .partial()
      .extend({ rotate: z.boolean().optional(), archived: z.literal(true).optional() })
      .parse(req.body)
    const { rotate, ...updates } = data
    return prisma.$transaction(
      async (tx) => {
        if (data.capacity) {
          const p = await tx.publicProgramme.findUniqueOrThrow({ where: { id: row.programmeId } })
          check(
            (!p.seat_limit || data.capacity <= p.seat_limit) &&
              data.capacity >= (await tx.cohortSeat.count({ where: { cohortId: row.id } })),
            "Check enrolled seats and programme capacity.",
            409,
          )
        }
        if (data.archived)
          await tx.event.updateMany({
            where: { cohortId: row.id, status: "PUBLISHED", endTime: { gt: new Date() } },
            data: { status: "CANCELLED" },
          })
        return tx.teachingCohort.update({
          where: { id: row.id },
          data: { ...updates, ...(rotate ? { invite: code() } : {}) },
          select: { id: true },
        })
      },
      { isolationLevel: "Serializable" },
    )
  }),
)
campus.delete(
  "/cohorts/:id",
  staff,
  handle(async (req) => {
    const row = await controlled(req)
    return prisma.teachingCohort.delete({
      where: { id: row.id, seats: { none: {} }, sessions: { none: {} } },
      select: { id: true },
    })
  }),
)
async function addSeats(id: string, people: { email: string; department?: string }[], invite?: string) {
  return prisma.$transaction(
    async (tx) => {
      const group = await tx.teachingCohort.findFirst({
        where: { id, archived: false, programme: { status: "published" }, ...(invite ? { invite } : {}) },
        include: {
          seats: { select: { userId: true } },
          sessions: { where: { status: "PUBLISHED", endTime: { gt: new Date() } }, select: { id: true } },
        },
      })
      check(group, "That cohort is closed or unavailable.", 409)
      const users = await tx.user.findMany({
        where: { email: { in: people.map((p) => p.email) }, roles: { some: { role: { name: "STUDENT" } } } },
        select: { id: true, email: true },
      })
      const requested = new Map(people.map((p) => [p.email, p.department || group.department]))
      check(
        users.length === requested.size,
        "Every email must belong to a registered student. Share the invite code for new accounts.",
        400,
      )
      const existing = new Set(group.seats.map((s) => s.userId))
      const added = users.filter((u) => !existing.has(u.id))
      check(added.length + existing.size <= group.capacity, "Not enough seats. No changes were made.", 409)
      const { courseId, workspaceId } = group
      const ids = added.map((u) => u.id)
      check(
        !(await tx.userEnrollment.count({ where: { userId: { in: ids }, courseId, status: "withdrawn" } })),
        "Resolve withdrawn enrolments before importing.",
        409,
      )
      await tx.userEnrollment.createMany({
        data: ids.map((userId) => ({ userId, courseId })),
        skipDuplicates: true,
      })
      const enrollments = await tx.userEnrollment.findMany({
        where: { userId: { in: ids }, courseId },
        select: { id: true, userId: true },
      })
      const byUser = new Map(users.map((u) => [u.id, u.email]))
      await tx.cohortSeat.createMany({
        data: enrollments.map((e) => ({
          userId: e.userId,
          enrollmentId: e.id,
          cohortId: id,
          department: requested.get(byUser.get(e.userId)!)!,
        })),
      })
      if (workspaceId && group.scope === "college")
        await tx.collegeMembership.createMany({
          data: ids.map((userId) => ({ userId, collegeId: workspaceId })),
          skipDuplicates: true,
        })
      if (workspaceId && group.scope === "organisation")
        await tx.organisationMembership.createMany({
          data: ids.map((userId) => ({ userId, organisationId: workspaceId })),
          skipDuplicates: true,
        })
      await tx.eventRegistration.createMany({
        data: group.sessions.flatMap((s) => ids.map((userId) => ({ eventId: s.id, userId }))),
        skipDuplicates: true,
      })
      return { added: added.length }
    },
    { isolationLevel: "Serializable", timeout: 15000 },
  )
}
campus.post(
  "/cohorts/:id/students",
  staff,
  handle(async (req) => {
    const group = await controlled(req)
    const people = z
      .array(
        z.strictObject({
          email: z.string().trim().toLowerCase().email().max(200),
          department: label.optional(),
        }),
      )
      .min(1)
      .max(500)
      .parse(req.body)
    return addSeats(group.id, people)
  }),
)
campus.post(
  "/join",
  learner,
  handle(async (req) => {
    const { invite } = z.strictObject({ invite: z.string().trim().length(24) }).parse(req.body)
    const group = await prisma.teachingCohort.findUnique({ where: { invite }, select: { id: true } })
    check(group, "Invalid or expired invite.", 400)
    return addSeats(group.id, [{ email: req.auth!.user.email }], invite)
  }),
)
campus.post(
  "/cohorts/:id/mentor",
  manager,
  handle(async (req) => {
    const group = await controlled(req)
    const { mentorId } = z.strictObject({ mentorId: uuid }).parse(req.body)
    const mentor = await prisma.user.findFirst({
      where: { id: mentorId, roles: { some: { role: { name: "FACULTY" } } } },
    })
    check(mentor, "Select a faculty member.", 400)
    return prisma.$transaction(async (tx) => {
      const key = { userId: mentorId, courseId: group.courseId }
      await tx.facultyCourseAssignment.upsert({ where: { userId_courseId: key }, create: key, update: {} })
      return tx.teachingCohort.update({ where: { id: group.id }, data: { mentorId }, select: { id: true } })
    })
  }),
)

const percent = (n: number, d: number) => (d ? Math.round((100 * n) / d) : null)
campus.get(
  "/cohorts",
  requireRoles("college", "organisation", "faculty", "admin", "superadmin"),
  handle(async (req) => {
    const teaches = !owner(req) && hasApiRole(req, "faculty")
    const t = teaches ? null : await tenant(req)
    const scope = owner(req)
      ? {}
      : teaches
        ? { mentorId: req.auth!.user.id }
        : { scope: t!.scope, workspaceId: t!.workspaceId }
    const [groups, programmes, requests] = await Promise.all([
      prisma.teachingCohort.findMany({
        where: { ...scope, archived: false },
        orderBy: { createdAt: "desc" },
        include: {
          programme: { select: outline },
          mentor: { select: { displayName: true } },
          course: { select: { curriculum: { select: { nodes: { select: { id: true, nodeType: true } } } } } },
          seats: {
            include: {
              user: { select: person },
              enrollment: {
                select: {
                  status: true,
                  lessonProgress: { where: { completedAt: { not: null } }, select: { nodeId: true } },
                  assignmentProgress: { select: { nodeId: true, status: true, decision: true } },
                },
              },
            },
          },
          sessions: {
            where: { status: { not: "CANCELLED" } },
            orderBy: { startTime: "asc" },
            select: {
              id: true,
              title: true,
              startTime: true,
              endTime: true,
              meetingUrl: true,
              registrations: { select: { userId: true, status: true } },
            },
          },
        },
      }),
      t
        ? prisma.publicProgramme.findMany({
            where: { ...(await allowed(t)), status: "published", courseId: { not: null } },
            select: outline,
            orderBy: { title: "asc" },
          })
        : [],
      t?.workspaceId
        ? prisma.skylentEnquiry.findMany({
            where: { workspaceId: t.workspaceId, workspaceType: t.scope },
            select: { proposedTitle: true, status: true, approvedAt: true, institutionName: true },
          })
        : [],
    ])
    const certs = await prisma.skylentCertificate.findMany({
      where: { cohortCode: { in: groups.map((g) => g.code) }, revoked: false },
      select: { userId: true, code: true, cohortCode: true },
    })
    const issued = new Map(certs.map((c) => [c.cohortCode + "/" + c.userId, c.code]))
    return {
      programmes,
      requests,
      groups: groups.map((g) => {
        const nodes = g.course.curriculum.flatMap((m) => m.nodes)
        const assignments = nodes.filter((n) => n.nodeType === "ASSIGNMENT")
        const marks = new Map<string, string[]>()
        for (const session of g.sessions)
          for (const m of session.registrations) {
            if (["ATTENDED", "NO_SHOW"].includes(m.status))
              marks.set(m.userId, [...(marks.get(m.userId) ?? []), m.status])
          }
        return {
          id: g.id,
          code: g.code,
          invite: teaches ? undefined : g.invite,
          title: g.title,
          department: g.department,
          capacity: g.capacity,
          programme: g.programme.title,
          mentor: g.mentor?.displayName,
          mentorId: g.mentorId,
          sessions: g.sessions.map((s) =>
            teaches || owner(req)
              ? s
              : { id: s.id, title: s.title, startTime: s.startTime, endTime: s.endTime },
          ),
          students: g.seats.map((seat) => {
            const history = marks.get(seat.userId) ?? []
            const e = seat.enrollment
            const done = new Set(e.lessonProgress.map((l) => l.nodeId))
            const passed = new Set(
              e.assignmentProgress
                .filter((a) => a.status === "graded" && a.decision !== "changes")
                .map((a) => a.nodeId),
            )
            const completed = nodes.filter((n) =>
              n.nodeType === "ASSIGNMENT" ? passed.has(n.id) : done.has(n.id),
            ).length
            return {
              id: seat.userId,
              name: seat.user.displayName ?? seat.user.email,
              department: seat.department,
              present: history.filter((s) => s === "ATTENDED").length,
              marked: history.length,
              submitted: assignments.filter((n) => passed.has(n.id)).length,
              total: assignments.length,
              readiness: percent(completed, nodes.length),
              eligible:
                ["active", "completed"].includes(e.status) && nodes.length > 0 && completed === nodes.length,
              certificate: issued.get(g.code + "/" + seat.userId),
            }
          }),
        }
      }),
    }
  }),
)
campus.patch(
  "/cohorts/:id/student/:student",
  staff,
  handle(async (req) => {
    const group = await controlled(req)
    const key = { cohortId: group.id, userId: uuid.parse(req.params.student) }
    const data = z.strictObject({ department: label }).parse(req.body)
    return prisma.cohortSeat.update({ where: { cohortId_userId: key }, data, select: { userId: true } })
  }),
)
campus.delete(
  "/cohorts/:id/student/:student",
  staff,
  handle(async (req) => {
    const group = await controlled(req)
    const key = { cohortId: group.id, userId: uuid.parse(req.params.student) }
    return prisma.$transaction(async (tx) => {
      await tx.eventRegistration.deleteMany({
        where: { userId: key.userId, status: "REGISTERED", event: { cohortId: key.cohortId } },
      })
      return tx.cohortSeat.delete({ where: { cohortId_userId: key }, select: { userId: true } })
    })
  }),
)
const sessionInput = z.strictObject({
  title: label,
  startTime: instant,
  endTime: instant,
  meetingUrl: meeting,
})
async function updateSession(req: Req) {
  const id = uuid.parse(req.params.id)
  const data = req.method === "DELETE" ? null : sessionInput.parse(req.body)
  if (data)
    check(
      data.startTime > new Date() && data.endTime > data.startTime,
      "Choose a future class with a later end time.",
      400,
    )
  const updated = await prisma.event.updateMany({
    where: {
      id,
      cohort: { mentorId: req.auth!.user.id, archived: false },
      status: "PUBLISHED",
      startTime: { gt: new Date() },
      registrations: { none: { status: { in: ["ATTENDED", "NO_SHOW"] } } },
    },
    data: data ?? { status: "CANCELLED", meetingUrl: null },
  })
  check(updated.count === 1, "Only upcoming classes assigned to you can be changed.", 409)
  return { id }
}
campus.patch("/sessions/:id", faculty, handle(updateSession))
campus.delete("/sessions/:id", faculty, handle(updateSession))
campus.post(
  "/cohorts/:id/session",
  faculty,
  handle(async (req) => {
    const id = uuid.parse(req.params.id)
    const row = await prisma.teachingCohort.findFirst({
      where: { id, mentorId: req.auth!.user.id, archived: false },
      include: { seats: { select: { userId: true } } },
    })
    check(row)
    const data = sessionInput.parse(req.body)
    check(data.startTime < data.endTime, "Select an end time after the start.", 400)
    return prisma.event.create({
      data: {
        ...data,
        slug: "class-" + code(),
        cohortId: id,
        status: "PUBLISHED",
        eventType: "LIVE_SESSION",
        description: row.title,
        hostId: req.auth!.user.id,
        hostName: req.auth!.user.displayName,
        registrations: { createMany: { data: row.seats.map((s) => ({ userId: s.userId })) } },
      },
      select: { id: true },
    })
  }),
)
campus.post(
  "/sessions/:id/marks",
  faculty,
  handle(async (req) => {
    const id = uuid.parse(req.params.id)
    const data = z
      .array(z.strictObject({ userId: uuid, status: z.enum(["ATTENDED", "NO_SHOW", "REGISTERED"]) }))
      .min(1)
      .max(5000)
      .parse(req.body)
    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findFirst({
        where: { id, status: "PUBLISHED", cohort: { mentorId: req.auth!.user.id, archived: false } },
        select: { cohortId: true, startTime: true },
      })
      check(event)
      check(event.startTime <= new Date(), "Attendance opens when the session starts.", 400)
      const members = await tx.cohortSeat.findMany({
        where: { cohortId: event.cohortId! },
        select: { userId: true },
      })
      const valid = new Set(members.map((m) => m.userId))
      check(data.every((m) => valid.has(m.userId)) && new Set(data.map((m) => m.userId)).size === data.length)
      for (const status of ["ATTENDED", "NO_SHOW", "REGISTERED"] as const) {
        const ids = data.filter((m) => m.status === status).map((m) => m.userId)
        if (ids.length) {
          await tx.eventRegistration.createMany({
            data: ids.map((userId) => ({ userId, eventId: id, status })),
            skipDuplicates: true,
          })
          await tx.eventRegistration.updateMany({
            where: { eventId: id, userId: { in: ids } },
            data: { status },
          })
        }
      }
      return { marked: data.length }
    })
  }),
)
campus.post(
  "/cohorts/:id/certificate",
  manager,
  handle(async (req) => {
    const cohortId = uuid.parse(req.params.id)
    const { userId, revoke } = z.strictObject({ userId: uuid, revoke: z.boolean() }).parse(req.body)
    return prisma.$transaction(
      async (tx) => {
        const seat = await tx.cohortSeat.findUnique({
          where: { cohortId_userId: { cohortId, userId } },
          include: {
            user: { select: person },
            cohort: { include: { programme: true } },
            enrollment: {
              include: {
                lessonProgress: { where: { completedAt: { not: null } } },
                assignmentProgress: true,
              },
            },
          },
        })
        check(seat)
        const { courseId, scope, workspaceId, code: cohortCode } = seat.cohort
        const current = await tx.skylentCertificate.findUnique({
          where: { userId_courseId: { userId, courseId } },
        })
        check(
          !current || current.cohortCode === cohortCode,
          "Another certificate exists for this course. Check the original record.",
          409,
        )
        if (revoke) {
          check(current)
          await tx.userEnrollment.update({
            where: { id: seat.enrollmentId },
            data: { certificateStatus: "locked", certificateEligible: false },
          })
          return tx.skylentCertificate.update({
            where: { id: current.id },
            data: { revoked: true },
            select: { code: true },
          })
        }
        const learnerName = certificateLearnerName(seat.user)
        check(learnerName, "A full learner name is required.", 400)
        const nodes = await tx.curriculumNode.findMany({
          where: { module: { courseId } },
          select: { id: true, nodeType: true },
        })
        const enrollment = seat.enrollment
        const done = new Set(enrollment.lessonProgress.map((l) => l.nodeId))
        const graded = new Set(
          enrollment.assignmentProgress
            .filter((a) => a.status === "graded" && a.decision !== "changes")
            .map((a) => a.nodeId),
        )
        check(
          ["active", "completed"].includes(enrollment.status) &&
            nodes.length > 0 &&
            nodes.every((n) => (n.nodeType === "ASSIGNMENT" ? graded.has(n.id) : done.has(n.id))),
          "Complete the lessons and approve all assignments first.",
          409,
        )
        const institution = workspaceId
          ? (scope === "college"
              ? await tx.college.findUniqueOrThrow({ where: { id: workspaceId } })
              : await tx.organisation.findUniqueOrThrow({ where: { id: workspaceId } })
            ).name
          : "Skylent"
        await tx.userEnrollment.update({
          where: { id: seat.enrollmentId },
          data: { certificateEligible: true, certificateStatus: "issued", status: "completed" },
        })
        return tx.skylentCertificate.upsert({
          where: { userId_courseId: { userId, courseId } },
          create: {
            userId,
            courseId,
            code: "SKL-" + new Date().getFullYear() + "-SKILL-" + code().slice(0, 8).toUpperCase(),
            courseTitle: seat.cohort.programme.title,
            cohortCode,
            institution,
            learnerName,
            completedAt: new Date(),
          },
          update: { revoked: false },
          select: { code: true },
        })
      },
      { isolationLevel: "Serializable" },
    )
  }),
)

async function availableTracks(userId: string, db: Tx = prisma) {
  return db.publicProgramme.findMany({
    where: {
      interview_slots: { gt: 0 },
      OR: [
        { teachingCohorts: { some: { seats: { some: { userId } } } } },
        { course: { enrollments: { some: { userId, status: { in: ["active", "completed"] } } } } },
      ],
    },
    select: {
      id: true,
      title: true,
      interview_slots: true,
      mockBookings: {
        where: { userId },
        orderBy: { requested: "asc" },
        select: { id: true, requested: true, status: true, link: true },
      },
    },
  })
}
campus.post(
  "/interviews",
  learner,
  handle(async (req) => {
    const userId = req.auth!.user.id
    const { programmeId, requested } = z
      .strictObject({ programmeId: uuid, requested: instant })
      .parse(req.body)
    return prisma.$transaction(
      async (tx) => {
        const eligible = (await availableTracks(userId, tx)).find((p) => p.id === programmeId)
        check(
          eligible && eligible.mockBookings.length < eligible.interview_slots,
          "No interview slots left for this track.",
          409,
        )
        check(requested > new Date(), "Choose a future time.", 400)
        return tx.mockBooking.create({ data: { programmeId, userId, requested }, select: { id: true } })
      },
      { isolationLevel: "Serializable" },
    )
  }),
)
campus.post(
  "/interviews/:id",
  manager,
  handle(async (req) => {
    const id = uuid.parse(req.params.id)
    const { link } = z.strictObject({ link: meeting }).parse(req.body)
    return prisma.mockBooking.update({
      where: { id, status: "requested" },
      data: { link, status: "confirmed" },
      select: { id: true },
    })
  }),
)
campus.get(
  "/study",
  learner,
  handle(async (req) => {
    const userId = req.auth!.user.id
    const [courses, tracks, sessions, certificates] = await Promise.all([
      prisma.userEnrollment.findMany({
        where: { userId, status: { in: ["active", "completed"] }, courseId: { not: null } },
        select: {
          id: true,
          status: true,
          courseId: true,
          cohortSeats: {
            where: { cohort: { archived: false } },
            select: { cohort: { select: { title: true, code: true } } },
          },
          course: {
            select: {
              slug: true,
              title: true,
              curriculum: {
                orderBy: { order: "asc" },
                select: {
                  id: true,
                  title: true,
                  nodes: {
                    orderBy: { order: "asc" },
                    select: {
                      id: true,
                      title: true,
                      nodeType: true,
                      summary: true,
                      referenceUrl: true,
                      dueAt: true,
                      lessonMaterials: { select: { id: true, fileName: true, mimeType: true } },
                    },
                  },
                },
              },
            },
          },
          lessonProgress: { where: { completedAt: { not: null } }, select: { nodeId: true } },
          assignmentProgress: {
            select: {
              nodeId: true,
              grade: true,
              feedback: true,
              decision: true,
              status: true,
              responseText: true,
            },
          },
        },
      }),
      availableTracks(userId),
      prisma.event.findMany({
        where: {
          registrations: { some: { userId, status: { in: ["REGISTERED", "ATTENDED"] } } },
          status: "PUBLISHED",
          endTime: { gt: new Date() },
        },
        orderBy: { startTime: "asc" },
        take: 6,
        select: { title: true, startTime: true, endTime: true, meetingUrl: true },
      }),
      prisma.skylentCertificate.findMany({
        where: { userId, revoked: false },
        select: { code: true, courseTitle: true, issuedAt: true },
      }),
    ])
    return { courses, tracks, sessions, certificates }
  }),
)
campus.post(
  "/study/:id",
  learner,
  handle(async (req) => {
    const enrollmentId = uuid.parse(req.params.id)
    const userId = req.auth!.user.id
    const { nodeId, answer } = z
      .strictObject({ nodeId: uuid, answer: z.string().trim().min(3).max(16000).optional() })
      .parse(req.body)
    return prisma.$transaction(
      async (tx) => {
        const e = await tx.userEnrollment.findFirst({
          where: { id: enrollmentId, userId, status: "active", courseId: { not: null } },
        })
        check(e)
        const node = await tx.curriculumNode.findFirst({
          where: { id: nodeId, module: { courseId: e.courseId } },
        })
        check(node)
        const where = { enrollmentId_nodeId: { enrollmentId, nodeId } }
        if (node.nodeType === "ASSIGNMENT") {
          check(answer, "Enter code or a pull request link.", 400)
          const old = await tx.assignmentProgress.findUnique({ where })
          check(
            !old || old.decision === "changes" || ["not_started", "in_progress"].includes(old.status),
            "This submission is already under review or approved.",
            409,
          )
          const data = {
            status: "submitted" as const,
            responseText: answer,
            submittedAt: new Date(),
            grade: null,
            feedback: null,
            decision: null,
            gradedAt: null,
            gradedById: null,
          }
          return tx.assignmentProgress.upsert({
            where,
            create: { ...data, nodeId, userId, enrollmentId },
            update: data,
            select: { id: true },
          })
        }
        check(
          ["NOTES", "VIDEO", "TOPIC"].includes(node.nodeType),
          "Use the graded lesson player for this activity.",
          400,
        )
        const completedAt = new Date()
        return tx.lessonProgress.upsert({
          where,
          create: { enrollmentId, nodeId, completedAt },
          update: { completedAt },
          select: { id: true },
        })
      },
      { isolationLevel: "Serializable" },
    )
  }),
)

campus.post(
  "/curriculum",
  faculty,
  handle(async (req) => {
    const { courseId, id, kind, action } = z
      .strictObject({
        courseId: uuid,
        id: uuid,
        kind: z.enum(["module", "lecture"]),
        action: z.enum(["up", "down"]),
      })
      .parse(req.body)
    return prisma.$transaction(
      async (tx) => {
        check(
          hasApiRole(req, "superadmin") ||
            (await tx.facultyCourseAssignment.findFirst({ where: { userId: req.auth!.user.id, courseId } })),
        )
        const select = { id: true, order: true }
        const orderBy = [{ order: "asc" as const }, { id: "asc" as const }]
        const module =
          kind === "lecture"
            ? await tx.curriculumNode.findFirst({
                where: { id, module: { courseId } },
                select: { moduleId: true },
              })
            : null
        const rows =
          kind === "module"
            ? await tx.curriculumModule.findMany({ where: { courseId }, select, orderBy })
            : await tx.curriculumNode.findMany({
                where: { moduleId: module?.moduleId ?? id, module: { courseId } },
                select,
                orderBy,
              })
        const from = rows.findIndex((r) => r.id === id),
          to = from + (action === "up" ? -1 : 1)
        check(from >= 0 && rows[to], "No adjacent item.", 409)
        ;[rows[from], rows[to]] = [rows[to], rows[from]]
        for (const [order, row] of rows.entries()) {
          if (row.order === order) continue
          const update = { where: { id: row.id }, data: { order } }
          if (kind === "module") await tx.curriculumModule.update(update)
          else await tx.curriculumNode.update(update)
        }
        return { id }
      },
      { isolationLevel: "Serializable" },
    )
  }),
)

campus.post(
  "/assignment",
  manager,
  handle(async (req) => {
    const { userId, courseId } = z.strictObject({ userId: uuid, courseId: uuid }).parse(req.body)
    check(
      await prisma.user.findFirst({ where: { id: userId, roles: { some: { role: { name: "FACULTY" } } } } }),
    )
    const key = { userId, courseId }
    return prisma.facultyCourseAssignment.upsert({ where: { userId_courseId: key }, create: key, update: {} })
  }),
)

campus.post(
  "/batch",
  manager,
  handle(async (req) => {
    const { programmeId, mentorId, startTime, endTime, meetingUrl, capacity } = z
      .strictObject({
        programmeId: uuid,
        mentorId: uuid,
        startTime: instant,
        endTime: instant,
        meetingUrl: meeting,
        capacity: z.int().positive().max(5000),
      })
      .parse(req.body)
    const p = await prisma.publicProgramme.findFirst({ where: { id: programmeId, status: "published" } })
    const mentor = await prisma.user.findFirst({
      where: { id: mentorId, roles: { some: { role: { name: "FACULTY" } } } },
      select: person,
    })
    check(
      p?.checkout_slug && p.checkout_kind && mentor?.displayName,
      "Choose a payment target and a named faculty member.",
      400,
    )
    check(
      startTime > new Date() &&
        startTime < endTime &&
        new Date(startTime.getTime() + 19800000).toISOString().slice(0, 10) === p.next_batch_date,
      "Match the listed batch date in IST and select a future start.",
      400,
    )
    check(
      (!p.seat_limit || p.seat_limit === capacity) && (p.tuition_slot !== "builder" || capacity <= 20),
      "Match the published seat limit.",
      400,
    )
    const slug = p.checkout_kind === "workshop" ? p.checkout_slug : "batch-" + p.id
    const data = {
      title: p.title,
      description: p.short_summary,
      hostId: mentor.id,
      hostName: mentor.displayName,
      capacity,
      startTime,
      endTime,
      meetingUrl,
      status: "PUBLISHED" as const,
      isOnline: true,
      eventType: "WORKSHOP" as const,
      courseSlug: p.checkout_kind === "course" ? p.checkout_slug : null,
      programSlug: p.checkout_kind === "program" ? p.checkout_slug : null,
    }
    return prisma.$transaction(
      async (tx) => {
        check(
          !(await tx.eventRegistration.count({
            where: { event: { slug }, status: { in: ["REGISTERED", "ATTENDED"] } },
          })),
          "A booked batch cannot be replaced.",
          409,
        )
        if (p.courseId) {
          const key = { courseId: p.courseId, userId: mentor.id }
          await tx.facultyCourseAssignment.upsert({
            where: { userId_courseId: key },
            update: {},
            create: key,
          })
        }
        return tx.event.upsert({
          where: { slug },
          update: data,
          create: { slug, ...data },
          select: { id: true },
        })
      },
      { isolationLevel: "Serializable" },
    )
  }),
)
