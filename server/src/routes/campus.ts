import { Router } from "express"
import { z } from "zod"
import { prisma } from "../lib/prisma.js"
import {
  requireAuth,
  requireCsrf,
  type AuthenticatedRequest,
} from "../lib/auth.js"
import { requireRoles } from "../lib/roles.js"
import { attemptHistory, campusOutcome } from "../lib/campus-work.js"

export const campusRouter = Router()
campusRouter.use(requireAuth)
const uuid = z.string().uuid()
const collegeAccess = requireRoles("college", "superadmin")
const membership = (collegeId: string, userId: string) =>
  prisma.collegeMembership.findFirst({
    where: { collegeId, userId, participantOnly: false },
  })

campusRouter.post(
  "/members",
  collegeAccess,
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const parsed = z
      .object({
        collegeId: uuid,
        email: z.string().email().max(254),
        role: z.enum(["FACULTY", "STUDENT"]),
      })
      .safeParse(req.body)
    if (!parsed.success)
      return res
        .status(400)
        .json({ error: "Choose a role and a valid account email." })
    const { collegeId, role } = parsed.data
    if (!(await membership(collegeId, req.auth!.user.id)))
      return res.sendStatus(403)
    const person = await prisma.user.findFirst({
      where: {
        email: parsed.data.email.toLowerCase(),
        roles: {
          some: { role: { name: role } },
          every: { role: { name: role } },
        },
      },
      select: { id: true },
    })
    if (!person)
      return res
        .status(422)
        .json({
          error: "An existing Skylent account with that role is required.",
        })
    await prisma.$transaction(async (tx) => {
      const added = await tx.collegeMembership.createMany({
        data: [{ collegeId, userId: person.id, participantOnly: true }],
        skipDuplicates: true,
      })
      if (added.count)
        await tx.adminAuditLog.create({
          data: {
            actorId: req.auth!.user.id,
            action: "campus_member_added",
            targetType: "College",
            targetId: collegeId,
            summary: "Added " + role + " account " + person.id,
          },
        })
    })
    res.json({ data: true })
  },
)

campusRouter.post(
  "/cohorts",
  collegeAccess,
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const parsed = z
      .object({
        collegeId: uuid,
        name: z.string().trim().min(2).max(120),
        facultyId: uuid,
        studentIds: z.array(uuid).min(1).max(300),
      })
      .safeParse(req.body)
    if (!parsed.success)
      return res
        .status(400)
        .json({ error: "Choose a cohort name, faculty member and learners." })
    const { collegeId, name, facultyId } = parsed.data
    const studentIds = [...new Set(parsed.data.studentIds)]
    if (!(await membership(collegeId, req.auth!.user.id)))
      return res.sendStatus(403)
    const members = await prisma.collegeMembership.findMany({
      where: { collegeId, userId: { in: [...studentIds, facultyId] } },
      include: { user: { select: { roles: { include: { role: true } } } } },
    })
    const eligible = (id: string, role: string) =>
      members.some(
        (m) =>
          m.userId === id && m.user.roles.some((r) => r.role.name === role),
      )
    if (
      studentIds.includes(facultyId) ||
      !eligible(facultyId, "FACULTY") ||
      !studentIds.every((id) => eligible(id, "STUDENT"))
    )
      return res
        .status(400)
        .json({
          error: "Choose learners and a reviewer from this college’s roster.",
        })
    try {
      const cohort = await prisma.$transaction(async (tx) => {
        const row = await tx.campusCohort.create({
          data: { collegeId, name, facultyId },
        })
        await tx.campusWork.createMany({
          data: studentIds.map((studentId) => ({
            collegeId,
            cohortId: row.id,
            studentId,
          })),
        })
        await tx.adminAuditLog.create({
          data: {
            actorId: req.auth!.user.id,
            action: "campus_assign",
            targetType: "CampusCohort",
            targetId: row.id,
            summary:
              "Assigned Northwind SQL to " + studentIds.length + " learners.",
          },
        })
        return row
      })
      res.status(201).json({ data: cohort.id })
    } catch (err) {
      if ((err as { code?: string }).code === "P2002")
        return res
          .status(409)
          .json({ error: "This cohort name already exists." })
      throw err
    }
  },
)

campusRouter.get(
  "/work",
  requireRoles("student", "faculty"),
  async (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.user.id
    const isFaculty = req.auth!.roles.some((r) => r.name === "FACULTY")
    const data = await prisma.campusWork.findMany({
      where: isFaculty
        ? { cohort: { facultyId: userId } }
        : { studentId: userId },
      include: {
        cohort: {
          select: {
            name: true,
            faculty: { select: { college: { select: { name: true } } } },
          },
        },
        student: { select: { user: { select: { displayName: true } } } },
        attempts: attemptHistory,
      },
      orderBy: [{ cohort: { createdAt: "desc" } }, { id: "asc" }],
    })
    res.json({
      data: data.map((w) => ({
        id: w.id,
        cohort: w.cohort.name,
        college: w.cohort.faculty.college.name,
        learner: w.student.user.displayName,
        outcome: campusOutcome(w.attempts[0]),
        attempts: w.attempts,
      })),
    })
  },
)

campusRouter.post(
  "/work/:id/submit",
  requireRoles("student"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const parsed = z
      .object({
        sql: z.string().trim().min(1).max(12000),
        reasoning: z.string().trim().min(1).max(2000),
        number: z.number().int().positive(),
      })
      .safeParse(req.body)
    if (!uuid.safeParse(req.params.id).success || !parsed.success)
      return res.status(400).json({ error: "Enter your query and reasoning." })
    const work = await prisma.campusWork.findFirst({
      where: { id: String(req.params.id), studentId: req.auth!.user.id },
      include: { attempts: { ...attemptHistory, take: 1 } },
    })
    if (!work) return res.sendStatus(404)
    const last = work.attempts[0]
    if (
      parsed.data.number !== (last?.number ?? 0) + 1 ||
      (last && campusOutcome(last) !== "reattempt")
    )
      return res
        .status(409)
        .json({ error: "This attempt has changed. Reload your work." })
    try {
      const row = await prisma.campusAttempt.create({
        data: { workId: work.id, ...parsed.data },
      })
      res.status(201).json({ data: row.id })
    } catch (err) {
      if ((err as { code?: string }).code === "P2002")
        return res
          .status(409)
          .json({ error: "Attempt already submitted. Reload your work." })
      throw err
    }
  },
)

campusRouter.post(
  "/attempts/:id/review",
  requireRoles("faculty"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const score = z.number().int().min(0).max(3)
    const parsed = z
      .object({
        accuracy: score,
        interpretation: score,
        feedback: z.string().trim().min(1).max(2000),
      })
      .safeParse(req.body)
    if (!uuid.safeParse(req.params.id).success || !parsed.success)
      return res
        .status(400)
        .json({ error: "Enter both rubric scores and feedback." })
    const update = await prisma.campusAttempt.updateMany({
      where: {
        id: String(req.params.id),
        reviewedAt: null,
        work: { cohort: { facultyId: req.auth!.user.id } },
      },
      data: { ...parsed.data, reviewedAt: new Date() },
    })
    if (!update.count)
      return res
        .status(404)
        .json({ error: "This attempt is unavailable for review." })
    res.json({ data: true })
  },
)
