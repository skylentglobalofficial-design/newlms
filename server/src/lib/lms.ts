import type { AuthContext } from "./auth.js"
import type {
  Prisma,
  Course,
  CurriculumModule,
  CurriculumNode,
  CurriculumNodeType,
  LessonProgress,
  QuizAttempt,
  UserEnrollment,
} from "@prisma/client"
import { isMuxPlaybackId } from "./media/playback-id.js"
import { prisma } from "./prisma.js"
import { ensureCanonicalCourseCurriculumSynced } from "./canonical-curriculum-sync.js"
import {
  assignmentProgressSelect,
  courseCurriculumInclude,
  readSchemaCapabilities,
} from "./schema-capabilities.js"

export type LessonKey = string

export type FormattedLesson = {
  id: LessonKey
  title: string
  type: string | null
  duration?: string
  summary?: string | null
  referenceUrl?: string | null
  materials?: Array<{ id: string; fileName: string; mimeType: string; byteSize: number }>
  locked?: boolean
  requiredLessonKey?: string | null
  media?: {
    provider: "mux" | "unavailable"
    playbackId?: string
  }
}

export type FormattedModule = {
  id: string
  title: string
  lessons: FormattedLesson[]
}

export type LessonStatePayload = {
  started: boolean
  complete: boolean
  locked: boolean
  requiredLessonKey?: string | null
  videoWatched: boolean
  quizPassed: boolean
  assignmentSubmitted: boolean
  startedAt?: string
  completedAt?: string
  lastAccessedAt?: string
}

export type CourseProgressSummary = {
  completedCount: number
  totalLessons: number
  progressPct: number
  allComplete: boolean
}

export type ProgramCourseProgress = {
  slug: string
  title: string
  progress: CourseProgressSummary
  resume: ResumePayload
}

export type ProgramResumePayload = ResumePayload & {
  courseSlug: string
  courseTitle: string
}

export type ProgramWorkspace = {
  slug: string
  name: string
  enrollmentId: string
  status: string
  certificateEligible: boolean
  certificateStatus: string
  progress: CourseProgressSummary & {
    completedCourses: number
    totalCourses: number
  }
  resume: ProgramResumePayload
  courses: ProgramCourseProgress[]
}

export type CourseWorkspace = {
  enrollment: {
    id: string
    status: string
    courseSlug: string
    courseTitle: string
    certificateEligible: boolean
    certificateStatus: string
  }
  course: {
    slug: string
    title: string
    modules: FormattedModule[]
  }
  lessonStates: Record<LessonKey, LessonStatePayload>
  progress: CourseProgressSummary
  resume: ResumePayload
  program?: ProgramWorkspace | null
}

export type ResumePayload = {
  lessonId: string
  lessonTitle: string
  moduleId: string
  moduleTitle: string
  moduleIndex: number
  moduleTotal: number
  nextLessonId: string | null
  nextLessonTitle: string | null
}

type CourseWithCurriculum = Course & {
  curriculum: (CurriculumModule & { nodes: CurriculumNode[] })[]
}

/** Columns added after the September schema. Omit them until those migrations exist. */
async function courseReadSelect() {
  const caps = await readSchemaCapabilities()
  return {
    id: true,
    slug: true,
    title: true,
    category: true,
    level: true,
    duration: true,
    mode: true,
    lessonCount: true,
    projectCount: true,
    rating: true,
    reviews: true,
    price: true,
    originalPrice: true,
    desc: true,
    longDesc: true,
    outcomes: true,
    forWhom: true,
    createdAt: true,
    updatedAt: true,
    ...(caps.coursePublication
      ? {
          publicationStatus: true,
          authoredInApp: true,
          coverStorageKey: true,
          coverContentType: true,
          coverFileName: true,
        }
      : {}),
    ...courseCurriculumInclude(caps.curriculumNodeQuizLimits, caps.curriculumNodeNotes),
  }
}

/** Quiz-limit and note columns are absent until their migrations are applied. Treat them as unset. */
function normalizeLoadedCourse<T extends CourseWithCurriculum>(course: T): T {
  if (course.publicationStatus === undefined) course.publicationStatus = "PUBLISHED" as Course["publicationStatus"]
  if (course.authoredInApp === undefined) course.authoredInApp = false
  for (const module of course.curriculum) {
    for (const node of module.nodes) {
      if (node.maxAttempts === undefined) node.maxAttempts = null
      if (node.passingScore === undefined) node.passingScore = null
      if (node.summary === undefined) node.summary = null
      if (node.referenceUrl === undefined) node.referenceUrl = null
    }
  }
  return course
}

function nodeTypeKey(nodeType: CurriculumNodeType): string {
  return nodeType.toLowerCase()
}

export function lessonKey(node: CurriculumNode): LessonKey {
  return node.sourceId ?? `l${node.order + 1}`
}

export function moduleKey(module: CurriculumModule): string {
  return module.sourceId ?? `m${module.order + 1}`
}

export function formatCourseModules(
  course: CourseWithCurriculum,
  lessonStates: Record<LessonKey, LessonStatePayload>,
  materialsByNodeId?: Map<string, Array<{ id: string; fileName: string; mimeType: string; byteSize: number }>>,
): FormattedModule[] {
  return course.curriculum.map((module) => ({
    id: moduleKey(module),
    title: module.title,
    lessons: module.nodes.map((node) => {
      const key = lessonKey(node)
      const state = lessonStates[key]
      const media =
        nodeTypeKey(node.nodeType) === "video"
          ? isMuxPlaybackId(node.muxPlaybackId)
            ? { provider: "mux" as const, playbackId: node.muxPlaybackId }
            : { provider: "unavailable" as const }
          : undefined
      const mats = materialsByNodeId?.get(node.id) ?? []
      const videoMat = mats.find((m) => m.mimeType.startsWith("video/") || /\.(mp4|webm|mov|ogg)$/i.test(m.fileName))
      const resolvedRefUrl = node.referenceUrl ?? (videoMat ? `/api/v1/lms/materials/${videoMat.id}` : undefined)
      return {
        id: key,
        title: node.title,
        type: nodeTypeKey(node.nodeType),
        duration: node.duration ?? undefined,
        summary: key.startsWith("lck-") ? undefined : node.summary ?? undefined,
        referenceUrl: resolvedRefUrl,
        materials: mats.length > 0 ? mats : undefined,
        locked: state?.locked ?? false,
        requiredLessonKey: state?.requiredLessonKey ?? null,
        media,
      }
    }),
  }))
}

export function flattenNodes(course: CourseWithCurriculum): Array<{
  node: CurriculumNode
  module: CurriculumModule
  moduleIndex: number
  lessonKey: LessonKey
}> {
  const items: Array<{
    node: CurriculumNode
    module: CurriculumModule
    moduleIndex: number
    lessonKey: LessonKey
  }> = []

  course.curriculum.forEach((module, moduleIndex) => {
    module.nodes.forEach((node) => {
      items.push({
        node,
        module,
        moduleIndex: moduleIndex + 1,
        lessonKey: lessonKey(node),
      })
    })
  })

  return items
}

export async function findCourseBySlug(slug: string) {
  await ensureCanonicalCourseCurriculumSynced(slug)
  const course = await prisma.course.findUnique({
    where: { slug },
    select: await courseReadSelect(),
  })
  return course ? normalizeLoadedCourse(course as CourseWithCurriculum) : null
}

export async function findNodeByLessonKey(course: CourseWithCurriculum, key: LessonKey) {
  for (const module of course.curriculum) {
    for (const node of module.nodes) {
      if (lessonKey(node) === key) {
        return { node, module }
      }
    }
  }
  return null
}

export async function getActiveCourseEnrollment(userId: string, courseId: string) {
  return prisma.userEnrollment.findFirst({
    where: {
      userId,
      courseId,
      status: { in: ["active", "completed"] },
    },
  })
}

export async function getProgramEnrollmentForCourse(userId: string, courseId: string) {
  return prisma.userEnrollment.findFirst({
    where: {
      userId,
      programId: { not: null },
      status: { in: ["active", "completed"] },
      program: {
        programCourses: { some: { courseId } },
      },
    },
  })
}

export async function resolveCourseEnrollment(userId: string, courseId: string) {
  const [direct, program] = await Promise.all([
    getActiveCourseEnrollment(userId, courseId),
    getProgramEnrollmentForCourse(userId, courseId),
  ])
  return direct ?? program
}

// Preview is never an enrolment. Only read handlers may use this decision.
export async function courseReadAccess(auth: AuthContext, courseId: string) {
  if (auth.roles.some(role => role.name === "ADMIN")) return { preview: true, enrollment: null }
  if (auth.roles.some(role => role.name === "FACULTY")) {
    const assignment = await prisma.facultyCourseAssignment.findUnique({
      where: { userId_courseId: { userId: auth.user.id, courseId } }, select: { courseId: true },
    })
    return { preview: !!assignment, enrollment: null }
  }
  return { preview: false, enrollment: await resolveCourseEnrollment(auth.user.id, courseId) }
}

const ASSIGNMENT_STATUS_RANK: Record<string, number> = {
  graded: 3,
  submitted: 2,
  in_progress: 1,
  not_started: 0,
}

function partitionOwnedRows<T extends { id: string; nodeId: string }>(
  rows: T[],
  occupiedNodeIds: Set<string>,
  better: (candidate: T, current: T) => boolean,
) {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    if (occupiedNodeIds.has(row.nodeId)) continue
    const list = groups.get(row.nodeId) ?? []
    list.push(row)
    groups.set(row.nodeId, list)
  }
  const winners: string[] = []
  const losers: string[] = []
  for (const list of groups.values()) {
    const winner = list.reduce((best, row) => (better(row, best) ? row : best))
    winners.push(winner.id)
    for (const row of list) {
      if (row.id !== winner.id) losers.push(row.id)
    }
  }
  return { winners, losers }
}

/**
 * Lesson, quiz, and assignment rows are stored on whichever enrolment was active
 * when the learner submitted them. A later direct course enrolment is the row
 * later reads use. Move this course's existing programme rows onto that new
 * enrolment so completion stays with the same learner.
 */
export async function adoptProgrammeCourseProgress(
  tx: Prisma.TransactionClient,
  userId: string,
  courseId: string,
  targetEnrollmentId: string,
): Promise<boolean> {
  const nodes = await tx.curriculumNode.findMany({
    where: { module: { courseId } },
    select: { id: true },
  })
  const nodeIds = nodes.map((node) => node.id)
  if (nodeIds.length === 0) return false

  const sources = await tx.userEnrollment.findMany({
    where: {
      userId,
      id: { not: targetEnrollmentId },
      status: { in: ["active", "completed"] },
      programId: { not: null },
      program: { programCourses: { some: { courseId } } },
    },
    orderBy: { updatedAt: "desc" },
    select: { id: true, lastAccessedNodeId: true },
  })
  if (sources.length === 0) return false
  const sourceIds = sources.map((source) => source.id)
  const nodeIdSet = new Set(nodeIds)

  const [occupiedLessons, occupiedAssignments] = await Promise.all([
    tx.lessonProgress.findMany({
      where: { enrollmentId: targetEnrollmentId, nodeId: { in: nodeIds } },
      select: { nodeId: true },
    }),
    tx.assignmentProgress.findMany({
      where: { enrollmentId: targetEnrollmentId, nodeId: { in: nodeIds } },
      select: { nodeId: true },
    }),
  ])
  const occupiedLessonNodes = new Set(occupiedLessons.map((row) => row.nodeId))
  const occupiedAssignmentNodes = new Set(occupiedAssignments.map((row) => row.nodeId))

  const lessonRows = await tx.lessonProgress.findMany({
    where: { enrollmentId: { in: sourceIds }, nodeId: { in: nodeIds } },
    select: { id: true, nodeId: true, completedAt: true, lastAccessedAt: true },
  })
  const lessons = partitionOwnedRows(lessonRows, occupiedLessonNodes, (candidate, current) => {
    if (Boolean(candidate.completedAt) !== Boolean(current.completedAt)) return Boolean(candidate.completedAt)
    return candidate.lastAccessedAt > current.lastAccessedAt
  })

  const assignmentRows = await tx.assignmentProgress.findMany({
    where: { enrollmentId: { in: sourceIds }, nodeId: { in: nodeIds } },
    select: { id: true, nodeId: true, status: true, updatedAt: true },
  })
  const assignments = partitionOwnedRows(assignmentRows, occupiedAssignmentNodes, (candidate, current) => {
    const rankDelta = (ASSIGNMENT_STATUS_RANK[candidate.status] ?? 0) - (ASSIGNMENT_STATUS_RANK[current.status] ?? 0)
    if (rankDelta !== 0) return rankDelta > 0
    return candidate.updatedAt > current.updatedAt
  })

  let moved = false
  if (lessons.winners.length > 0) {
    await tx.lessonProgress.updateMany({
      where: { id: { in: lessons.winners } },
      data: { enrollmentId: targetEnrollmentId },
    })
    moved = true
  }
  if (lessons.losers.length > 0) {
    await tx.lessonProgress.deleteMany({ where: { id: { in: lessons.losers } } })
  }
  if (assignments.winners.length > 0) {
    await tx.assignmentProgress.updateMany({
      where: { id: { in: assignments.winners } },
      data: { enrollmentId: targetEnrollmentId },
    })
    moved = true
  }
  if (assignments.losers.length > 0) {
    await tx.assignmentProgress.deleteMany({ where: { id: { in: assignments.losers } } })
  }

  const movedAttempts = await tx.quizAttempt.updateMany({
    where: { enrollmentId: { in: sourceIds }, nodeId: { in: nodeIds } },
    data: { enrollmentId: targetEnrollmentId },
  })
  if (movedAttempts.count > 0) moved = true

  const remembered = sources.find((source) => source.lastAccessedNodeId && nodeIdSet.has(source.lastAccessedNodeId))
  if (remembered?.lastAccessedNodeId) {
    const target = await tx.userEnrollment.findUnique({
      where: { id: targetEnrollmentId },
      select: { lastAccessedNodeId: true },
    })
    if (target && !target.lastAccessedNodeId) {
      await tx.userEnrollment.update({
        where: { id: targetEnrollmentId },
        data: { lastAccessedNodeId: remembered.lastAccessedNodeId },
      })
      moved = true
    }
  }

  return moved
}

/** @deprecated use resolveCourseEnrollment */
export async function getActiveEnrollment(userId: string, courseId: string) {
  return resolveCourseEnrollment(userId, courseId)
}

async function loadProgramEnrollment(userId: string) {
  const courseSelect = await courseReadSelect()
  return prisma.userEnrollment.findFirst({
    where: {
      userId,
      status: { in: ["active", "completed"] },
      programId: { not: null },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      program: {
        include: {
          programCourses: {
            orderBy: { sortOrder: "asc" },
            include: { course: { select: courseSelect } },
          },
        },
      },
    },
  })
}

async function loadDirectCourseEnrollment(userId: string) {
  return prisma.userEnrollment.findFirst({
    where: {
      userId,
      status: { in: ["active", "completed"] },
      courseId: { not: null },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      course: { select: await courseReadSelect() },
    },
  })
}

async function resolveProgramResumeEnrollment(
  userId: string,
  programEnrollment: NonNullable<Awaited<ReturnType<typeof loadProgramEnrollment>>>,
) {
  if (!programEnrollment.program?.programCourses[0]?.course) return null

  const program = await buildProgramWorkspace(userId, programEnrollment.program)
  const resumeSlug = program?.resume.courseSlug
  const resumeCourse =
    programEnrollment.program.programCourses.find((link) => link.course.slug === resumeSlug)?.course ??
    programEnrollment.program.programCourses[0].course
  const enrollment = (await resolveCourseEnrollment(userId, resumeCourse.id)) ?? programEnrollment
  return { program, resumeCourse, enrollment }
}

export async function getPrimaryEnrollment(userId: string) {
  const [programEnrollment, directEnrollment] = await Promise.all([
    loadProgramEnrollment(userId),
    loadDirectCourseEnrollment(userId),
  ])
  if (programEnrollment) {
    const resolved = await resolveProgramResumeEnrollment(userId, programEnrollment)
    if (resolved) {
      return {
        ...resolved.enrollment,
        course: resolved.resumeCourse,
      }
    }
  }

  return directEnrollment
}

export function buildLessonState(
  node: CurriculumNode,
  progress: LessonProgress | undefined,
  quizAttempts: QuizAttempt[],
  assignment: { status: string } | undefined,
  lock: { locked: boolean; requiredLessonKey?: string | null },
): LessonStatePayload {
  const complete = Boolean(progress?.completedAt)
  const quizPassed = quizAttempts.some((a) => a.passed)
  const assignmentSubmitted = assignment?.status === "submitted" || assignment?.status === "graded"

  return {
    started: Boolean(progress?.startedAt),
    complete,
    locked: lock.locked,
    requiredLessonKey: lock.requiredLessonKey ?? null,
    videoWatched: nodeTypeKey(node.nodeType) === "video" ? complete : false,
    quizPassed: nodeTypeKey(node.nodeType) === "quiz" ? quizPassed || complete : false,
    assignmentSubmitted: nodeTypeKey(node.nodeType) === "assignment" ? assignmentSubmitted || complete : false,
    startedAt: progress?.startedAt?.toISOString(),
    completedAt: progress?.completedAt?.toISOString(),
    lastAccessedAt: progress?.lastAccessedAt?.toISOString(),
  }
}

export function computeLessonLocks(
  course: CourseWithCurriculum,
  lessonStates: Record<LessonKey, Pick<LessonStatePayload, "complete">>,
): Record<LessonKey, { locked: boolean; requiredLessonKey?: string | null }> {
  const items = flattenNodes(course)
  const locks: Record<LessonKey, { locked: boolean; requiredLessonKey?: string | null }> = {}

  items.forEach((item, index) => {
    if (index === 0) {
      locks[item.lessonKey] = { locked: false }
      return
    }
    const previous = items[index - 1]
    const previousComplete = lessonStates[previous.lessonKey]?.complete ?? false
    locks[item.lessonKey] = {
      locked: !previousComplete,
      requiredLessonKey: previousComplete ? null : previous.lessonKey,
    }
  })

  return locks
}

export function assertLessonUnlocked(
  course: CourseWithCurriculum,
  lessonKeyValue: LessonKey,
  lessonStates: Record<LessonKey, LessonStatePayload>,
) {
  const state = lessonStates[lessonKeyValue]
  if (state?.locked) {
    return {
      ok: false as const,
      status: 403,
      body: {
        error: "Lesson locked",
        reason: "previous_incomplete",
        requiredLessonKey: state.requiredLessonKey ?? null,
      },
    }
  }
  return { ok: true as const }
}

export function computeProgress(
  course: CourseWithCurriculum,
  lessonStates: Record<LessonKey, LessonStatePayload>,
) {
  const allLessons = flattenNodes(course)
  const totalLessons = allLessons.length
  const completedCount = allLessons.filter((item) => lessonStates[item.lessonKey]?.complete).length
  const progressPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0
  return {
    completedCount,
    totalLessons,
    progressPct,
    allComplete: totalLessons > 0 && completedCount === totalLessons,
  }
}

export function computeResume(
  course: CourseWithCurriculum,
  lessonStates: Record<LessonKey, LessonStatePayload>,
  lastAccessedNodeId?: string | null,
): ResumePayload {
  const items = flattenNodes(course)
  if (items.length === 0) {
    return {
      lessonId: "",
      lessonTitle: "",
      moduleId: "",
      moduleTitle: "",
      moduleIndex: 0,
      moduleTotal: 0,
      nextLessonId: null,
      nextLessonTitle: null,
    }
  }

  const lastAccessed = lastAccessedNodeId
    ? items.find((item) => item.node.id === lastAccessedNodeId)
    : undefined

  const firstIncomplete = items.find((item) => !lessonStates[item.lessonKey]?.complete)
  const lastAccessedIncomplete =
    lastAccessed && !lessonStates[lastAccessed.lessonKey]?.complete ? lastAccessed : undefined
  const current = lastAccessedIncomplete ?? firstIncomplete ?? lastAccessed ?? items[0]
  const currentIndex = items.findIndex((item) => item.lessonKey === current.lessonKey)
  const next = currentIndex >= 0 && currentIndex < items.length - 1 ? items[currentIndex + 1] : null

  return {
    lessonId: current.lessonKey,
    lessonTitle: current.node.title,
    moduleId: moduleKey(current.module),
    moduleTitle: current.module.title,
    moduleIndex: current.moduleIndex,
    moduleTotal: course.curriculum.length,
    nextLessonId: next?.lessonKey ?? null,
    nextLessonTitle: next?.node.title ?? null,
  }
}

export async function loadLessonStates(
  enrollment: UserEnrollment,
  course: CourseWithCurriculum,
): Promise<Record<LessonKey, LessonStatePayload>> {
  const nodeIds = flattenNodes(course).map((item) => item.node.id)

  const grading = (await readSchemaCapabilities()).assignmentGrading
  const [progressRows, quizAttempts, assignments] = await Promise.all([
    prisma.lessonProgress.findMany({
      where: { enrollmentId: enrollment.id, nodeId: { in: nodeIds } },
    }),
    prisma.quizAttempt.findMany({
      where: { enrollmentId: enrollment.id, nodeId: { in: nodeIds } },
      orderBy: { submittedAt: "desc" },
    }),
    prisma.assignmentProgress.findMany({
      where: { enrollmentId: enrollment.id, nodeId: { in: nodeIds } },
      select: assignmentProgressSelect(grading),
    }),
  ])

  const progressByNode = new Map(progressRows.map((row) => [row.nodeId, row]))
  const attemptsByNode = new Map<string, QuizAttempt[]>()
  for (const attempt of quizAttempts) {
    const list = attemptsByNode.get(attempt.nodeId) ?? []
    list.push(attempt)
    attemptsByNode.set(attempt.nodeId, list)
  }
  const assignmentByNode = new Map(assignments.map((row) => [row.nodeId, row]))

  const baseStates: Record<LessonKey, Pick<LessonStatePayload, "complete">> = {}
  for (const item of flattenNodes(course)) {
    const progress = progressByNode.get(item.node.id)
    const quizPassed = (attemptsByNode.get(item.node.id) ?? []).some((a) => a.passed)
    const assignmentStatus = assignmentByNode.get(item.node.id)?.status
    const assignmentSubmitted = assignmentStatus === "submitted" || assignmentStatus === "graded"
    const complete = Boolean(progress?.completedAt) || quizPassed || assignmentSubmitted
    baseStates[item.lessonKey] = { complete }
  }

  const locks = computeLessonLocks(course, baseStates)
  const lessonStates: Record<LessonKey, LessonStatePayload> = {}
  for (const item of flattenNodes(course)) {
    lessonStates[item.lessonKey] = buildLessonState(
      item.node,
      progressByNode.get(item.node.id),
      attemptsByNode.get(item.node.id) ?? [],
      assignmentByNode.get(item.node.id),
      locks[item.lessonKey] ?? { locked: false },
    )
  }

  return lessonStates
}

export async function buildCourseWorkspace(
  enrollment: UserEnrollment & { course: CourseWithCurriculum | null },
): Promise<CourseWorkspace | null> {
  if (!enrollment.course) return null

  const lessonStates = await loadLessonStates(enrollment, enrollment.course)
  const progress = computeProgress(enrollment.course, lessonStates)
  const resume = computeResume(enrollment.course, lessonStates, enrollment.lastAccessedNodeId)
  return {
    enrollment: {
      id: enrollment.id,
      status: enrollment.status,
      courseSlug: enrollment.course.slug,
      courseTitle: enrollment.course.title,
      certificateEligible: enrollment.certificateEligible,
      certificateStatus: enrollment.certificateStatus,
    },
    course: await workspaceCourse(enrollment.course, lessonStates),
    lessonStates,
    progress,
    resume,
  }
}

export async function workspaceCourse(course: CourseWithCurriculum, lessonStates: Record<LessonKey, LessonStatePayload>) {
  const nodeIds = flattenNodes(course).map((item) => item.node.id)
  const matRows = nodeIds.length > 0
    ? await prisma.lessonMaterial.findMany({
        where: { nodeId: { in: nodeIds } },
        select: { id: true, nodeId: true, fileName: true, mimeType: true, byteSize: true },
      }).catch(() => [])
    : []
  const materialsByNodeId = new Map<string, Array<{ id: string; fileName: string; mimeType: string; byteSize: number }>>()
  for (const row of matRows) {
    const list = materialsByNodeId.get(row.nodeId) ?? []
    list.push({ id: row.id, fileName: row.fileName, mimeType: row.mimeType, byteSize: row.byteSize })
    materialsByNodeId.set(row.nodeId, list)
  }

  return { slug: course.slug, title: course.title, modules: formatCourseModules(course, lessonStates, materialsByNodeId) }
}

export async function syncCertificateState(enrollmentId: string, courseId?: string) {
  const courseSelect = await courseReadSelect()
  const enrollment = await prisma.userEnrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      course: { select: courseSelect },
      program: {
        include: {
          programCourses: {
            orderBy: { sortOrder: "asc" },
            include: { course: { select: courseSelect } },
          },
        },
      },
    },
  })

  if (!enrollment) return

  if (enrollment.program?.programCourses.length) {
    const programWorkspace = await buildProgramWorkspace(enrollment.userId, enrollment.program)
    const allComplete = programWorkspace?.progress.allComplete ?? false
    await prisma.userEnrollment.update({
      where: { id: enrollmentId },
      data: {
        certificateEligible: allComplete,
        certificateStatus: enrollment.certificateStatus === "issued" ? "issued" : allComplete ? "eligible" : "locked",
        status: allComplete ? "completed" : "active",
      },
    })
    return
  }

  const course =
    enrollment.course ??
    (courseId
      ? await prisma.course.findUnique({ where: { id: courseId }, select: await courseReadSelect() })
      : null)
  if (!course) return

  const lessonStates = await loadLessonStates(enrollment, course)
  const { allComplete } = computeProgress(course, lessonStates)

  await prisma.userEnrollment.update({
    where: { id: enrollmentId },
    data: {
      certificateEligible: allComplete,
      certificateStatus: enrollment.certificateStatus === "issued" ? "issued" : allComplete ? "eligible" : "locked",
      status: allComplete ? "completed" : "active",
    },
  })

  const relatedPrograms = await prisma.userEnrollment.findMany({
    where: {
      userId: enrollment.userId,
      programId: { not: null },
      status: { in: ["active", "completed"] },
      program: { programCourses: { some: { courseId: course.id } } },
    },
    select: { id: true },
  })
  for (const related of relatedPrograms) {
    if (related.id === enrollmentId) continue
    await syncCertificateState(related.id)
  }
}

export async function findProgramBySlug(slug: string) {
  return prisma.program.findUnique({
    where: { slug },
    include: {
      programCourses: {
        orderBy: { sortOrder: "asc" },
        include: { course: { select: await courseReadSelect() } },
      },
    },
  })
}

type ProgramWithLinkedCourses = NonNullable<Awaited<ReturnType<typeof findProgramBySlug>>>

export async function buildProgramWorkspace(
  userId: string,
  program: ProgramWithLinkedCourses,
): Promise<ProgramWorkspace | null> {
  const programEnrollment = await prisma.userEnrollment.findFirst({
    where: {
      userId,
      programId: program.id,
      status: { in: ["active", "completed"] },
    },
  })
  if (!programEnrollment) return null

  const loadedCourses = await Promise.all(
    program.programCourses.map(async (link) => {
      const course = link.course
      const enrollment = await resolveCourseEnrollment(userId, course.id)
      if (!enrollment) return null
      const lessonStates = await loadLessonStates(enrollment, course)
      const progress = computeProgress(course, lessonStates)
      const lastAccessedInThisCourse = flattenNodes(course).some(
        (item) => item.node.id === enrollment.lastAccessedNodeId,
      )
      const resume = computeResume(
        course,
        lessonStates,
        lastAccessedInThisCourse ? enrollment.lastAccessedNodeId : null,
      )
      return {
        slug: course.slug,
        title: course.title,
        progress,
        resume,
      } satisfies ProgramCourseProgress
    }),
  )

  const courses = loadedCourses.filter((item): item is ProgramCourseProgress => item !== null)
  if (courses.length === 0) return null

  const completedCount = courses.reduce((sum, course) => sum + course.progress.completedCount, 0)
  const totalLessons = courses.reduce((sum, course) => sum + course.progress.totalLessons, 0)
  const completedCourses = courses.filter((course) => course.progress.allComplete).length
  const totalCourses = courses.length
  const progressPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0
  const allComplete = totalCourses > 0 && completedCourses === totalCourses

  let lastAccessedCourseSlug: string | null = null
  if (programEnrollment.lastAccessedNodeId) {
    for (const link of program.programCourses) {
      if (flattenNodes(link.course).some((item) => item.node.id === programEnrollment.lastAccessedNodeId)) {
        lastAccessedCourseSlug = link.course.slug
        break
      }
    }
  }

  const incomplete = courses.filter((course) => !course.progress.allComplete)
  const preferred =
    (lastAccessedCourseSlug
      ? incomplete.find((course) => course.slug === lastAccessedCourseSlug)
      : undefined) ??
    incomplete[0] ??
    courses[0]

  return {
    slug: program.slug,
    name: program.name,
    enrollmentId: programEnrollment.id,
    status: programEnrollment.status,
    certificateEligible: allComplete,
    certificateStatus: allComplete ? "eligible" : programEnrollment.certificateStatus,
    progress: {
      completedCount,
      totalLessons,
      progressPct,
      allComplete,
      completedCourses,
      totalCourses,
    },
    resume: {
      ...preferred.resume,
      courseSlug: preferred.slug,
      courseTitle: preferred.title,
    },
    courses,
  }
}

export async function findProgramWorkspaceForCourse(userId: string, courseId: string) {
  const programEnrollment = await prisma.userEnrollment.findFirst({
    where: {
      userId,
      programId: { not: null },
      status: { in: ["active", "completed"] },
      program: { programCourses: { some: { courseId } } },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      program: {
        include: {
          programCourses: {
            orderBy: { sortOrder: "asc" },
            include: { course: { select: await courseReadSelect() } },
          },
        },
      },
    },
  })
  if (!programEnrollment?.program) return null
  return buildProgramWorkspace(userId, programEnrollment.program)
}

export async function loadLearnerDashboard(userId: string): Promise<CourseWorkspace | null> {
  const [programEnrollment, courseEnrollment] = await Promise.all([
    loadProgramEnrollment(userId),
    loadDirectCourseEnrollment(userId),
  ])
  if (programEnrollment) {
    const resolved = await resolveProgramResumeEnrollment(userId, programEnrollment)
    if (resolved) {
      const workspace = await buildCourseWorkspace({
        ...resolved.enrollment,
        course: resolved.resumeCourse,
      })
      if (workspace) return { ...workspace, program: resolved.program }
    }
  }

  if (!courseEnrollment?.course) return null
  const workspace = await buildCourseWorkspace(courseEnrollment)
  return workspace
}

export async function attachProgramWorkspace(
  userId: string,
  workspace: CourseWorkspace | null,
  program?: ProgramWithLinkedCourses | null,
  courseId?: string | null,
): Promise<CourseWorkspace | null> {
  if (!workspace) return null
  const programWorkspace = program
    ? await buildProgramWorkspace(userId, program)
    : courseId
      ? await findProgramWorkspaceForCourse(userId, courseId)
      : null
  return { ...workspace, program: programWorkspace }
}

export async function getCourseIdsForProgram(programId: string) {
  const links = await prisma.programCourse.findMany({
    where: { programId },
    orderBy: { sortOrder: "asc" },
    select: { courseId: true },
  })
  return links.map((link) => link.courseId)
}

export type EnrollmentCourseSummary = {
  slug: string
  title: string
  progress: CourseProgressSummary
  openAssessments: Array<{ lessonKey: string; title: string; type: "quiz" | "assignment" }>
}

/** Per-course progress for one enrolment. Programme rows report each linked course, not one blended flag. */
export async function summarizeEnrollmentsCoursesBatch(
  enrollmentIds: string[],
): Promise<Map<string, EnrollmentCourseSummary[]>> {
  const result = new Map<string, EnrollmentCourseSummary[]>()
  if (enrollmentIds.length === 0) return result

  const courseSelect = await courseReadSelect()
  const enrollments = await prisma.userEnrollment.findMany({
    where: { id: { in: enrollmentIds } },
    include: {
      course: { select: courseSelect },
      program: {
        include: {
          programCourses: {
            orderBy: { sortOrder: "asc" },
            include: { course: { select: courseSelect } },
          },
        },
      },
    },
  })
  if (enrollments.length === 0) return result

  const userIds = Array.from(new Set(enrollments.map((e) => e.userId)))
  const allUserEnrollments = await prisma.userEnrollment.findMany({
    where: {
      userId: { in: userIds },
      status: { in: ["active", "completed"] },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      program: {
        select: {
          programCourses: { select: { courseId: true } },
        },
      },
    },
  })

  function resolveEnrollmentInMemory(userId: string, courseId: string, fallback: UserEnrollment): UserEnrollment {
    const direct = allUserEnrollments.find((e) => e.userId === userId && e.courseId === courseId)
    if (direct) return direct
    const prog = allUserEnrollments.find(
      (e) =>
        e.userId === userId &&
        e.programId !== null &&
        e.program?.programCourses.some((pc) => pc.courseId === courseId),
    )
    return prog ?? fallback
  }

  const targetEnrollmentIds = new Set<string>()
  const targetNodeIds = new Set<string>()

  for (const enrollment of enrollments) {
    const courses =
      enrollment.program?.programCourses.map((link) => link.course) ??
      (enrollment.course ? [enrollment.course] : [])
    for (const course of courses) {
      const progressEnrollment = resolveEnrollmentInMemory(enrollment.userId, course.id, enrollment)
      targetEnrollmentIds.add(progressEnrollment.id)
      for (const item of flattenNodes(course)) {
        targetNodeIds.add(item.node.id)
      }
    }
  }

  const eIds = Array.from(targetEnrollmentIds)
  const nIds = Array.from(targetNodeIds)
  const grading = (await readSchemaCapabilities()).assignmentGrading

  const [progressRows, quizAttempts, assignments] =
    eIds.length > 0 && nIds.length > 0
      ? await Promise.all([
          prisma.lessonProgress.findMany({
            where: { enrollmentId: { in: eIds }, nodeId: { in: nIds } },
          }),
          prisma.quizAttempt.findMany({
            where: { enrollmentId: { in: eIds }, nodeId: { in: nIds } },
            orderBy: { submittedAt: "desc" },
          }),
          prisma.assignmentProgress.findMany({
            where: { enrollmentId: { in: eIds }, nodeId: { in: nIds } },
            select: assignmentProgressSelect(grading),
          }),
        ])
      : [[], [], []]

  const progressByKey = new Map<string, LessonProgress>()
  for (const row of progressRows) {
    progressByKey.set(`${row.enrollmentId}:${row.nodeId}`, row)
  }
  const attemptsByKey = new Map<string, QuizAttempt[]>()
  for (const attempt of quizAttempts) {
    const key = `${attempt.enrollmentId}:${attempt.nodeId}`
    const list = attemptsByKey.get(key) ?? []
    list.push(attempt)
    attemptsByKey.set(key, list)
  }
  const assignmentByKey = new Map<string, { status: string }>()
  for (const row of assignments) {
    assignmentByKey.set(`${row.enrollmentId}:${row.nodeId}`, row)
  }

  function buildLessonStatesInMemory(
    enrollmentId: string,
    course: CourseWithCurriculum,
  ): Record<LessonKey, LessonStatePayload> {
    const items = flattenNodes(course)
    const baseStates: Record<LessonKey, Pick<LessonStatePayload, "complete">> = {}
    for (const item of items) {
      const key = `${enrollmentId}:${item.node.id}`
      const progress = progressByKey.get(key)
      const quizPassed = (attemptsByKey.get(key) ?? []).some((a) => a.passed)
      const assignmentStatus = assignmentByKey.get(key)?.status
      const assignmentSubmitted = assignmentStatus === "submitted" || assignmentStatus === "graded"
      const complete = Boolean(progress?.completedAt) || quizPassed || assignmentSubmitted
      baseStates[item.lessonKey] = { complete }
    }
    const locks = computeLessonLocks(course, baseStates)
    const lessonStates: Record<LessonKey, LessonStatePayload> = {}
    for (const item of items) {
      const key = `${enrollmentId}:${item.node.id}`
      lessonStates[item.lessonKey] = buildLessonState(
        item.node,
        progressByKey.get(key),
        attemptsByKey.get(key) ?? [],
        assignmentByKey.get(key),
        locks[item.lessonKey] ?? { locked: false },
      )
    }
    return lessonStates
  }

  for (const enrollment of enrollments) {
    const courses =
      enrollment.program?.programCourses.map((link) => link.course) ??
      (enrollment.course ? [enrollment.course] : [])
    const summaries: EnrollmentCourseSummary[] = courses.map((course) => {
      const progressEnrollment = resolveEnrollmentInMemory(enrollment.userId, course.id, enrollment)
      const lessonStates = buildLessonStatesInMemory(progressEnrollment.id, course)
      const openAssessments = flattenNodes(course).flatMap((item) => {
        const type = nodeTypeKey(item.node.nodeType)
        if (type !== "quiz" && type !== "assignment") return []
        const state = lessonStates[item.lessonKey]
        if (!state?.started || state.complete || state.locked) return []
        return [{ lessonKey: item.lessonKey, title: item.node.title, type: type as "quiz" | "assignment" }]
      })
      return {
        slug: course.slug,
        title: course.title,
        progress: computeProgress(course, lessonStates),
        openAssessments,
      }
    })
    result.set(enrollment.id, summaries)
  }

  return result
}

export async function summarizeEnrollmentCourses(enrollmentId: string): Promise<EnrollmentCourseSummary[]> {
  const batch = await summarizeEnrollmentsCoursesBatch([enrollmentId])
  return batch.get(enrollmentId) ?? []
}

export function formatVideoMedia(node: CurriculumNode) {
  if (nodeTypeKey(node.nodeType) !== "video") return null
  if (isMuxPlaybackId(node.muxPlaybackId)) {
    return { provider: "mux" as const, playbackId: node.muxPlaybackId }
  }
  return { provider: "unavailable" as const }
}
