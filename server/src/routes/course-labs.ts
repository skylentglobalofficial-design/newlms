import { Router } from "express"
import { z } from "zod"
import type { Prisma } from "@prisma/client"
import { prisma } from "../lib/prisma.js"
import { requireAuth, requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import {
  findCourseBySlug,
  getActiveCourseEnrollment,
  getProgramEnrollmentForCourse,
  loadLessonStates,
  syncCertificateState,
} from "../lib/lms.js"

export const courseLabs = Router()
const modeFilter = { OR: [{ sourceId: { startsWith: "lab-" } }, { sourceId: { startsWith: "lck-" } }] }
const active = "skylab.active",
  done = "skylab.submitted",
  practice = "skylab.practice"
const timeoutMs = 90_000
const input = z.strictObject({
  action: z.enum(["start", "save", "complete", "LOCK_EXIT", "MANUAL_SUBMIT"]),
  session: z.uuid(),
  revision: z.int().nonnegative(),
  text: z.string().max(10000).optional(),
})
type Tx = Prisma.TransactionClient
const stateSchema = z.object({ session: z.string(), revision: z.number(), submittedReason: z.string().nullable() })
async function lock(tx: Tx, enrollmentId: string, nodeId: string) {
  const key = "skylent-assignment:" + enrollmentId + ":" + nodeId
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))::text AS locked`
}

async function finish(
  tx: Tx,
  id: string,
  enrollmentId: string,
  nodeId: string,
  text: string,
  submittedReason: "LOCK_EXIT" | "MANUAL_SUBMIT",
  revision: number,
) {
  const now = new Date()
  const saved = await tx.assignmentProgress.update({
    where: { id },
    data: { status: "submitted", responseText: text, submittedAt: now },
  })
  await tx.labWork.update({
    where: { id },
    data: {
      operation: done,
      input: { text },
      result: { revision, submittedReason, submittedAt: now.toISOString() },
    },
  })
  await tx.lessonProgress.upsert({
    where: { enrollmentId_nodeId: { enrollmentId, nodeId } },
    create: { enrollmentId, nodeId, startedAt: now, lastAccessedAt: now, completedAt: now },
    update: { lastAccessedAt: now, completedAt: now },
  })
  return { submittedReason, submittedAt: saved.submittedAt, text }
}

// A process kill or lost connection can suppress all browser exit events. Expire
// abandoned attempts using the last acknowledged answer, even after a restart.
async function expireAttempts() {
  const cutoff = new Date(Date.now() - timeoutMs)
  const stale = await prisma.labWork.findMany({
    where: { labSlug: "course-practical", operation: active, updatedAt: { lt: cutoff } },
    take: 50,
    select: { id: true },
  })
  for (const { id } of stale) {
    const attempt = await prisma.assignmentProgress.findUnique({
      where: { id },
      select: { enrollmentId: true, nodeId: true, node: { select: { module: { select: { courseId: true } } } } },
    })
    if (!attempt) {
      await prisma.labWork.updateMany({ where: { id, operation: active }, data: { operation: "skylab.archived" } })
      continue
    }
    const { enrollmentId, nodeId } = attempt
    const committed = await prisma.$transaction(async (tx) => {
      await lock(tx, enrollmentId, nodeId)
      const work = await tx.labWork.findFirst({ where: { id, operation: active, updatedAt: { lt: cutoff } } })
      const row = await tx.assignmentProgress.findUnique({ where: { id } })
      if (!work || row?.status !== "in_progress") return false
      await finish(
        tx,
        id,
        enrollmentId,
        nodeId,
        row.responseText ?? "",
        "LOCK_EXIT",
        stateSchema.parse(work.result).revision,
      )
      return true
    })
    if (committed) await syncCertificateState(enrollmentId, attempt.node.module.courseId ?? undefined)
  }
}
let sweeping = false
export function watchCourseLabs() {
  setInterval(async () => {
    if (sweeping) return
    sweeping = true
    try {
      await expireAttempts()
    } catch (error) {
      console.warn("SkyLab expiry check unavailable", error instanceof Error ? error.name : "unknown")
    } finally {
      sweeping = false
    }
  }, 30_000).unref()
}

courseLabs.get("/", requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.auth!.user.id
  const enrolled = { userId, status: { in: ["active", "completed"] } } satisfies Prisma.UserEnrollmentWhereInput
  const courses = await prisma.course.findMany({
    where: {
      OR: [
        { enrollments: { some: enrolled } },
        { programCourses: { some: { program: { enrollments: { some: enrolled } } } } },
      ],
      curriculum: { some: { nodes: { some: modeFilter } } },
    },
    select: { slug: true, title: true },
    orderBy: { title: "asc" },
  })
  const data = []
  for (const entry of courses) {
    const course = await findCourseBySlug(entry.slug)
    if (!course) continue
    const enrollment =
      (await getActiveCourseEnrollment(userId, course.id)) ??
      (await getProgramEnrollmentForCourse(userId, course.id))
    if (!enrollment) continue
    const states = await loadLessonStates(enrollment, course)
    const rows = await prisma.assignmentProgress.findMany({
      where: { enrollmentId: enrollment.id, userId, node: { sourceId: { startsWith: "lck-" } } },
      select: {
        id: true,
        nodeId: true,
        status: true,
        submittedAt: true,
        responseText: true,
        grade: true,
        feedback: true,
      },
    })
    const audits = await prisma.labWork.findMany({
      where: { userId, id: { in: rows.map((r) => r.id) }, operation: done },
      select: { id: true, result: true },
    })
    for (const module of course.curriculum)
      for (const node of module.nodes) {
        const key = node.sourceId ?? ""
        if (!/^(lab|lck)-/.test(key)) continue
        const row = rows.find((r) => r.nodeId === node.id)
        const audit = audits.find((r) => r.id === row?.id)?.result as { submittedReason?: string } | undefined
        data.push({
          id: node.id,
          key,
          courseSlug: entry.slug,
          courseTitle: entry.title,
          title: node.title,
          isLockedAssignment: key.startsWith("lck-"),
          blocked: Boolean(states[key]?.locked),
          complete: Boolean(states[key]?.complete),
          started: row?.status === "in_progress",
          submittedAt: row?.submittedAt,
          submittedReason: audit?.submittedReason,
          response: row?.submittedAt ? row.responseText : null,
          grade: row?.grade,
          feedback: row?.feedback,
        })
      }
  }
  res.set("Cache-Control", "private, no-store").json({ data })
})

courseLabs.post("/:nodeId", requireAuth, requireCsrf, async (req: AuthenticatedRequest, res) => {
  const parsed = input.safeParse(req.body)
  if (!parsed.success || !z.uuid().safeParse(req.params.nodeId).success)
    return res.status(400).json({ error: "Invalid activity." })
  const { action, session, revision, text } = parsed.data
  const userId = req.auth!.user.id
  const node = await prisma.curriculumNode.findUnique({
    where: { id: String(req.params.nodeId) },
    include: { module: { select: { course: { select: { id: true, slug: true } } } } },
  })
  const entry = node?.module.course
  if (!entry || !node?.sourceId || !/^(lab|lck)-/.test(node.sourceId))
    return res.status(404).json({ error: "Activity unavailable." })
  const enrollment =
    (await getActiveCourseEnrollment(userId, entry.id)) ?? (await getProgramEnrollmentForCourse(userId, entry.id))
  if (!enrollment) return res.status(403).json({ error: "Enrol in this course to open its projects." })
  const graded = node.sourceId.startsWith("lck-")
  if (graded ? action === "complete" : action === "LOCK_EXIT" || action === "MANUAL_SUBMIT")
    return res.status(400).json({ error: "Invalid activity mode." })
  if (action === "start") {
    const course = await findCourseBySlug(entry.slug)
    if (!course || (await loadLessonStates(enrollment, course))[node.sourceId]?.locked)
      return res.status(403).json({ error: "Finish the previous lesson first." })
  }
  const enrollmentId = enrollment.id,
    nodeId = node.id
  const where = { enrollmentId_nodeId: { enrollmentId, nodeId } }
  const result = await prisma.$transaction(async (tx) => {
    await lock(tx, enrollmentId, nodeId)
    const now = new Date()
    const row = graded ? await tx.assignmentProgress.findUnique({ where }) : null
    if (row?.submittedAt || row?.status === "graded" || row?.status === "submitted")
      return { error: "This assignment is locked and submitted." }
    let id = row?.id
    if (graded && !row && action === "start") {
      const attempt = await tx.assignmentProgress.create({
        data: { nodeId, enrollmentId, userId, status: "in_progress" },
      })
      id = attempt.id
    }
    if (!graded) {
      const progress =
        action === "start"
          ? await tx.lessonProgress.upsert({
              where,
              create: { nodeId, enrollmentId, startedAt: now, lastAccessedAt: now },
              update: { lastAccessedAt: now },
            })
          : await tx.lessonProgress.findUnique({ where })
      id = progress?.id
    }
    if (!id) return { error: "Open the activity first." }
    let work = await tx.labWork.findUnique({ where: { id } })
    if (action === "start" && !work) {
      work = await tx.labWork.create({
        data: {
          id,
          userId,
          courseSlug: entry.slug,
          lessonKey: node.sourceId,
          labSlug: graded ? "course-practical" : "course-practice",
          operation: graded ? active : practice,
          dataset: "course",
          title: node.title,
          input: { text: null },
          result: { session, revision: 0, submittedReason: null },
        },
      })
    }
    if (!work || work.userId !== userId || work.operation !== (graded ? active : practice))
      return { error: "This attempt is closed." }
    const state = stateSchema.parse(work.result)
    if (graded && state.session !== session) return { error: "This assignment was started in another window." }
    if (action === "start") {
      if (!graded)
        await tx.labWork.update({
          where: { id },
          data: { result: { session, revision: 0, submittedReason: null } },
        })
      return {
        brief: node.summary,
        reference: node.referenceUrl,
        text: (work.input as { text: string | null }).text,
        revision: graded ? state.revision : 0,
      }
    }
    if (state.session !== session) return { error: "Reopen your project in this window." }
    const expired = graded && now.getTime() - work.updatedAt.getTime() > timeoutMs
    const answer =
      expired || revision < state.revision || text === undefined
        ? ((work.input as { text: string | null }).text ?? "")
        : text
    if (graded && (expired || action === "LOCK_EXIT" || action === "MANUAL_SUBMIT")) {
      return finish(
        tx,
        id,
        enrollmentId,
        nodeId,
        answer,
        expired ? "LOCK_EXIT" : action === "MANUAL_SUBMIT" ? "MANUAL_SUBMIT" : "LOCK_EXIT",
        Math.max(state.revision, revision),
      )
    }
    if (revision >= state.revision) {
      await tx.labWork.update({
        where: { id },
        data: { input: { text: answer }, result: { session, revision, submittedReason: null } },
      })
      if (graded) await tx.assignmentProgress.update({ where: { id }, data: { responseText: answer } })
    }
    if (action === "complete")
      await tx.lessonProgress.update({ where, data: { completedAt: now, lastAccessedAt: now } })
    return { revision: Math.max(revision, state.revision) }
  })
  if ("error" in result) return res.status(409).json(result)
  if (action === "complete" || "submittedAt" in result) await syncCertificateState(enrollmentId, entry.id)
  res.json({ data: result })
})
