import { Router, type Response } from "express"
import { z } from "zod"
import { type Prisma } from "@prisma/client"
import { prisma } from "../lib/prisma.js"
import { requireAuth, requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import { requireRoles } from "../lib/roles.js"
import { recordAdminAudit } from "../lib/admin-audit.js"
import { markProgramCatalogueManaged } from "../lib/program-course-links.js"
import { programIsCatalogueVisible, readProgramCatalogueVisibility, saveProgramCatalogueVisibility } from "../lib/program-catalogue-visibility.js"

export const adminProgramsRouter = Router()
const readGuards = [requireAuth, requireRoles("superadmin")] as const
const writeGuards = [...readGuards, requireCsrf] as const
const plainText = (max: number, min = 0) => z.string().trim().min(min).max(max)
  .refine((value) => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value), "Use plain text without HTML")
const uuid = z.string().uuid()
const programFields = {
  name: plainText(180, 1), desc: plainText(8000, 1), outcome: plainText(1000),
  duration: plainText(100), format: plainText(160), cert: plainText(240), level: plainText(100),
  programType: z.enum(["SCHOOLING", "UNDERGRADUATE", "POSTGRADUATE", "EXAM_PREP", "WEBINAR", "CERTIFICATE", "PROFESSIONAL"]),
  whoIsItFor: z.array(plainText(400, 1)).max(30), whatYouWillLearn: z.array(plainText(400, 1)).max(30),
  learningExperience: z.array(plainText(400, 1)).max(30), examPattern: plainText(2000).nullable(),
  examSections: z.array(plainText(400, 1)).max(30),
  enrollmentStatus: z.enum(["OPEN", "WAITLIST", "COMING_SOON"]).nullable(), upcomingBatch: plainText(240),
  careerSupport: z.boolean().nullable(),
  catalogueVisible: z.boolean().optional(),
  linkedCourseIds: z.array(uuid).max(40).refine((values) => new Set(values).size === values.length, "Each course can be linked once"),
}
export const createProgramSchema = z.object({
  ...programFields,
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes"),
}).strict()
export const updateProgramSchema = z.object({
  ...programFields, expectedUpdatedAt: z.string().datetime({ offset: true }),
}).strict()

const programInclude = {
  programCourses: {
    orderBy: { sortOrder: "asc" as const },
    include: { course: { select: { id: true, slug: true, title: true, publicationStatus: true } } },
  },
  curriculum: {
    orderBy: { order: "asc" as const },
    select: {
      id: true, order: true, title: true, description: true, duration: true, topics: true,
      nodes: { orderBy: { order: "asc" as const }, select: { id: true, title: true, nodeType: true, duration: true } },
    },
  },
} satisfies Prisma.ProgramInclude

type LoadedProgram = Prisma.ProgramGetPayload<{ include: typeof programInclude }>
function serializeProgram(program: LoadedProgram, catalogueVisible: boolean) {
  const { programCourses, curriculum, ...metadata } = program
  return {
    ...metadata,
    catalogueVisible,
    updatedAt: program.updatedAt.toISOString(),
    linkedCourseIds: programCourses.map((link) => link.courseId),
    linkedCourses: programCourses.map((link) => ({ ...link.course, sortOrder: link.sortOrder })),
    legacyCurriculum: curriculum,
  }
}

export class ProgramEditError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message) }
}

async function saveLinks(tx: Prisma.TransactionClient, programId: string, courseIds: string[]) {
  const courses = await tx.course.findMany({ where: { id: { in: courseIds } }, select: { id: true } })
  if (courses.length !== courseIds.length) throw new ProgramEditError(400, "INVALID_COURSE_LINK", "One or more selected courses no longer exist. Reload the course list.")
  // Only associations change. Existing course, module, node and learner progress IDs are preserved.
  await tx.programCourse.deleteMany({ where: courseIds.length ? { programId, courseId: { notIn: courseIds } } : { programId } })
  for (const [sortOrder, courseId] of courseIds.entries()) {
    await tx.programCourse.upsert({
      where: { programId_courseId: { programId, courseId } },
      update: { sortOrder }, create: { programId, courseId, sortOrder },
    })
  }
  await markProgramCatalogueManaged(tx, programId)
}

/** Transaction includes the optimistic revision, selected links and persistent backfill opt-out. */
export async function updateProgramContent(database: typeof prisma, id: string, input: z.infer<typeof updateProgramSchema>) {
  const { expectedUpdatedAt, linkedCourseIds, catalogueVisible, ...metadata } = input
  return database.$transaction(async (tx) => {
    const changed = await tx.program.updateMany({
      where: { id, updatedAt: new Date(expectedUpdatedAt) },
      data: { ...metadata, updatedAt: new Date(Math.max(Date.now(), Date.parse(expectedUpdatedAt) + 1)) },
    })
    if (!changed.count) {
      const exists = await tx.program.findUnique({ where: { id }, select: { id: true } })
      throw new ProgramEditError(exists ? 409 : 404, exists ? "PROGRAM_CONFLICT" : "PROGRAM_NOT_FOUND",
        exists ? "This programme changed in another session. Reload before saving again." : "Programme not found.")
    }
    await saveLinks(tx, id, linkedCourseIds)
    // An older editor omitting this field must not unhide a withdrawn listing.
    const visible = catalogueVisible ?? await programIsCatalogueVisible(tx, id)
    if (catalogueVisible !== undefined) await saveProgramCatalogueVisibility(tx, id, visible)
    const program = await tx.program.findUnique({ where: { id }, include: programInclude })
    if (!program) throw new ProgramEditError(404, "PROGRAM_NOT_FOUND", "Programme not found.")
    return serializeProgram(program, visible)
  })
}

export async function createProgramContent(database: typeof prisma, input: z.infer<typeof createProgramSchema>) {
  const { linkedCourseIds, catalogueVisible = true, ...metadata } = input
  return database.$transaction(async (tx) => {
    const created = await tx.program.create({ data: { ...metadata, moduleCount: 0, projectCount: 0 } })
    await saveLinks(tx, created.id, linkedCourseIds)
    await saveProgramCatalogueVisibility(tx, created.id, catalogueVisible)
    const program = await tx.program.findUnique({ where: { id: created.id }, include: programInclude })
    if (!program) throw new Error("Created programme could not be loaded")
    return serializeProgram(program, catalogueVisible)
  })
}

function sendError(res: Response, error: unknown, action: "load" | "save") {
  if (error instanceof ProgramEditError) return res.status(error.status).json({ error: error.message, code: error.code })
  if ((error as { code?: string })?.code === "P2002") return res.status(409).json({ error: "A programme already uses this slug.", code: "PROGRAM_SLUG_CONFLICT" })
  return res.status(503).json({
    error: action === "load" ? "Programme authoring is temporarily unavailable. Try again." : "Programme changes were not saved. Your edits remain in this form.",
    code: "PROGRAM_AUTHORING_UNAVAILABLE",
  })
}

adminProgramsRouter.get("/", ...readGuards, async (_req, res) => {
  res.setHeader("Cache-Control", "no-store")
  try {
    const programs = await prisma.program.findMany({
      orderBy: { updatedAt: "desc" }, take: 500,
      select: { id: true, slug: true, name: true, programType: true, enrollmentStatus: true, updatedAt: true, _count: { select: { programCourses: true } } },
    })
    const visibility = await readProgramCatalogueVisibility(prisma, programs.map((program) => program.id))
    return res.json({ data: programs.map(({ _count, ...program }) => ({ ...program, catalogueVisible: visibility.get(program.id) === true, linkedCourseCount: _count.programCourses })) })
  } catch (error) { return sendError(res, error, "load") }
})

adminProgramsRouter.get("/courses", ...readGuards, async (_req, res) => {
  res.setHeader("Cache-Control", "no-store")
  try {
    const courses = await prisma.course.findMany({
      orderBy: { title: "asc" }, take: 1000,
      select: { id: true, slug: true, title: true, publicationStatus: true },
    })
    return res.json({ data: courses })
  } catch (error) { return sendError(res, error, "load") }
})

adminProgramsRouter.get("/:id", ...readGuards, async (req, res) => {
  res.setHeader("Cache-Control", "no-store")
  const id = uuid.safeParse(req.params.id)
  if (!id.success) return res.status(400).json({ error: "Invalid programme ID." })
  try {
    const program = await prisma.program.findUnique({ where: { id: id.data }, include: programInclude })
    if (!program) return res.status(404).json({ error: "Programme not found." })
    return res.json({ data: serializeProgram(program, await programIsCatalogueVisible(prisma, program.id)) })
  } catch (error) { return sendError(res, error, "load") }
})

adminProgramsRouter.post("/", ...writeGuards, async (req: AuthenticatedRequest, res) => {
  const parsed = createProgramSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: "Check the programme fields before saving.", issues: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) })
  try {
    const data = await createProgramContent(prisma, parsed.data)
    await recordAdminAudit({ actorId: req.auth!.user.id, action: "program.created", targetType: "program", targetId: data.id, summary: "Created programme metadata and course links." })
    return res.status(201).json({ data })
  } catch (error) { return sendError(res, error, "save") }
})

adminProgramsRouter.put("/:id", ...writeGuards, async (req: AuthenticatedRequest, res) => {
  const id = uuid.safeParse(req.params.id)
  const parsed = updateProgramSchema.safeParse(req.body)
  if (!id.success) return res.status(400).json({ error: "Invalid programme ID." })
  if (!parsed.success) return res.status(400).json({ error: "Check the programme fields before saving.", issues: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) })
  try {
    const data = await updateProgramContent(prisma, id.data, parsed.data)
    await recordAdminAudit({ actorId: req.auth!.user.id, action: "program.updated", targetType: "program", targetId: id.data, summary: "Updated programme metadata and course links." })
    return res.json({ data })
  } catch (error) { return sendError(res, error, "save") }
})
