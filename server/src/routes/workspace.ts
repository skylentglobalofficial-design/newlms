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
const session = { title: true, slug: true, startTime: true, endTime: true, hostName: true } as const

workspaceRouter.get(
  "/student",
  requireRoles("student", "superadmin"),
  async (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.user.id
    const now = new Date()
    const [batch, next, reviews, interview, booking, eligible, practice] = await Promise.all([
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
    ])
    res.json({
      data: {
        batch,
        next,
        reviews: reviews.map(({ node, ...review }) => ({
          ...review,
          node: { title: node.title, module: node.module, id: node.sourceId ?? "l" + (node.order + 1) },
        })),
        interview,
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
    const [cohorts, sessions] = await Promise.all([
      prisma.course.findMany({
        where: { facultyAssignments: { some: { userId } }, enrollments: { some: { status: "active" } } },
        select: {
          title: true,
          slug: true,
          _count: { select: { enrollments: { where: { status: "active" } } } },
        },
        orderBy: { title: "asc" },
      }),
      prisma.event.findMany({
        where: { hostId: userId, status: "PUBLISHED", endTime: { gte: new Date() } },
        orderBy: { startTime: "asc" },
        take: 6,
        select: session,
      }),
    ])
    res.json({
      data: {
        cohorts: cohorts.map((c) => ({ title: c.title, slug: c.slug, learners: c._count.enrollments })),
        sessions,
      },
    })
  },
)

// Aggregate operational counts only. Payment credentials, individual payments
// and enquiry details remain behind the existing operator routes.
workspaceRouter.get("/operations", requireRoles("admin", "superadmin"), async (_req, res) => {
  const [gateway, receipts, leads, programmes, events, students, cohorts] = await Promise.all([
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
        checkout_slug: true,
        next_batch_date: true,
        fee_inr: true,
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
    prisma.user.count({
      where: { roles: { some: { role: { name: "STUDENT" } } }, enrollments: { some: { status: "active" } } },
    }),
    prisma.course.count({
      where: {
        enrollments: { some: { status: "active", user: { roles: { some: { role: { name: "STUDENT" } } } } } },
      },
    }),
  ])
  const batches = programmes.map((p) => {
    const offer = FOUNDING_OFFERS.find((o) => o.slug === p.checkout_slug)
    const event = events.find((e) => e.slug === offer?.slug)
    const batchReady = !!(
      offer &&
      event &&
      p.status === "published" &&
      p.fee_inr === offer.fee &&
      foundingBatchReady(offer, event) &&
      p.next_batch_date === new Date(event.startTime.getTime() + 19800000).toISOString().slice(0, 10) &&
      (p.seat_limit === null || event.capacity === p.seat_limit)
    )
    return {
      title: p.title,
      slot: p.tuition_slot,
      fee: p.fee_inr,
      date: p.next_batch_date,
      capacity: event?.capacity ?? p.seat_limit,
      filled: event ? event._count.registrations : null,
      flag: offer ? process.env[offer.flag] === "1" : null,
      batchReady,
      ready: gateway.ready && batchReady,
    }
  })
  res.json({
    data: {
      students,
      cohorts,
      gateway,
      payu: gateway.checks.configuration ? await livePayuReceipts() : null,
      batches,
      verified: receipts._sum.eligibleNetRupees ?? 0,
      transactions: receipts._count,
      pipeline: Object.fromEntries(leads.map((row) => [row.status, row._count._all])),
    },
  })
})
