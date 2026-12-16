import { Router } from "express"
import { z } from "zod"
import { requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import { requireRoles } from "../lib/roles.js"
import { prisma } from "../lib/prisma.js"

// Use the scheduling fields already present on career support tasks. Only the
// operator can confirm a task. Editing the support ticket cannot confirm a slot.
export const interviewRouter = Router()
const title = "Mock interview"
const current = () => ({
  title,
  OR: [
    { status: "PENDING" as const, dueAt: { gt: new Date() } },
    // A confirmed link must still work when the interview starts.
    { status: "IN_PROGRESS" as const, dueAt: { gt: new Date(Date.now() - 2 * 60 * 60 * 1000) } },
  ],
  request: { type: "INTERVIEW_PREP" as const },
})
export async function studentBooking(userId: string) {
  return prisma.careerSupportTask.findFirst({
    where: { ...current(), request: { userId, type: "INTERVIEW_PREP" } },
    orderBy: { dueAt: "asc" },
    select: { id: true, status: true, dueAt: true, description: true },
  })
}
const learner = requireRoles("student", "superadmin")
const operator = requireRoles("superadmin")
interviewRouter.post("/", learner, requireCsrf, async (req: AuthenticatedRequest, res) => {
  const input = z.object({ requested: z.string().datetime() }).safeParse(req.body)
  if (!input.success) return res.status(400).json({ error: "Select a date and time." })
  const dueAt = new Date(input.data.requested)
  if (dueAt.getTime() <= Date.now()) return res.status(400).json({ error: "Choose a time in the future." })
  const userId = req.auth!.user.id
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`
    const member = await tx.user.findFirst({
      where: {
        id: userId,
        OR: [{ enrollments: { some: { status: "active" } } }, { careerOsAccess: { isNot: null } }],
      },
      select: { id: true },
    })
    if (!member) return false
    const existing = await tx.careerSupportTask.findFirst({
      where: { ...current(), request: { userId, type: "INTERVIEW_PREP" } },
      select: { id: true },
    })
    if (existing) return false
    await tx.careerSupportRequest.create({
      data: {
        userId,
        type: "INTERVIEW_PREP",
        subject: title,
        description: "Please check my plan and confirm my preferred interview time.",
        tasks: { create: { title, dueAt } },
      },
    })
    return true
  })
  if (!result)
    return res
      .status(409)
      .json({ error: "Check your current booking and course access before requesting a slot." })
  res.status(201).json({ data: { requested: true } })
})

interviewRouter.get("/", operator, async (_req, res) => {
  const tasks = await prisma.careerSupportTask.findMany({
    where: current(),
    orderBy: { dueAt: "asc" },
    select: {
      id: true,
      dueAt: true,
      status: true,
      request: { select: { user: { select: { displayName: true, email: true } } } },
    },
  })
  res.json({ data: tasks.map(({ request, ...slot }) => ({ ...slot, ...request.user })) })
})

interviewRouter.post("/:id/cancel", learner, requireCsrf, async (req: AuthenticatedRequest, res) => {
  const parsed = z.string().uuid().safeParse(req.params.id)
  if (!parsed.success) return res.status(400).json({ error: "Invalid interview." })
  const result = await prisma.$transaction(async (tx) => {
    const [task] = await tx.careerSupportTask.updateManyAndReturn({
      where: {
        ...current(),
        id: parsed.data,
        request: { userId: req.auth!.user.id, type: "INTERVIEW_PREP" },
      },
      data: { status: "CANCELLED", description: null },
      select: { requestId: true },
    })
    if (!task) return false
    await tx.careerSupportRequest.update({
      where: { id: task.requestId },
      data: { status: "CLOSED", description: "Cancelled by the learner." },
    })
    return true
  })
  if (!result) return res.status(409).json({ error: "The booking changed. Refresh your schedule." })
  res.json({ data: { cancelled: true } })
})

interviewRouter.post("/:id/decision", operator, requireCsrf, async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.id)
  const decision = z
    .discriminatedUnion("action", [
      z.object({ action: z.literal("decline") }),
      z.object({
        action: z.literal("confirm"),
        url: z
          .string()
          .max(500)
          .url()
          .refine((v) => new URL(v).protocol === "https:"),
      }),
    ])
    .safeParse(req.body)
  if (!id.success || !decision.success) return res.status(400).json({ error: "Enter a secure meeting link." })
  const data = decision.data
  const updated = await prisma.$transaction(async (tx) => {
    const [task] = await tx.careerSupportTask.updateManyAndReturn({
      where: { ...current(), id: id.data, status: "PENDING" },
      data:
        data.action === "confirm"
          ? { status: "IN_PROGRESS", description: data.url }
          : { status: "CANCELLED" },
      select: { requestId: true },
    })
    if (!task) return false
    await tx.careerSupportRequest.update({
      where: { id: task.requestId },
      data:
        data.action === "confirm"
          ? {
              status: "IN_PROGRESS",
              description: "Confirmed. Your meeting link is on your student dashboard.",
            }
          : { status: "CLOSED", description: "This time is unavailable. Please request another slot." },
    })
    return true
  })
  if (!updated) return res.status(409).json({ error: "This request has changed. Refresh the list." })
  res.json({ data: { saved: true } })
})
