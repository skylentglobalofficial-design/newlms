import { settings } from "../lib/portal-settings.js"
import { pullRequestLink } from "../lib/review-link.js"
import { interviewRouter, studentBooking } from "./mock-interviews.js"
import { Router } from "express"
import { requireAuth, type AuthenticatedRequest } from "../lib/auth.js"
import { requireRoles } from "../lib/roles.js"
import { prisma } from "../lib/prisma.js"
import { FOUNDING_OFFERS, foundingBatchReady } from "../lib/founding-offers.js"
import { gatewayReadiness, livePayuReceipts } from "./payments.js"

export const workspaceRouter = Router()
workspaceRouter.use(requireAuth, (_req, res, next) => {
  res.set("Cache-Control", "private, no-store")
  next()
})
workspaceRouter.use("/interviews", interviewRouter)
// Keep the student tier label aligned with the flagship course list in payments.ts.
const careerCourseSlugs = ["full-stack-web", "data-science-ai", "generative-ai"]
const session = { title: true, slug: true, startTime: true, endTime: true, hostName: true } as const

workspaceRouter.get(
  "/student",
  requireRoles("student", "superadmin"),
  async (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.user.id
    const now = new Date()
    const [batch, next, reviews, interview, booking, eligible, practice, career, listings, confirmed, seat] = await Promise.all([
      prisma.event.findFirst({
        where: {
          status: "PUBLISHED",
          eventType: "WORKSHOP",
          endTime: { gt: now },
          registrations: { some: { userId, status: { in: ["REGISTERED", "ATTENDED"] } } },
        },
        orderBy: { startTime: "asc" },
        select: session,
      }),
      prisma.event.findFirst({
        where: {
          status: "PUBLISHED",
          eventType: { in: ["WORKSHOP", "LIVE_SESSION"] },
          endTime: { gt: now },
          registrations: { some: { userId, status: { in: ["REGISTERED", "ATTENDED"] } } },
        },
        orderBy: { startTime: "asc" },
        select: session,
      }),
      prisma.assignmentProgress.findMany({
        where: { userId, status: { in: ["submitted", "graded"] } },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          status: true,
          feedback: true,
          responseText: true,
          node: {
            select: {
              sourceId: true,
              order: true,
              title: true,
              module: { select: { course: { select: { slug: true } } } },
            },
          },
        },
      }),
      prisma.interviewRound.findFirst({
        where: {
          userId,
          user: { careerOsAccess: { isNot: null } },
          title: { contains: "mock", mode: "insensitive" },
          status: "SCHEDULED",
          scheduledAt: { gte: now },
        },
        orderBy: { scheduledAt: "asc" },
        select: { scheduledAt: true, title: true },
      }),
      studentBooking(userId),
      prisma.user.count({
        where: {
          id: userId,
          OR: [{ enrollments: { some: { status: "active" } } }, { careerOsAccess: { isNot: null } }],
        },
      }),
      prisma.labWork.findFirst({ where: { userId }, select: { id: true } }),
      prisma.userEnrollment.findFirst({
        where: { userId, status: "active", OR: [
          { program: { OR: [{ programType: "PROFESSIONAL" }, { slug: "data-analytics-pro" }] } },
          { course: { slug: { in: careerCourseSlugs } } },
        ] },
        select: { id: true },
      }),
      prisma.publicProgramme.findMany({
        where: { status: "published", tuition_slot: { in: ["workshop", "builder", "full"] } },
        select: { title: true, tuition_slot: true, fee_inr: true, price_inr: true, checkout_slug: true },
        orderBy: { fee_inr: "asc" },
      }),
      prisma.mockBooking.findFirst({
        where: { userId, status: "confirmed", requested: { gte: now } },
        orderBy: { requested: "asc" }, select: { requested: true },
      }),
      prisma.cohortSeat.findFirst({
        where: { userId, cohort: { archived: false } },
        orderBy: { createdAt: "desc" }, select: { cohort: { select: { title: true } } },
      }),
    ])
    const tiers = listings.map(({ price_inr, ...row }) => ({ ...row, fee_inr: price_inr ?? row.fee_inr }))
    const activeTier = (batch && tiers.find(t => t.checkout_slug === batch.slug)) ||
      (career && tiers.find(t => t.tuition_slot === "full")) || null
    res.json({
      data: {
        batch: batch ?? seat?.cohort ?? null,
        activeTier,
        tiers,
        next,
        reviews: reviews.map(({ node, responseText, ...review }) => ({
          ...review,
          pullRequest: pullRequestLink(responseText),
          node: { title: node.title, module: node.module, id: node.sourceId ?? "l" + (node.order + 1) },
        })),
        interview: confirmed && (!interview?.scheduledAt || confirmed.requested < interview.scheduledAt)
          ? { title: "Mock interview", scheduledAt: confirmed.requested } : interview,
        booking,
        eligible: !!eligible,
        practiced: !!practice,
      },
    })
  },
)

workspaceRouter.get(
  "/mentor",
  requireRoles("faculty", "superadmin"),
  async (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.user.id
    const [cohorts, sessions, groups] = await Promise.all([
      prisma.course.findMany({
        where: { facultyAssignments: { some: { userId } } },
        select: {
          title: true,
          slug: true,
          id: true,
          programCourses: { select: { programId: true } },
        },
        orderBy: { title: "asc" },
      }),
      prisma.event.findMany({
        where: { hostId: userId, status: "PUBLISHED", endTime: { gte: new Date() } },
        orderBy: { startTime: "asc" },
        take: 6,
        select: session,
      }),
      prisma.teachingCohort.findMany({
        where: { mentorId: userId, archived: false },
        orderBy: { createdAt: "desc" },
        select: { title: true, code: true, seats: { select: { user: { select: { displayName: true } } } } },
      }),
    ])
    // Limit the roster to assigned courses, including learners enrolled through a programme.
    // Return display names only. Never send the full directory to a mentor.
    const enrolments = cohorts.length ? await prisma.userEnrollment.findMany({
      where: {
        status: "active",
        user: { roles: { some: { role: { name: "STUDENT" } } } },
        OR: [
          { courseId: { in: cohorts.map(c => c.id) } },
          { programId: { in: cohorts.flatMap(c => c.programCourses.map(p => p.programId)) } },
        ],
      },
      select: { userId: true, courseId: true, programId: true, user: { select: { displayName: true } } },
    }) : []
    res.json({
      data: {
        groups: groups.map(group => ({
          title: group.title, slug: group.code, learners: group.seats.length,
          roster: group.seats.map(seat => seat.user.displayName?.trim() || "Learner").sort(),
        })),
        cohorts: cohorts.map((c) => {
          const programs = new Set(c.programCourses.map(p => p.programId))
          const names = new Map<string, string>()
          for (const row of enrolments) {
            if (row.courseId === c.id || (row.programId && programs.has(row.programId)))
              names.set(row.userId, row.user.displayName?.trim() || "Learner")
          }
          return { title: c.title, slug: c.slug, learners: names.size, roster: Array.from(names.values()).sort() }
        }),
        sessions,
      },
    })
  },
)

// Aggregate operational counts only. Payment credentials, individual payments
// and enquiry details remain behind the existing operator routes.
workspaceRouter.get("/operations", requireRoles("admin", "superadmin"), async (_req, res) => {
  const [gateway, receipts, leads, programmes, events, enrolled, active, pending, students, cohorts] = await Promise.all([
    gatewayReadiness(),
    prisma.verifiedPayment.aggregate({
      where: { status: "succeeded" },
      _sum: { eligibleNetRupees: true },
      _count: true,
    }),
    prisma.skylentEnquiry.groupBy({ by: ["status"], where: { kind: "institution" }, _count: { _all: true } }),
    prisma.publicProgramme.findMany({
      where: { tuition_slot: { in: ["workshop", "builder", "full"] } },
      orderBy: { fee_inr: "asc" },
      select: {
        slug: true,
        title: true,
        tuition_slot: true,
        checkout_slug: true, checkout_enabled:true,
        next_batch_date: true,
        fee_inr: true, price_inr:true,
        seat_limit: true,
        status: true,
      },
    }),
    prisma.event.findMany({
      where: { slug: { in: FOUNDING_OFFERS.map((o) => o.slug) } },
      select: {
        ...session,
        capacity: true,
        status: true,
        description: true,
        isOnline: true,
        location: true,
        _count: { select: { registrations: { where: { status: "REGISTERED" } } } },
      },
    }),
    prisma.userEnrollment.count({where:{status:"active"}}),
    prisma.teachingCohort.count({where:{archived:false}}),
    prisma.skylentEnquiry.count({where:{kind:"institution",approvedAt:null}}),
    prisma.user.count({
      where: { roles: { some: { role: { name: "STUDENT" } } }, enrollments: { some: { status: "active" } } },
    }),
    prisma.course.count({
      where: {
        enrollments: { some: { status: "active", user: { roles: { some: { role: { name: "STUDENT" } } } } } },
      },
    }),
  ])
  const config = await settings()
  const batches = programmes.map((p) => {
    const offer = FOUNDING_OFFERS.find((o) => o.slug === p.checkout_slug)
    const event = events.find((e) => e.slug === offer?.slug)
    const batchReady = !!(
      offer &&
      event &&
      p.status === "published" &&
      p.checkout_enabled &&
      foundingBatchReady(offer, event) &&
      p.next_batch_date === new Date(event.startTime.getTime() + 19800000).toISOString().slice(0, 10) &&
      (p.seat_limit === null || event.capacity === p.seat_limit)
    )
    const missing: string[] = []
    if (offer && !event) missing.push("Schedule a batch")
    if (offer && event) {
      if (!event.hostName?.trim()) missing.push("Confirm the mentor")
      if (!event.capacity || event.capacity <= event._count.registrations) missing.push("Check available seats")
      if ((p.seat_limit !== null && p.seat_limit !== event.capacity) || (offer.key === "deployment" && (event.capacity ?? 0) > 20)) missing.push("Match the seat limit")
      if (event.startTime <= new Date() || event.endTime <= event.startTime ||
          p.next_batch_date !== new Date(event.startTime.getTime()+19800000).toISOString().slice(0,10)) missing.push("Check session dates")
      if (!event.description.trim() || !event.isOnline) missing.push("Complete the online session details")
      if (p.status !== "published" || (p.price_inr ?? p.fee_inr) <= 0) missing.push("Check the listing and fee")
      if (!p.checkout_enabled) missing.push("Enable listing checkout")
      if (event.status !== "PUBLISHED") missing.push("Publish the batch")
    }
    return {
      missing,
      startTime: event?.startTime ?? null,
      endTime: event?.endTime ?? null,
      title: p.title,
      slot: p.tuition_slot,
      fee: p.price_inr??p.fee_inr,
      date: p.next_batch_date,
      capacity: event?.capacity ?? p.seat_limit,
      filled: event ? event._count.registrations : null,
      flag: offer ? (offer.key==="applied"?config.workshop:config.sprint) : null,
      batchReady,
      ready: gateway.ready && batchReady,
    }
  })
  res.json({
    data: {
      students,
      cohorts,
      gateway,
      enrolled,active,pending,
      payu: gateway.checks.configuration ? await livePayuReceipts() : null,
      batches,
      verified: receipts._sum.eligibleNetRupees ?? 0,
      transactions: receipts._count,
      pipeline: Object.fromEntries(leads.map((row) => [row.status, row._count._all])),
    },
  })
})
