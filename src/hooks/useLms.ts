import { useCallback, useEffect, useRef, useState } from "react"
import type { ApiCourseWorkspace } from "../lib/lms-api"
import {
  apiLessonStateToUi,
  enrollInCourse,
  fetchCourseAccess,
  fetchCourseWorkspace,
  fetchLmsDashboard,
  workspaceToCourse,
} from "../lib/lms-api"
import type { LessonState } from "../demo/types"
import type { LmsCourseView } from "../components/lms/lms-utils"
import { EMPTY_LESSON_STATE } from "../demo/DemoStateContext"

export type LmsAccessState =
  | { status: "loading" }
  | { status: "login_required" }
  | { status: "unavailable" }
  | { status: "not_enrolled"; courseSlug: string; courseTitle: string }
  | { status: "preview"; course: LmsCourseView }
  | { status: "ready"; workspace: ApiCourseWorkspace; course: LmsCourseView }

export function useLmsDashboard() {
  const [workspace, setWorkspace] = useState<ApiCourseWorkspace | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const request = useRef(0)

  const reload = useCallback(async (options?: { silent?: boolean }) => {
    const id = ++request.current
    if (!options?.silent) setLoading(true)
    setError(null)
    try {
      const data = await fetchLmsDashboard()
      if (request.current === id) setWorkspace(data)
    } catch (err) {
      if (request.current === id) {
        setWorkspace(null)
        setError(err instanceof Error ? err.message : "Failed to load dashboard")
      }
    } finally {
      if (request.current === id) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
    return () => { request.current++ }
  }, [reload])

  const course = workspace ? workspaceToCourse(workspace) : null
  const lessonStates: Record<string, LessonState> = workspace
    ? Object.fromEntries(
        Object.entries(workspace.lessonStates).map(([key, state]) => [key, apiLessonStateToUi(state)]),
      )
    : {}

  return { workspace, course, lessonStates, loading, error, reload }
}

export function useLmsCourse(slug: string | undefined) {
  const [access, setAccess] = useState<LmsAccessState>({ status: "loading" })
  const request = useRef(0)
  const reload = useCallback(async (options?: { silent?: boolean }) => {
    if (!slug) return
    const id = ++request.current
    if (!options?.silent) setAccess({ status: "loading" })
    try {
      // Run access check and workspace fetch in parallel instead of sequentially!
      const [accessInfo, workspaceRes] = await Promise.all([
        fetchCourseAccess(slug),
        fetchCourseWorkspace(slug).catch(() => null),
      ])
      if (request.current !== id) return
      if (!accessInfo.authenticated) {
        setAccess({ status: "login_required" })
        return
      }
      if (!accessInfo.canAccess) {
        setAccess({
          status: "not_enrolled",
          courseSlug: accessInfo.courseSlug ?? slug,
          courseTitle: accessInfo.courseTitle ?? slug,
        })
        return
      }
      const workspace = workspaceRes ?? (await fetchCourseWorkspace(slug))
      if (request.current !== id) return
      if (!workspace.enrollment) {
        setAccess({ status: "preview", course: workspaceToCourse(workspace) })
        return
      }
      setAccess({
        status: "ready",
        workspace,
        course: workspaceToCourse(workspace),
      })
    } catch (err) {
      if (request.current !== id) return
      const message = err instanceof Error ? err.message : ""
      if (message === "Sign in to continue.") {
        setAccess({ status: "login_required" })
        return
      }
      setAccess({ status: "unavailable" })
    }
  }, [slug])

  useEffect(() => {
    void reload()
    return () => { request.current++ }
  }, [reload, slug])

  const enroll = useCallback(async (acceptedTerms: boolean) => {
    if (!slug) return
    const id = ++request.current
    const workspace = await enrollInCourse(slug, acceptedTerms)
    if (request.current !== id) return

    setAccess({
      status: "ready",
      workspace,
      course: workspaceToCourse(workspace),
    })
    return workspace
  }, [slug])

  const lessonStates: Record<string, LessonState> =
    access.status === "ready"
      ? Object.fromEntries(
          Object.entries(access.workspace.lessonStates).map(([key, state]) => [
            key,
            apiLessonStateToUi(state),
          ]),
        )
      : {}

  const getLessonState = (lessonId: string): LessonState =>
    lessonStates[lessonId] ?? { ...EMPTY_LESSON_STATE }

  const patchWorkspace = useCallback((workspace: ApiCourseWorkspace) => {

    setAccess({
      status: "ready",
      workspace,
      course: workspaceToCourse(workspace),
    })
  }, [])

  const patchLessonStates = useCallback((updates: Record<string, ApiCourseWorkspace["lessonStates"][string]>) => {
    setAccess((current) => {
      if (current.status !== "ready") return current
      const newLessonStates = { ...current.workspace.lessonStates, ...updates }
      const newWorkspace = { ...current.workspace, lessonStates: newLessonStates }
      const completedCount = Object.values(newLessonStates).filter((s) => s.complete).length
      const totalLessons = Object.keys(newLessonStates).length
      const progressPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0
      newWorkspace.progress = {
        ...newWorkspace.progress,
        completedCount,
        progressPct,
        allComplete: completedCount === totalLessons,
      }

      return {
        status: "ready",
        workspace: newWorkspace,
        course: workspaceToCourse(newWorkspace),
      }
    })
  }, [])

  return { access, lessonStates, getLessonState, reload, enroll, patchWorkspace, patchLessonStates }
}
