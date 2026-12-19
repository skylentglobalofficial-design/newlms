import { pullRequestLink } from "../lib/review-link.js"
import { listFacultyDoubtTickets, resolveFacultyDoubtTicket, FACULTY_DOUBT_SLA_MINUTES } from "../lib/doubt-sla.js"
import crypto from "node:crypto"
import { Router } from "express"
import { z } from "zod"
import { AssignmentStatus, CurriculumNodeType } from "@prisma/client"
import { dashboardProgress } from "../lib/dashboard-progress.js"
import { prisma } from "../lib/prisma.js"
import { requireAuth, requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import { hasApiRole, requireRoles } from "../lib/roles.js"
import { capabilityAvailable, isDatabaseUnavailableError, isMissingSchemaError, readSchemaCapabilities, UNAVAILABLE_MESSAGES, unavailableBody } from "../lib/schema-capabilities.js"
import { decodeUpload, LESSON_MATERIAL_TYPES, uploadBodySchema } from "../lib/upload-payload.js"
import { deleteFile, generateStorageKey, uploadFile, StorageServiceError, isStorageConfigured } from "../lib/storage.js"
import { ensureCanonicalCourseCurriculumSynced } from "../lib/canonical-curriculum-sync.js"

export const facultyRouter = Router()
function lessonStorageReady() {
  return isStorageConfigured() && (process.env.NODE_ENV!=="production" ||
    (process.env.R2_IN_MEMORY_MODE!=="1" && process.env.R2_ENDPOINT_URL!=="memory://"))
}

const TEACHING_SCOPE_UNAVAILABLE =
  "Ask an administrator to assign your teaching courses."

async function facultyAssignedCourseIds(userId: string): Promise<string[] | null> {
  try {
    const rows = await prisma.facultyCourseAssignment.findMany({
      where: { userId },
      select: { courseId: true },
    })
    return rows.map((row) => row.courseId)
  } catch {
    return null
  }
}

async function facultyMayReadCourse(req: AuthenticatedRequest, courseId: string | null): Promise<boolean> {
  if (hasApiRole(req, "superadmin")) return true
  if (!courseId) return false
  if (!hasApiRole(req, "faculty")) return false
  const assigned = await facultyAssignedCourseIds(req.auth!.user.id)
  return Boolean(assigned?.includes(courseId))
}

function emptyFacultyDashboard() {
  return {
    programs: [],
    courses: [],
    submissions: [],
    pendingReviewCount: 0,
    curriculumSummary: [],
    teachingScopeAvailable: false,
    teachingScopeMessage: TEACHING_SCOPE_UNAVAILABLE,
    cohortAnalyticsAvailable: false,
  }
}

async function loadSuperadminFacultyDashboard() {
  const [programs, courses, submissions] = await Promise.all([
    prisma.program.findMany({
      orderBy: { name: "asc" },
      select: {
        slug: true,
        name: true,
        duration: true,
        format: true,
        programType: true,
      },
      take: 8,
    }),
    prisma.course.findMany({
      orderBy: { title: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        curriculum: {
          orderBy: { order: "asc" },
          select: {
            id: true,
            title: true,
            nodes: { orderBy: { order: "asc" }, select: { id: true, title: true, nodeType: true, summary: true, referenceUrl: true, lessonMaterials: { select: { id: true, fileName: true, mimeType: true, byteSize: true } } } },
          },
        },
      },
      take: 12,
    }),
    prisma.assignmentProgress.findMany({
      where: { status: "submitted" },
      orderBy: { submittedAt: "desc" },
      take: 20,
      select: {
        id: true,
        submittedAt: true,
        responseText: true,
        user: { select: { displayName: true, email: true } },
        node: { select: { title: true, sourceId: true } },
        enrollment: {
          select: {
            course: { select: { slug: true, title: true } },
            program: { select: { slug: true, name: true } },
          },
        },
        attachments: {
          select: { id: true },
        },
      },
    }),
  ])

  return {
    programs,
    courses: courses.map((course) => ({
      id: course.id,
      slug: course.slug,
      title: course.title,
      moduleCount: course.curriculum.length,
      lessonCount: course.curriculum.reduce((sum, mod) => sum + mod.nodes.length, 0),
      modules: course.curriculum.map((mod, idx) => ({
        id: mod.id,
        position: idx + 1,
        title: mod.title,
        lessonCount: mod.nodes.length,
        lectures: mod.nodes.map((n, nIdx) => ({
          id: n.id,
          position: nIdx + 1,
          title: n.title,
          nodeType: n.nodeType,
          summary: "summary" in n ? (n as { summary?: string | null }).summary ?? null : null,
          referenceUrl: "referenceUrl" in n ? (n as { referenceUrl?: string | null }).referenceUrl ?? null : null,
          materials: "lessonMaterials" in n ? (n as { lessonMaterials?: Array<{ id: string; fileName: string; mimeType: string; byteSize: number }> }).lessonMaterials ?? [] : [],
        })),
      })),
    })),
    submissions: submissions.map((row) => ({
      id: row.id,
      pullRequest: pullRequestLink(row.responseText),
      studentName: row.user.displayName ?? row.user.email,
      studentEmail: row.user.email,
      lessonTitle: row.node.title,
      lessonKey: row.node.sourceId,
      courseSlug: row.enrollment.course?.slug ?? null,
      courseTitle: row.enrollment.course?.title ?? null,
      programName: row.enrollment.program?.name ?? null,
      submittedAt: row.submittedAt?.toISOString() ?? null,
      attachmentCount: row.attachments.length,
    })),
    pendingReviewCount: submissions.length,
    curriculumSummary: courses.flatMap((course) =>
      course.curriculum.map((module) => ({
        label: module.title,
        detail: `${course.title} · ${module.nodes.length} lectures`,
        status: "current",
      })),
    ),
    teachingScopeAvailable: true,
    teachingScopeMessage: null,
    cohortAnalyticsAvailable: false,
  }
}

async function loadAssignedFacultyDashboard(userId: string) {
  const assigned = await facultyAssignedCourseIds(userId)
  if (!assigned || assigned.length === 0) return emptyFacultyDashboard()
  const courses = await prisma.course.findMany({
    where: { id: { in: assigned } },
    orderBy: { title: "asc" },
    select: {
      id: true,
      slug: true,
      title: true,
      curriculum: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          title: true,
          nodes: { orderBy: { order: "asc" }, select: { id: true, title: true, nodeType: true, moduleId: true, summary:true, referenceUrl:true, lessonMaterials:{ select:{id:true,fileName:true,mimeType:true,byteSize:true} } } },
        },
      },
    },
  })
  const submissions = await prisma.assignmentProgress.findMany({
    where: {
      status: "submitted",
      node: { module: { courseId: { in: assigned } } },
    },
    orderBy: { submittedAt: "desc" },
    take: 20,
    select: {
      id: true,
      submittedAt: true,
      responseText: true,
      user: { select: { displayName: true, email: true } },
      node: { select: { title: true, sourceId: true } },
      enrollment: {
        select: {
          course: { select: { slug: true, title: true } },
          program: { select: { slug: true, name: true } },
        },
      },
      attachments: { select: { id: true } },
    },
  })
  return {
    programs: [],
    courses: courses.map((course) => ({
      id: course.id,
      slug: course.slug,
      title: course.title,
      moduleCount: course.curriculum.length,
      lessonCount: course.curriculum.reduce((sum, mod) => sum + mod.nodes.length, 0),
      modules: course.curriculum.map((mod, idx) => ({
        id: mod.id,
        position: idx + 1,
        title: mod.title,
        lessonCount: mod.nodes.length,
        lectures: mod.nodes.map((n, nIdx) => ({
          id: n.id,
          position: nIdx + 1,
          title: n.title,
          nodeType: n.nodeType,
          summary: "summary" in n ? (n as { summary?: string | null }).summary ?? null : null,
          referenceUrl: "referenceUrl" in n ? (n as { referenceUrl?: string | null }).referenceUrl ?? null : null,
          materials: "lessonMaterials" in n ? (n as { lessonMaterials?: Array<{ id: string; fileName: string; mimeType: string; byteSize: number }> }).lessonMaterials ?? [] : [],
        })),
      })),
    })),
    submissions: submissions.map((row) => ({
      id: row.id,
      pullRequest: pullRequestLink(row.responseText),
      studentName: row.user.displayName ?? row.user.email,
      studentEmail: row.user.email,
      lessonTitle: row.node.title,
      lessonKey: row.node.sourceId,
      courseSlug: row.enrollment.course?.slug ?? null,
      courseTitle: row.enrollment.course?.title ?? null,
      programName: row.enrollment.program?.name ?? null,
      submittedAt: row.submittedAt?.toISOString() ?? null,
      attachmentCount: row.attachments.length,
    })),
    pendingReviewCount: submissions.length,
    curriculumSummary: courses.flatMap((course) =>
      course.curriculum.map((module) => ({
        label: module.title,
        detail: `${course.title} · ${module.nodes.length} lectures`,
        status: "current",
      })),
    ),
    teachingScopeAvailable: true,
    teachingScopeMessage: null,
    cohortAnalyticsAvailable: false,
  }
}

const progressQuery = z.strictObject({
  courseId: z.string().uuid().optional(),
  courseSlug: z.string().trim().min(1).max(120).optional(),
})

facultyRouter.get("/progress", requireAuth, requireRoles("faculty", "superadmin"), async (req: AuthenticatedRequest, res) => {
  const query = progressQuery.safeParse(req.query)
  if (!query.success) return res.status(400).json({ error: "Invalid course filter" })
  const { courseId, courseSlug } = query.data
  res.set("Cache-Control", "private, no-store")
  try {
    const assignments = await prisma.facultyCourseAssignment.findMany({
      where: {
        userId: req.auth!.user.id,
        ...(courseId ? { courseId } : {}),
        ...(courseSlug ? { course: { slug: courseSlug } } : {}),
      },
      select: { courseId: true },
    })
    if (!assignments.length) {
      if (courseId || courseSlug) return res.status(403).json({ error: "Course is outside your teaching assignments" })
      return res.json({ data: [] })
    }
    const progress = await dashboardProgress({ courseIds: assignments.map(row => row.courseId) })
    const data = progress.courses.map(({ userId, active, ...row }) => row)
    data.sort((a, b) => a.courseTitle.localeCompare(b.courseTitle) || a.learnerName.localeCompare(b.learnerName))
    res.json({ data })
  } catch {
    res.status(503).json({ error: "Learner progress is temporarily unavailable" })
  }
})

facultyRouter.get("/dashboard", requireAuth, requireRoles("faculty", "superadmin"), async (req: AuthenticatedRequest, res) => {
  try {
    await ensureCanonicalCourseCurriculumSynced()
    const data = hasApiRole(req, "superadmin")
      ? await loadSuperadminFacultyDashboard()
      : await loadAssignedFacultyDashboard(req.auth!.user.id)
    res.json({ data:{...data, fileStorageReady:lessonStorageReady()} })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Faculty dashboard is not available right now.", code: "unavailable" })
    }
    console.error("Failed to load faculty dashboard:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to load faculty dashboard" })
  }
})

const gradeSchema = z.union([
  z.object({ grade: z.number().int().min(0).max(100), submittedAt: z.string().datetime().optional(), feedback: z.string().max(10000).optional() }).strict(),
  z.object({ decision: z.enum(["Approved","Changes requested"]), feedback: z.string().trim().max(9900).optional(), submittedAt: z.string().datetime() }).strict()
])

const submissionIdSchema = z.object({
  submissionId: z.string().uuid(),
})

facultyRouter.get(
  "/submissions/:submissionId",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  async (req: AuthenticatedRequest, res) => {
    const parsed = submissionIdSchema.safeParse(req.params)
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid submission ID" })
    }

    try {
      const grading = (await readSchemaCapabilities()).assignmentGrading
      const submission = await prisma.assignmentProgress.findUnique({
        where: { id: parsed.data.submissionId },
        select: {
          id: true,
          status: true,
          responseText: true,
          submittedAt: true,
          ...(grading ? { grade: true, feedback: true, gradedAt: true } : {}),
          user: { select: { id: true, displayName: true, email: true } },
          node: {
            select: {
              id: true,
              title: true,
              sourceId: true,
              module: {
                select: {
                  title: true,
                  course: { select: { id: true, slug: true, title: true } },
                },
              },
            },
          },
          enrollment: {
            select: {
              course: { select: { slug: true, title: true } },
              program: { select: { slug: true, name: true } },
            },
          },
          attachments: {
            select: { id: true, fileName: true, mimeType: true, byteSize: true, storageProvider: true },
          },
        },
      })

      if (!submission) {
        return res.status(404).json({ error: "Submission not found" })
      }
      const courseId = submission.node.module.course?.id ?? null
      if (!(await facultyMayReadCourse(req, courseId))) {
        return res.status(403).json({ error: "This submission is outside your teaching assignment" })
      }

      const audit=submission.node.sourceId?.startsWith("lck-") ? await prisma.labWork.findFirst({
        where:{id:submission.id,operation:"skylab.submitted",userId:submission.user.id},select:{result:true}
      }):null
      res.json({
        data: {
          id: submission.id,
          submittedReason:(audit?.result as {submittedReason?:string}|null)?.submittedReason??null,
          status: submission.status,
          responseText: submission.responseText,
          pullRequest: pullRequestLink(submission.responseText),
          submittedAt: submission.submittedAt?.toISOString() ?? null,
          grade: "grade" in submission ? submission.grade : null,
          feedback: "feedback" in submission ? submission.feedback : null,
          gradedAt: "gradedAt" in submission && submission.gradedAt ? submission.gradedAt.toISOString() : null,
          student: {
            id: submission.user.id,
            name: submission.user.displayName ?? submission.user.email,
            email: submission.user.email,
          },
          lesson: {
            id: submission.node.id,
            title: submission.node.title,
            key: submission.node.sourceId,
            moduleTitle: submission.node.module.title,
          },
          course: submission.enrollment.course
            ? { slug: submission.enrollment.course.slug, title: submission.enrollment.course.title }
            : null,
          program: submission.enrollment.program
            ? { slug: submission.enrollment.program.slug, name: submission.enrollment.program.name }
            : null,
          attachments: submission.attachments,
        },
      })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json({ error: "Assignment grading is not available yet.", code: "unavailable" })
      }
      console.error("Failed to get submission:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to get submission" })
    }
  },
)

facultyRouter.post(
  "/submissions/:submissionId/grade",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const idParsed = submissionIdSchema.safeParse(req.params)
    const bodyParsed = gradeSchema.safeParse(req.body)
    if (!idParsed.success || !bodyParsed.success) {
      return res.status(400).json({
        error: "Validation failed",
        details: bodyParsed.success ? undefined : bodyParsed.error.flatten().fieldErrors,
      })
    }

    try {
      const grading = (await readSchemaCapabilities()).assignmentGrading
      if (!grading) {
        return res.status(503).json({ error: "Assignment grading is not available yet.", code: "unavailable" })
      }

      const submission = await prisma.assignmentProgress.findUnique({
        where: { id: idParsed.data.submissionId },
        select: { id: true, status: true, node: { select: { module: { select: { courseId: true } } } } },
      })

      if (!submission) {
        return res.status(404).json({ error: "Submission not found" })
      }
      if (!(await facultyMayReadCourse(req, submission.node.module.courseId))) {
        return res.status(403).json({ error: "This submission is outside your teaching assignment" })
      }

      if (submission.status !== AssignmentStatus.submitted && submission.status !== AssignmentStatus.graded) {
        return res.status(400).json({ error: "Only submitted assignments can be graded" })
      }

      const input = bodyParsed.data
      const decision = "decision" in input
      // Feedback without a numeric grade must never replace a newer submission or a grade.
      const [updated] = await prisma.assignmentProgress.updateManyAndReturn({
        where: { id: submission.id, ...(input.submittedAt ? {status:AssignmentStatus.submitted, submittedAt:new Date(input.submittedAt)}:{}) },
        data: {
          status: AssignmentStatus.graded,
          grade: decision ? null : input.grade,
          feedback: decision ? [input.decision, input.feedback].filter(Boolean).join(" · ") : input.feedback ?? null,
          gradedById: req.auth!.user.id,
          gradedAt: new Date(),
        },
        select: { id: true, status: true, grade: true, feedback: true, gradedAt: true },
      })
      if(!updated) return res.status(409).json({error:"The submission changed. Open it again before reviewing."})

      res.json({
        data: {
          id: updated.id,
          status: updated.status,
          grade: updated.grade,
          feedback: updated.feedback,
          gradedAt: updated.gradedAt?.toISOString() ?? null,
        },
      })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json({ error: "Assignment grading is not available yet.", code: "unavailable" })
      }
      console.error("Failed to grade submission:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to grade submission" })
    }
  },
)

facultyRouter.get(
  "/submissions",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  async (req: AuthenticatedRequest, res) => {
    const status = req.query.status as string | undefined
    const courseSlug = req.query.courseSlug as string | undefined
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20))
    const offset = Math.max(0, parseInt(req.query.offset as string) || 0)

    const where: Record<string, unknown> = {}
    if (status === "submitted") {
      where.status = AssignmentStatus.submitted
    } else if (status === "graded") {
      where.status = AssignmentStatus.graded
    } else {
      where.status = { in: [AssignmentStatus.submitted, AssignmentStatus.graded] }
    }

    if (courseSlug) {
      where.enrollment = { course: { slug: courseSlug } }
    }
    try {
      if (!hasApiRole(req, "superadmin")) {
        const assigned = await facultyAssignedCourseIds(req.auth!.user.id)
        if (!assigned || assigned.length === 0) {
          return res.json({ data: [], meta: { total: 0, limit, offset } })
        }
        where.node = { module: { courseId: { in: assigned } } }
      }
      const grading = (await readSchemaCapabilities()).assignmentGrading
      if (!grading && status === "graded") {
        return res.status(503).json({ error: "Assignment grading is not available yet.", code: "unavailable" })
      }
      if (!grading) {
        where.status = AssignmentStatus.submitted
      }
      const [submissions, total] = await Promise.all([
        prisma.assignmentProgress.findMany({
          where,
          orderBy: { submittedAt: "desc" },
          take: limit,
          skip: offset,
          select: {
            id: true,
            status: true,
            submittedAt: true,
            ...(grading ? { grade: true, gradedAt: true } : {}),
            user: { select: { displayName: true, email: true } },
            node: { select: { title: true, sourceId: true } },
            enrollment: {
              select: {
                course: { select: { slug: true, title: true } },
                program: { select: { slug: true, name: true } },
              },
            },
          },
        }),
        prisma.assignmentProgress.count({ where }),
      ])

      res.json({
        data: submissions.map((row) => ({
          id: row.id,
          status: row.status,
          studentName: row.user.displayName ?? row.user.email,
          studentEmail: row.user.email,
          lessonTitle: row.node.title,
          lessonKey: row.node.sourceId,
          courseSlug: row.enrollment.course?.slug ?? null,
          courseTitle: row.enrollment.course?.title ?? null,
          programName: row.enrollment.program?.name ?? null,
          submittedAt: row.submittedAt?.toISOString() ?? null,
          grade: "grade" in row ? row.grade : null,
          gradedAt: "gradedAt" in row && row.gradedAt ? row.gradedAt.toISOString() : null,
        })),
        meta: { total, limit, offset },
      })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json({ error: "Assignment grading is not available yet.", code: "unavailable" })
      }
      console.error("Failed to list submissions:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to list submissions" })
    }
  },
)

const facultyLectureSchema = z.object({
  moduleId: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  summary: z.string().trim().max(8000).optional(),
  referenceUrl: z.string().trim().max(500).optional(),
  nodeType: z.nativeEnum(CurriculumNodeType).default(CurriculumNodeType.NOTES),
})

facultyRouter.post(
  "/courses/:courseId/lectures",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const params = z.object({ courseId: z.string().uuid() }).safeParse(req.params)
    const body = facultyLectureSchema.safeParse(req.body)
    if (!params.success || !body.success) return res.status(400).json({ error: "Validation failed" })
    try {
      if (!(await facultyMayReadCourse(req, params.data.courseId))) {
        return res.status(403).json({ error: "This course is outside your teaching assignment" })
      }
      const module = await prisma.curriculumModule.findFirst({
        where: { id: body.data.moduleId, courseId: params.data.courseId },
        include: { nodes: { select: { id: true } } },
      })
      if (!module) return res.status(404).json({ error: "Module not found on this course" })
      if (body.data.nodeType === CurriculumNodeType.QUIZ) {
        return res.status(403).json({ error: "Teachers cannot configure quizzes from this action" })
      }
      if (!(await capabilityAvailable("curriculumNodeNotes"))) {
        return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.authoring))
      }
      const created = await prisma.curriculumNode.create({
        data: {
          moduleId: module.id,
          title: body.data.title,
          summary: body.data.summary ?? null,
          referenceUrl: body.data.referenceUrl ?? null,
          nodeType: body.data.nodeType,
          order: module.nodes.length,
          sourceId: `lec-${crypto.randomUUID()}`,
        },
      })
      res.status(201).json({
        data: { id: created.id, moduleId: module.id, title: created.title, nodeType: created.nodeType },
      })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.authoring))
      }
      console.error("Failed to create faculty lecture:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to create lecture" })
    }
  },
)

facultyRouter.post(
  "/courses",
  requireAuth,
  requireRoles("faculty"),
  requireCsrf,
  async (_req, res) => {
    res.status(403).json({ error: "Teachers cannot create courses" })
  },
)

facultyRouter.delete(
  "/courses/:courseId/modules/:moduleId",
  requireAuth,
  requireRoles("faculty"),
  requireCsrf,
  async (_req, res) => {
    res.status(403).json({ error: "Teachers cannot delete modules" })
  },
)

facultyRouter.post(
  "/courses/:courseId/lectures/:lectureId/materials",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const params = z.object({ courseId: z.string().uuid(), lectureId: z.string().uuid() }).safeParse(req.params)
    const body = uploadBodySchema.safeParse(req.body)
    if (!params.success || !body.success) return res.status(400).json({ error: "Validation failed" })
    const decoded = decodeUpload(body.data, LESSON_MATERIAL_TYPES)
    if ("error" in decoded) return res.status(400).json({ error: decoded.error })
    try {
      if (!(await facultyMayReadCourse(req, params.data.courseId))) {
        return res.status(403).json({ error: "This course is outside your teaching assignment" })
      }
      const lecture = await prisma.curriculumNode.findFirst({
        where: { id: params.data.lectureId, module: { courseId: params.data.courseId } },
        select: { id: true },
      })
      if (!lecture) return res.status(404).json({ error: "Lecture not found on this course" })
      if (!lessonStorageReady()) return res.status(503).json({error:"File storage is unavailable. Use a link instead."})
      const key = generateStorageKey(`courses/${params.data.courseId}/materials`, body.data.fileName)
      const stored = await uploadFile(key, decoded.data, { contentType: body.data.contentType })
      const row = await prisma.lessonMaterial.create({
        data: {
          nodeId: lecture.id,
          uploadedById:req.auth!.user.id,
          fileName: body.data.fileName,
          mimeType: body.data.contentType,
          byteSize: decoded.data.length,
          storageProvider: stored.provider,
          storageKey: stored.key,
        },
      })
      if (body.data.contentType.startsWith("video/") || /\.(mp4|webm|mov|ogg)$/i.test(body.data.fileName)) {
        await prisma.curriculumNode.update({
          where: { id: lecture.id },
          data: { referenceUrl: `/api/v1/lms/materials/${row.id}` },
        }).catch(() => undefined)
      }
      res.status(201).json({ data: { id: row.id, fileName: row.fileName, byteSize: row.byteSize } })
    } catch (error) {
      if (error instanceof StorageServiceError) {
        return res.status(503).json({ error: "File storage is not configured. The file was not saved." })
      }
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.authoring))
      }
      console.error("Failed to store faculty lesson material:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to store lesson material" })
    }
  },
)


facultyRouter.get("/doubts", requireAuth, requireRoles("faculty", "superadmin"), async (req: AuthenticatedRequest, res) => {
  try {
    let courseSlugs: string[] | null = null
    if (!hasApiRole(req, "superadmin")) {
      const assignedIds = await facultyAssignedCourseIds(req.auth!.user.id)
      if (!assignedIds || assignedIds.length === 0) {
        return res.json({ data: [], meta: { slaMinutes: FACULTY_DOUBT_SLA_MINUTES, openCount: 0 } })
      }
      const courses = await prisma.course.findMany({
        where: { id: { in: assignedIds } },
        select: { slug: true },
      })
      courseSlugs = courses.map((c) => c.slug)
    }
    const tickets = listFacultyDoubtTickets(courseSlugs)
    const openCount = tickets.filter((t) => t.status === "open").length
    res.json({ data: tickets, meta: { slaMinutes: FACULTY_DOUBT_SLA_MINUTES, openCount } })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Faculty doubts queue is not available right now.", code: "unavailable" })
    }
    console.error("Failed to list faculty doubts:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to list faculty doubts" })
  }
})

facultyRouter.post("/doubts/:id/resolve", requireAuth, requireRoles("faculty", "superadmin"), requireCsrf, async (req: AuthenticatedRequest, res) => {
  const id = typeof req.params.id === "string" ? req.params.id.trim() : ""
  const body = z.object({ resolutionNote: z.string().trim().max(1000).optional() }).safeParse(req.body ?? {})
  if (!id || !body.success) return res.status(400).json({ error: "Invalid request" })
  try {
    const resolved = resolveFacultyDoubtTicket(id, req.auth!.user.id, body.data.resolutionNote)
    if (!resolved) return res.status(404).json({ error: "Doubt ticket not found" })
    res.json({ data: resolved })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Faculty doubts queue is not available right now.", code: "unavailable" })
    }
    console.error("Failed to resolve faculty doubt:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to resolve faculty doubt" })
  }
})


facultyRouter.post(
  "/claim-default-courses",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const body = z.object({ courseSlug: z.string().trim().optional() }).safeParse(req.body ?? {})
    if (!body.success) return res.status(400).json({ error: "Invalid request" })
    try {
      const courses = await prisma.course.findMany({
        where: body.data.courseSlug ? { slug: body.data.courseSlug } : {},
        select: { id: true, slug: true, title: true },
        take: 20,
      })
      for (const course of courses) {
        await prisma.facultyCourseAssignment.upsert({
          where: { userId_courseId: { userId: req.auth!.user.id, courseId: course.id } },
          update: {},
          create: { userId: req.auth!.user.id, courseId: course.id },
        }).catch(() => undefined)
      }
      res.json({ data: { assignedCount: courses.length, courses } })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.authoring))
      }
      console.error("Failed to claim default faculty courses:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to assign courses" })
    }
  },
)

facultyRouter.post(
  "/courses/:courseId/modules",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const params = z.object({ courseId: z.string().uuid() }).safeParse(req.params)
    const body = z.object({
      title: z.string().trim().min(1).max(160),
      description: z.string().trim().max(4000).optional(),
    }).safeParse(req.body)
    if (!params.success || !body.success) return res.status(400).json({ error: "Validation failed" })
    try {
      if (!(await facultyMayReadCourse(req, params.data.courseId))) {
        return res.status(403).json({ error: "This course is outside your teaching assignment" })
      }
      const existingCount = await prisma.curriculumModule.count({ where: { courseId: params.data.courseId } })
      const created = await prisma.curriculumModule.create({
        data: {
          courseId: params.data.courseId,
          title: body.data.title,
          description: body.data.description ?? null,
          order: existingCount,
          sourceId: `mod-${crypto.randomUUID()}`,
          topics: [],
        },
      })
      res.status(201).json({ data: { id: created.id, title: created.title, position: existingCount + 1 } })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.authoring))
      }
      console.error("Failed to create faculty module:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to create module" })
    }
  },
)

facultyRouter.patch(
  "/courses/:courseId/modules/:moduleId",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const params = z.object({ courseId: z.string().uuid(), moduleId: z.string().uuid() }).safeParse(req.params)
    const body = z.object({
      title: z.string().trim().min(1).max(160).optional(),
      description: z.string().trim().max(4000).nullable().optional(),
    }).safeParse(req.body)
    if (!params.success || !body.success) return res.status(400).json({ error: "Validation failed" })
    try {
      if (!(await facultyMayReadCourse(req, params.data.courseId))) {
        return res.status(403).json({ error: "This course is outside your teaching assignment" })
      }
      const mod = await prisma.curriculumModule.findFirst({
        where: { id: params.data.moduleId, courseId: params.data.courseId },
        select: { id: true },
      })
      if (!mod) return res.status(404).json({ error: "Module not found on this course" })
      const updated = await prisma.curriculumModule.update({
        where: { id: mod.id },
        data: {
          ...(body.data.title !== undefined ? { title: body.data.title } : {}),
          ...(body.data.description !== undefined ? { description: body.data.description } : {}),
        },
      })
      res.json({ data: { id: updated.id, title: updated.title } })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.authoring))
      }
      console.error("Failed to update faculty module:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to update module" })
    }
  },
)

facultyRouter.patch(
  "/courses/:courseId/lectures/:lectureId",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const params = z.object({ courseId: z.string().uuid(), lectureId: z.string().uuid() }).safeParse(req.params)
    const body = z.object({
      title: z.string().trim().min(1).max(160).optional(),
      summary: z.string().trim().max(8000).nullable().optional(),
      referenceUrl: z.string().trim().max(500).nullable().optional(),
      nodeType: z.nativeEnum(CurriculumNodeType).optional(),
    }).safeParse(req.body)
    if (!params.success || !body.success) return res.status(400).json({ error: "Validation failed" })
    try {
      if (!(await facultyMayReadCourse(req, params.data.courseId))) {
        return res.status(403).json({ error: "This course is outside your teaching assignment" })
      }
      const lecture = await prisma.curriculumNode.findFirst({
        where: { id: params.data.lectureId, module: { courseId: params.data.courseId } },
        select: { id: true },
      })
      if (!lecture) return res.status(404).json({ error: "Lecture not found on this course" })
      const updated = await prisma.curriculumNode.update({
        where: { id: lecture.id },
        data: {
          ...(body.data.title !== undefined ? { title: body.data.title } : {}),
          ...(body.data.summary !== undefined ? { summary: body.data.summary } : {}),
          ...(body.data.referenceUrl !== undefined ? { referenceUrl: body.data.referenceUrl } : {}),
          ...(body.data.nodeType !== undefined ? { nodeType: body.data.nodeType } : {}),
        },
      })
      res.json({
        data: {
          id: updated.id,
          title: updated.title,
          nodeType: updated.nodeType,
          summary: updated.summary,
          referenceUrl: updated.referenceUrl,
        },
      })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.authoring))
      }
      console.error("Failed to update faculty lecture:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to update lecture" })
    }
  },
)

facultyRouter.delete(
  "/courses/:courseId/lectures/:lectureId",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const params = z.object({ courseId: z.string().uuid(), lectureId: z.string().uuid() }).safeParse(req.params)
    if (!params.success) return res.status(400).json({ error: "Validation failed" })
    try {
      if (!(await facultyMayReadCourse(req, params.data.courseId))) {
        return res.status(403).json({ error: "This course is outside your teaching assignment" })
      }
      const lecture = await prisma.curriculumNode.findFirst({
        where: { id: params.data.lectureId, module: { courseId: params.data.courseId } },
        select: { id: true },
      })
      if (!lecture) return res.status(404).json({ error: "Lecture not found on this course" })
      await prisma.curriculumNode.delete({ where: { id: lecture.id } })
      res.json({ data: { deleted: true, id: lecture.id } })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.authoring))
      }
      console.error("Failed to delete faculty lecture:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to delete lecture" })
    }
  },
)

facultyRouter.delete(
  "/courses/:courseId/materials/:materialId",
  requireAuth,
  requireRoles("faculty", "superadmin"),
  requireCsrf,
  async (req: AuthenticatedRequest, res) => {
    const params = z.object({ courseId: z.string().uuid(), materialId: z.string().uuid() }).safeParse(req.params)
    if (!params.success) return res.status(400).json({ error: "Validation failed" })
    try {
      if (!(await facultyMayReadCourse(req, params.data.courseId))) {
        return res.status(403).json({ error: "This course is outside your teaching assignment" })
      }
      const mat = await prisma.lessonMaterial.findFirst({
        where: { id: params.data.materialId, node: { module: { courseId: params.data.courseId } } },
      })
      if (!mat) return res.status(404).json({ error: "Material not found on this course" })
      await deleteFile(mat.storageKey).catch(() => undefined)
      await prisma.lessonMaterial.delete({ where: { id: mat.id } })
      res.json({ data: { deleted: true, id: mat.id } })
    } catch (error) {
      if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
        return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.authoring))
      }
      console.error("Failed to delete faculty material:", error instanceof Error ? error.name : "unknown")
      res.status(500).json({ error: "Failed to delete material" })
    }
  },
)
