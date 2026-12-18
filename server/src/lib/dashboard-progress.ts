import { prisma } from "./prisma.js"

type Scope = { memberIds: string[] } | { courseIds: string[] }
const courseFields = { id: true, title: true, slug: true } as const

// Match the LMS: direct enrolment takes precedence over a programme link. Count
// curriculum nodes with completedAt, never the marketing lesson count or logins.
export async function dashboardProgress(scope: Scope) {
  const courseId = "courseIds" in scope ? { in: scope.courseIds } : undefined
  const activity = courseId ? { node: { module: { courseId } } } : undefined
  const rows = await prisma.userEnrollment.findMany({
    where: {
      status: { in: ["active", "completed"] },
      ...("memberIds" in scope
        ? { userId: { in: scope.memberIds } }
        : {
            user: { roles: { some: { role: { name: "STUDENT" } } } },
            OR: [{ courseId }, { program: { programCourses: { some: { courseId } } } }],
          }),
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true, status: true, userId: true, user: { select: { displayName: true } },
      course: { select: courseFields },
      program: { select: {
        slug: true, name: true,
        programCourses: { where: { courseId }, select: { course: { select: courseFields } } },
      } },
      lessonProgress: { where: activity, select: { nodeId: true, completedAt: true, lastAccessedAt: true } },
      quizAttempts: courseId ? { where: activity, select: { nodeId: true, submittedAt: true } } : false,
      assignmentProgress: courseId ? { where: activity, select: { nodeId: true, submittedAt: true } } : false,
    },
  })
  const links = rows.map(row => ({
    row,
    courses: (row.course ? [row.course] : row.program?.programCourses.map(link => link.course) ?? [])
      .filter(course => !courseId || courseId.in.includes(course.id)),
  }))
  const ids = new Set(links.flatMap(link => link.courses.map(course => course.id)))
  const modules = await prisma.curriculumModule.findMany({
    where: { courseId: { in: [...ids] } },
    select: { courseId: true, nodes: { select: { id: true } } },
  })
  const totals = new Map<string, number>()
  const courseByNode = new Map<string, string>()
  for (const module of modules) {
    if (!module.courseId) continue
    totals.set(module.courseId, (totals.get(module.courseId) ?? 0) + module.nodes.length)
    for (const node of module.nodes) courseByNode.set(node.id, module.courseId)
  }

  type CourseProgress = {
    active: boolean; userId: string; learnerName: string; courseId: string; courseTitle: string
    completedCount: number; totalLessons: number; lastActivity: Date | null
  }
  const byLearnerCourse = new Map<string, CourseProgress>()
  for (const { row, courses } of links) {
    const current = new Map<string, CourseProgress>()
    for (const course of courses) {
      const key = row.userId + "/" + course.id
      if (!row.course && byLearnerCourse.has(key)) continue
      const entry = {
        active: row.status === "active", userId: row.userId, learnerName: row.user.displayName?.trim() || "Unnamed learner",
        courseId: course.id, courseTitle: course.title, completedCount: 0,
        totalLessons: totals.get(course.id) ?? 0, lastActivity: null,
      }
      byLearnerCourse.set(key, entry)
      current.set(course.id, entry)
    }
    function record(nodeId: string, date: Date | null, complete = false) {
      const entry = current.get(courseByNode.get(nodeId) ?? "")
      if (!entry) return
      if (complete) entry.completedCount++
      if (date && (!entry.lastActivity || date > entry.lastActivity)) entry.lastActivity = date
    }
    for (const lesson of row.lessonProgress) {
      record(lesson.nodeId, lesson.lastAccessedAt)
      record(lesson.nodeId, lesson.completedAt, !!lesson.completedAt)
    }
    for (const item of row.quizAttempts ?? []) record(item.nodeId, item.submittedAt)
    for (const item of row.assignmentProgress ?? []) record(item.nodeId, item.submittedAt)
  }
  const percent = (done: number, total: number) => total ? Math.round(done * 100 / total) : 0
  const enrolments = links.map(({ row, courses }) => {
    let done = 0, total = 0
    for (const course of courses) {
      const result = byLearnerCourse.get(row.userId + "/" + course.id)!
      done += result.completedCount
      total += result.totalLessons
    }
    return {
      id: row.id, userId: row.userId, status: row.status,
      courseTitle: row.course?.title ?? null, courseSlug: row.course?.slug ?? null,
      programName: row.program?.name ?? null, programSlug: row.program?.slug ?? null,
      completionPercent: total ? percent(done, total) : row.status === "completed" ? 100 : 0,
    }
  })
  const courses = [...byLearnerCourse.values()].map(row => ({
    ...row, completionPercent: percent(row.completedCount, row.totalLessons),
  }))
  return { courses, enrolments }
}
