import { useState, useEffect, useCallback, useRef, lazy, Suspense, type ReactNode } from 'react'
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { HeaderNotifications } from '../components/learner/HeaderNotifications'
import { EMPTY_LESSON_STATE } from '../demo/DemoStateContext'
import CurriculumRail from '../components/lms/CurriculumRail'
import { LessonContentView, LessonNavigation } from '../components/lms/LessonContent'
import { AiMark } from '../components/skylent/primitives'
import { getLessonMeta } from '../content/course-lookups'
import type { QuizQuestion } from '../components/lms/AssessmentSurface'
import { courseProductProfile } from '../lib/course-product'
import { publishedBindingFor } from '../lib/practice-platform'
import { lessonPracticeLink } from '../lib/practice-environments'
import { fetchLearnerPracticeWorkspace, type LearnerPracticeWorkspace } from '../lib/practice-api'
import {
  getAdjacentLessons,
  isLessonUnlocked,
  lessonObjective,
  learnerErrorMessage,
  lessonTypeLabel,
} from '../components/lms/lms-utils'
import { useLmsCourse } from '../hooks/useLms'
import LockedLessonState from '../components/lms/LockedLessonState'
import type { VideoPlaybackSource } from '../lib/media/types'
import {
  fetchAssignmentState,
  fetchLessonMedia,
  fetchQuizQuestions,
  markLessonAccess,
  markLessonComplete,
  submitQuizAttempt,
  updateAssignment,
} from '../lib/lms-api'
import { assignmentLearnerView } from '../lib/assignment-flow'
import {
  accountDraftKey,
  buildAssignmentDraftKey,
  clearLocalDraft,
  readLocalDraft,
  reconcileAssignmentDraft,
  writeLocalDraft,
  type AssignmentDraft,
} from '../lib/draft-storage'
import type { AssignmentRecord } from '../components/lms/AssignmentResponse'
import { TermsConsent } from '../components/legal/TermsConsent'
import './LearnWorkspace.css'

const TERMS_REQUIRED = '__terms_required__'
import '../components/lms/SkylentAI.css'

const SkylentAI = lazy(() => import('../components/lms/SkylentAI'))

const ACCENT = {
  primary: 'var(--skylent-color-accent)',
  subtle: 'var(--skylent-color-accent-soft)',
  border: 'var(--skylent-color-accent-border)',
  text: 'var(--skylent-color-accent)',
}

function SkylentAiFallback({ compact }: { compact: boolean }) {
  return (
    <aside className={compact ? 'os-ai is-compact os-ai-fallback' : 'os-ai os-ai-fallback'} aria-hidden="true">
      <AiMark />
    </aside>
  )
}

function dashRoute(role?: string) {
  switch (role) {
    case 'faculty': return '/dashboard/faculty'
    case 'organisation': return '/dashboard/organisation'
    case 'college': return '/dashboard/college'
    case 'recruiter': return '/dashboard/recruiter'
    case 'admin': return '/dashboard/curriculum'
    case 'superadmin': return '/dashboard/admin'
    default: return '/dashboard/student'
  }
}

function StateScreen({ children }: { children: ReactNode }) {
  return (
    <div className="os-state">
      <div className="os-state-body">{children}</div>
    </div>
  )
}

function TopProgressRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)))
  const size = 34
  const stroke = 3.5
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (clamped / 100) * circumference
  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--sk-public-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--sk-public-brand)"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
      <span style={{ position: 'absolute', fontSize: 9.5, fontWeight: 600, color: 'var(--sk-public-ink)', fontFamily: 'var(--font-mono)' }}>
        {clamped}%
      </span>
    </div>
  )
}

export default function LearnPage() {
  const { slug } = useParams()
  const { user } = useAuth()
  return <LearnerCourse key={JSON.stringify([user?.id, slug])} />
}

function LearnerCourse() {
  const { slug, lessonId } = useParams<{ slug: string; lessonId?: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, ready: authReady } = useAuth()
  const { access, lessonStates, reload, enroll, patchLessonStates } = useLmsCourse(slug)

  const course = access.status === 'ready' ? access.course : null
  const allLessons = course ? course.modules.flatMap((module) => module.lessons) : []
  const resumeLessonId = access.status === 'ready' ? access.workspace.resume.lessonId : ''
  const firstLessonId = resumeLessonId || allLessons[0]?.id || ''

  const [selectedLessonId, setSelectedLessonId] = useState(lessonId ?? firstLessonId)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches)
  const [aiCompact, setAiCompact] = useState(true)
  useEffect(() => { if (user?.id && slug && access.status === 'ready') { try { localStorage.setItem(`skylent:last-course:${user.id}`, slug) } catch {} } }, [user?.id, slug, access.status])
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([])
  const [quizStatus, setQuizStatus] = useState<'loading' | 'ready' | 'error'>('ready')
  const [quizAttempt, setQuizAttempt] = useState(0)
  const [lessonMedia, setLessonMedia] = useState<VideoPlaybackSource | undefined>()
  const [enrolling, setEnrolling] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [enrollError, setEnrollError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [completing, setCompleting] = useState(false)
  const [assignmentRecord, setAssignmentRecord] = useState<(AssignmentRecord & { lessonId: string }) | null>(null)
  const [dynamicPractice, setDynamicPractice] = useState<LearnerPracticeWorkspace | null>(null)
  const [playerTab, setPlayerTab] = useState<'lesson' | 'notes' | 'attachments'>('lesson')
  const noteKey = slug && selectedLessonId
    ? accountDraftKey(user?.id, `lesson-note:${encodeURIComponent(slug)}:${encodeURIComponent(selectedLessonId)}`)
    : ''
  const [personalNote, setPersonalNote] = useState<{ key: string; value: string; status: 'idle' | 'saved' | 'unavailable' }>({ key: '', value: '', status: 'idle' })

  const menuBtnRef = useRef<HTMLButtonElement>(null)
  const stageRef = useRef<HTMLElement>(null)
  const draftTimer = useRef<number | null>(null)
  const assignmentStatusRef = useRef('unavailable')
  const assignmentServerBaseRef = useRef('')
  const lessonClosedRef = useRef(false)
  lessonClosedRef.current = Boolean(
    selectedLessonId && (lessonStates[selectedLessonId]?.complete || lessonStates[selectedLessonId]?.assignmentSubmitted),
  )

  const selectedLessonType = allLessons.find((lesson) => lesson.id === selectedLessonId)?.type ?? null
  const selectedLessonLocked = Boolean(selectedLessonId && lessonStates[selectedLessonId]?.locked)

  // Account-owned notes only. The old unowned keys are left untouched and never restored.
  useEffect(() => {
    setPlayerTab('lesson')
    if (!noteKey) {
      setPersonalNote({ key: '', value: '', status: 'idle' })
      return
    }
    try {
      const saved = window.localStorage.getItem(noteKey)
      setPersonalNote({ key: noteKey, value: saved ?? '', status: saved === null ? 'idle' : 'saved' })
    } catch {
      setPersonalNote({ key: noteKey, value: '', status: 'unavailable' })
    }
  }, [noteKey])

  function handleSavePersonalNote(value: string) {
    if (!noteKey) return
    try {
      window.localStorage.setItem(noteKey, value)
      setPersonalNote({ key: noteKey, value, status: 'saved' })
    } catch {
      setPersonalNote({ key: noteKey, value, status: 'unavailable' })
    }
  }

  useEffect(() => {
    if (firstLessonId && !lessonId && access.status === 'ready') {
      setSelectedLessonId(firstLessonId)
    }
  }, [firstLessonId, lessonId, access.status])

  useEffect(() => {
    if (!selectedLessonId || !slug || access.status !== 'ready') return
    const target = `/learn/${slug}/${selectedLessonId}`
    if (location.pathname === target) return
    navigate(target, { replace: true })
  }, [selectedLessonId, slug, navigate, access.status, location.pathname])

  useEffect(() => {
    if (lessonId) setSelectedLessonId(lessonId)
  }, [lessonId])

  useEffect(() => {
    if (!slug || !user || access.status !== 'ready' || publishedBindingFor(slug)) {
      setDynamicPractice(null)
      return
    }
    const controller = new AbortController()
    fetchLearnerPracticeWorkspace(slug, selectedLessonId || undefined, controller.signal)
      .then((workspace) => setDynamicPractice(workspace))
      .catch(() => {
        if (!controller.signal.aborted) setDynamicPractice(null)
      })
    return () => controller.abort()
  }, [slug, user, selectedLessonId, access.status])

  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0 })
  }, [selectedLessonId])

  useEffect(() => {
    if (!slug || access.status !== 'ready' || !selectedLessonId || selectedLessonType !== 'assignment' || selectedLessonLocked) {
      assignmentStatusRef.current = 'unavailable'
      assignmentServerBaseRef.current = ''
      setAssignmentRecord(null)
      return
    }
    let cancelled = false
    assignmentStatusRef.current = 'unavailable'
    assignmentServerBaseRef.current = ''
    setAssignmentRecord(null)
    const lessonKey = selectedLessonId
    const draftKey = accountDraftKey(user?.id, buildAssignmentDraftKey(slug, lessonKey))
    void fetchAssignmentState(slug, lessonKey)
      .then((data) => {
        if (cancelled) return
        const serverText = data.responseText ?? ''
        assignmentServerBaseRef.current = serverText
        const localDraft = readLocalDraft<AssignmentDraft>(draftKey)
        const reconciled = reconcileAssignmentDraft(serverText, data.status, localDraft)
        if (!reconciled.restoredFromLocal && localDraft) {
          clearLocalDraft(draftKey)
        }
        const next = {
          lessonId: lessonKey,
          status: data.status,
          responseText: reconciled.responseText,
          grade: data.grade ?? null,
          feedback: data.feedback ?? null,
          gradedAt: data.gradedAt ?? null,
          submittedAt: data.submittedAt ?? null,
        }
        assignmentStatusRef.current = next.status
        setAssignmentRecord(next)
      })
      .catch(() => {
        if (cancelled) return
        const status = lessonClosedRef.current ? 'unavailable' : 'in_progress'
        const localDraft = readLocalDraft<AssignmentDraft>(draftKey)
        const reconciled = reconcileAssignmentDraft(null, status, localDraft)
        assignmentStatusRef.current = status
        assignmentServerBaseRef.current = ''
        setAssignmentRecord({
          lessonId: lessonKey,
          status,
          responseText: reconciled.responseText,
          grade: null,
          feedback: null,
          gradedAt: null,
          submittedAt: null,
        })
      })
    return () => {
      cancelled = true
      if (draftTimer.current) window.clearTimeout(draftTimer.current)
    }
  }, [slug, access.status, selectedLessonId, selectedLessonType, selectedLessonLocked])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)')
    const apply = () => setCompact(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1200px)')
    const apply = () => setAiCompact(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (!sidebarOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
        menuBtnRef.current?.focus()
        return
      }
      if (event.key !== 'Tab' || !compact) return
      const root = document.getElementById('os-curriculum')
      if (!root) return
      const items = [...root.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')]
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.body.style.overflow = compact ? 'hidden' : ''
    const closeBtn = document.querySelector<HTMLButtonElement>('#os-curriculum .os-rail-close')
    closeBtn?.focus()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [sidebarOpen, compact])

  useEffect(() => {
    if (!slug || access.status !== 'ready' || !selectedLessonId) return
    if (selectedLessonLocked) {
      setQuizQuestions([])
      setQuizStatus('ready')
      setLessonMedia(undefined)
      return
    }

    void markLessonAccess(slug, selectedLessonId).catch(() => undefined)

    if (selectedLessonType === 'quiz') {
      setQuizStatus('loading')
      fetchQuizQuestions(slug, selectedLessonId)
        .then((questions) => {
          setQuizQuestions(questions.map((q) => ({
            q: q.q,
            options: q.options,
          })))
          setQuizStatus('ready')
        })
        .catch(() => {
          setQuizQuestions([])
          setQuizStatus('error')
        })
    } else {
      setQuizQuestions([])
      setQuizStatus('ready')
    }

    if (selectedLessonType === 'video') {
      fetchLessonMedia(slug, selectedLessonId)
        .then((payload) => setLessonMedia(payload.media))
        .catch(() => setLessonMedia({ provider: 'unavailable' }))
    } else {
      setLessonMedia(undefined)
    }
  }, [slug, access.status, selectedLessonId, selectedLessonType, selectedLessonLocked, quizAttempt])

  const refreshWorkspace = useCallback(async () => {
    if (!slug) return
    await reload({ silent: true })
  }, [slug, reload])

  if (!slug) {
    return (
      <StateScreen>
        <p className="os-eyebrow">My learning</p>
        <h1>Course not found</h1>
        <p>This address does not point to a course.</p>
        <div className="os-actions">
          <Link className="os-btn os-btn-primary" to="/dashboard/student">Back to my learning</Link>
        </div>
      </StateScreen>
    )
  }

  if (!authReady || access.status === 'loading') {
    return (
      <StateScreen>
        <div className="os-state-skeleton" role="status" aria-label="Loading the course">
          <span className="os-skeleton" style={{ width: '30%' }} />
          <span className="os-skeleton" style={{ height: 28, width: '80%' }} />
          <span className="os-skeleton" />
          <span className="os-skeleton" style={{ width: '90%' }} />
          <span className="os-skeleton" style={{ width: '60%' }} />
        </div>
      </StateScreen>
    )
  }

  if (access.status === 'preview') {
    const { course } = access
    const lessons = course.modules.flatMap(module => module.lessons)
    const current = lessons.find(item => item.id === selectedLessonId) ?? lessons[0]
    const binding = publishedBindingFor(course.slug)
    return (
      <main className="course-preview">
        <Link className="os-link" to={dashRoute(user?.role)}>← Dashboard</Link>
        <p className="os-eyebrow">Read-only preview</p>
        <h1>{course.title}</h1>
        <p>Explore the lessons without recording progress or submitting work.</p>
        {binding?.adapterId === "sql-lab" && <Link className="os-btn os-btn-primary" to={binding.href+"?mode=sql"}>Preview SQL lab</Link>}
        {current ? <>
          <label>Lesson
            <select value={current.id} onChange={e => navigate("/learn/"+course.slug+"/"+e.target.value)}>
              {course.modules.map(module => <optgroup key={module.id} label={module.title}>
                {module.lessons.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              </optgroup>)}
            </select>
          </label>
          <h2>{current.title}</h2>
          <LessonContentView key={current.id} lesson={current} lessonState={EMPTY_LESSON_STATE}
            courseSlug={course.slug} accent={ACCENT} preview onComplete={()=>{}} />
        </> : <p>No lessons available.</p>}
      </main>
    )
  }

  if (access.status === 'login_required') {
    return (
      <StateScreen>
        <p className="os-eyebrow">My learning</p>
        <h1>Sign in to continue learning</h1>
        <p>Course content is available after you sign in and enrol.</p>
        <div className="os-actions">
          <Link className="os-btn os-btn-primary" to="/login" state={{ returnTo: location.pathname }}>Go to sign in</Link>
        </div>
      </StateScreen>
    )
  }

  if (access.status === 'not_enrolled') {
    return (
      <StateScreen>
        <p className="os-eyebrow">Not enrolled</p>
        <h1>{access.courseTitle}</h1>
        <p>You are signed in but not enrolled in this course yet.</p>
        <TermsConsent checked={termsAccepted} onChange={setTermsAccepted} action="enrolling" showError={enrollError === TERMS_REQUIRED} />
        <div className="os-actions">
          <button
            type="button"
            className="os-btn os-btn-primary"
            disabled={enrolling}
            onClick={() => {
              if (!termsAccepted) {
                setEnrollError(TERMS_REQUIRED)
                return
              }
              setEnrolling(true)
              setEnrollError(null)
              void enroll(termsAccepted)
                .catch((err) => setEnrollError(learnerErrorMessage(err, 'Enrolment could not be completed right now. Try again in a moment.')))
                .finally(() => setEnrolling(false))
            }}
          >
            {enrolling ? 'Enrolling…' : 'Enrol to start learning'}
          </button>
          <Link className="os-link" to="/dashboard/student">Back to my learning</Link>
        </div>
        {enrollError && enrollError !== TERMS_REQUIRED ? <p className="os-error" role="alert">{enrollError}</p> : null}
      </StateScreen>
    )
  }

  if (access.status !== 'ready') {
    return (
      <StateScreen>
        <p className="os-eyebrow">My learning</p>
        <h1>This course could not be opened</h1>
        <p>The learning service did not respond. Check your connection, then try again.</p>
        <div className="os-actions">
          <button type="button" className="os-btn os-btn-primary" onClick={() => void reload()}>Try again</button>
          <Link className="os-link" to="/dashboard/student">Back to my learning</Link>
        </div>
      </StateScreen>
    )
  }

  const readyCourse = access.course
  const selectedLesson = allLessons.find((lesson) => lesson.id === selectedLessonId)
  const selectedState = selectedLessonId ? (lessonStates[selectedLessonId] ?? { ...EMPTY_LESSON_STATE }) : { ...EMPTY_LESSON_STATE }
  const { progressPct, completedCount, totalLessons, allComplete } = access.workspace.progress
  const { prev, next } = getAdjacentLessons(allLessons, selectedLessonId)
  const prevUnlocked = prev && isLessonUnlocked(prev.id, allLessons, lessonStates) ? prev : null
  const currentModule = selectedLesson
    ? readyCourse.modules.find((module) => module.lessons.some((lesson) => lesson.id === selectedLesson.id))
    : null
  const moduleIndex = currentModule
    ? readyCourse.modules.findIndex((module) => module.id === currentModule.id) + 1
    : 0
  const lessonIndex = selectedLesson
    ? allLessons.findIndex((lesson) => lesson.id === selectedLesson.id) + 1
    : 0
  const nextUnlocked = next && isLessonUnlocked(next.id, allLessons, lessonStates) ? next : null
  const showAi = Boolean(selectedLesson && !selectedState.locked)
  const assessmentOpen = Boolean(
    selectedLesson &&
      ((selectedLesson.type === 'quiz' && !selectedState.quizPassed && !selectedState.complete) ||
        (selectedLesson.type === 'assignment' && !selectedState.assignmentSubmitted && !selectedState.complete)),
  )
  const profile = courseProductProfile(readyCourse.slug)

  function handleLessonSelect(id: string) {
    if (!isLessonUnlocked(id, allLessons, lessonStates)) return
    setSelectedLessonId(id)
    setSidebarOpen(false)
    setActionError(null)
  }

  async function handleLessonComplete(): Promise<boolean> {
    if (!slug || !selectedLesson) return false
    setActionError(null)
    try {
      const result = await markLessonComplete(slug, selectedLesson.id)
      if (result.data.lessonStates) {
        patchLessonStates(result.data.lessonStates)
      } else {
        await refreshWorkspace()
      }
      return true
    } catch (err) {
      setActionError(learnerErrorMessage(err, 'Your progress could not be saved. Try again in a moment.'))
      return false
    }
  }

  async function handleCompleteAndContinue() {
    if (completing) return
    setCompleting(true)
    const saved = await handleLessonComplete()
    setCompleting(false)
    if (saved && next) {
      setSelectedLessonId(next.id)
      setActionError(null)
    }
  }

  async function handleQuizSubmit(answers: Record<number, number>) {
    if (!slug || !selectedLesson) return false
    setActionError(null)
    try {
      const ordered = quizQuestions.map((_, index) => answers[index] ?? -1)
      const result = await submitQuizAttempt(slug, selectedLesson.id, ordered)
      if (result.passed) {
        if (result.lessonStates) {
          patchLessonStates(result.lessonStates)
        } else {
          await refreshWorkspace()
        }
      }
      return result.passed
    } catch (err) {
      setActionError(learnerErrorMessage(err, 'Your answers could not be submitted. They have not been graded. Try again.'))
      throw err
    }
  }

  function handleAssignmentDraft(text: string) {
    if (!slug || !selectedLessonId) return
    if (!assignmentLearnerView(assignmentStatusRef.current, false).allowDraftSave) return
    const lessonKey = selectedLessonId
    const courseSlug = slug
    const draftKey = accountDraftKey(user?.id, buildAssignmentDraftKey(courseSlug, lessonKey))
    writeLocalDraft<AssignmentDraft>(draftKey, {
      baseServerText: assignmentServerBaseRef.current,
      responseText: text,
      savedAt: new Date().toISOString(),
    })
    if (draftTimer.current) window.clearTimeout(draftTimer.current)
    draftTimer.current = window.setTimeout(() => {
      if (!assignmentLearnerView(assignmentStatusRef.current, false).allowDraftSave) return
      void updateAssignment(courseSlug, lessonKey, 'start', text)
        .then(() => {
          if (readLocalDraft<AssignmentDraft>(draftKey)?.responseText === text) {
            assignmentServerBaseRef.current = text
            clearLocalDraft(draftKey)
          }
        })
        .catch(() => undefined)
    }, 700)
  }

  async function handleAssignmentSubmit(text: string): Promise<boolean> {
    if (!slug || !selectedLesson) return false
    setActionError(null)
    if (draftTimer.current) window.clearTimeout(draftTimer.current)
    const lessonKey = selectedLesson.id
    const draftKey = accountDraftKey(user?.id, buildAssignmentDraftKey(slug, lessonKey))
    try {
      const saved = await updateAssignment(slug, lessonKey, 'submit', text)
      clearLocalDraft(draftKey)
      assignmentServerBaseRef.current = text
      let next = {
        lessonId: lessonKey,
        status: saved.status,
        responseText: text,
        grade: null as number | null,
        feedback: null as string | null,
        gradedAt: null as string | null,
        submittedAt: saved.submittedAt,
      }
      try {
        const fresh = await fetchAssignmentState(slug, lessonKey)
        next = {
          lessonId: lessonKey,
          status: fresh.status,
          responseText: fresh.responseText ?? text,
          grade: fresh.grade ?? null,
          feedback: fresh.feedback ?? null,
          gradedAt: fresh.gradedAt ?? null,
          submittedAt: fresh.submittedAt,
        }
      } catch {
        // Keep saved status
      }
      assignmentStatusRef.current = next.status
      setAssignmentRecord(next)
    } catch (err) {
      setActionError(learnerErrorMessage(err, 'Your assignment could not be submitted. Your text is still here. Try again.'))
      return false
    }
    await handleLessonComplete()
    return true
  }

  let primaryAction: { label: string; onClick: () => void; busy?: boolean } | undefined
  let navHint: string | undefined
  if (selectedLesson && !selectedState.locked) {
    if ((selectedLesson.type === 'notes' || selectedLesson.type === 'video') && !selectedState.complete) {
      primaryAction = {
        label: next ? 'Complete and continue' : 'Complete lesson',
        onClick: () => { void handleCompleteAndContinue() },
        busy: completing,
      }
    } else if (selectedState.complete && nextUnlocked) {
      primaryAction = { label: 'Continue', onClick: () => handleLessonSelect(nextUnlocked.id) }
    } else if (!selectedState.complete && next) {
      navHint =
        selectedLesson.type === 'quiz'
          ? 'opens when you pass this check'
          : selectedLesson.type === 'assignment'
            ? 'opens when you submit this assignment'
            : 'opens when you finish this lesson'
    }
  }

  return (
    <div className="os-shell">
      {/* Unified Clean Top Bar (Matching Student Dashboard Skeleton — No Purple Slice Strip) */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          padding: 'max(env(safe-area-inset-top, 0px), 10px) clamp(16px, 2.5vw, 28px) 10px',
          background: '#ffffff',
          borderBottom: '1px solid var(--sk-public-line)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flexWrap: 'wrap' }}>
          <button
            ref={menuBtnRef}
            type="button"
            className="os-menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open course outline"
            aria-expanded={sidebarOpen}
            aria-controls="os-curriculum"
            style={{ color: 'var(--sk-public-ink)', borderColor: 'var(--sk-public-strong-line)', background: 'var(--sk-public-wash)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <Link
            to={dashRoute(user?.role)}
            aria-label="Back to my learning"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid var(--sk-public-line)',
              background: 'var(--sk-public-wash)',
              color: 'var(--sk-public-ink)',
              fontSize: 13,
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            <span>Dashboard</span>
          </Link>
          {!compact ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <strong style={{ fontSize: 15, fontWeight: 700, color: 'var(--sk-public-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {readyCourse.title}
            </strong>
            {currentModule ? (
              <span style={{ fontSize: 12.5, color: 'var(--sk-public-muted)', fontWeight: 600 }}>
                · Module 0{moduleIndex}: {currentModule.title}
              </span>
            ) : null}
          </div>
          ) : null}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <TopProgressRing percent={progressPct} />
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--sk-public-ink)' }}>
              {completedCount}/{totalLessons} Lessons
            </span>
          </div>
          <HeaderNotifications variant="dashboard" />
        </div>
      </header>

      <div className="os-body">
        {sidebarOpen ? (
          <div className="os-overlay" onClick={() => setSidebarOpen(false)} role="presentation" />
        ) : null}
        <aside
          className={sidebarOpen ? 'os-rail is-open' : 'os-rail'}
          id="os-curriculum"
          aria-label="Course outline"
          aria-hidden={compact && !sidebarOpen}
          {...(compact && !sidebarOpen ? { inert: true } : {})}
          {...(sidebarOpen && compact ? { role: 'dialog', 'aria-modal': true } : {})}
        >
          <CurriculumRail
            course={readyCourse}
            lessonStates={lessonStates}
            selectedLessonId={selectedLessonId}
            onSelectLesson={handleLessonSelect}
            onClose={() => {
              setSidebarOpen(false)
              menuBtnRef.current?.focus()
            }}
          />
        </aside>

        <main ref={stageRef} className={showAi && aiCompact ? 'os-stage is-ai-compact' : 'os-stage'}>
          <div className="os-workspace">
            {allComplete ? (
              <div className="os-banner">
                <p className="os-eyebrow">Course complete</p>
                <h2>{readyCourse.title}</h2>
                {access.workspace.program && !access.workspace.program.certificateEligible ? (
                  <p className="os-lead">
                    You have completed every lesson in this course. {access.workspace.program.name} continues with{' '}
                    {access.workspace.program.progress.totalCourses - access.workspace.program.progress.completedCourses} more{' '}
                    {access.workspace.program.progress.totalCourses - access.workspace.program.progress.completedCourses === 1 ? 'course' : 'courses'}; My learning shows where to resume.
                  </p>
                ) : (
                  <p className="os-lead">You have completed every lesson. Check certificate eligibility in My learning, and review available project evidence in your Career Portfolio.</p>
                )}
                <div className="os-actions">
                  <Link className="os-btn os-btn-primary" to="/dashboard/student">Go to my learning</Link>
                  <Link className="os-btn os-btn-ghost" to="/dashboard/student#student-evidence">My certificates</Link>
                  <Link className="os-btn os-btn-ghost" to="/career-os">Career Portfolio</Link>
                </div>
              </div>
            ) : null}

            {selectedLesson ? (
              <article className="os-lesson-stage">
                {/* Lesson Workspace Tabs (Lesson Content | Personal Notes | Attachments & Resources) */}
                {!selectedState.locked ? (
                  <div
                    role="tablist"
                    aria-label="Lesson workspace tabs"
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginBottom: 16,
                      paddingBottom: 10,
                      borderBottom: '1px solid var(--sk-public-line)',
                    }}
                  >
                    {[
                      { id: 'lesson' as const, label: 'Lesson' },
                      { id: 'notes' as const, label: 'My Notes' },
                    ].map((tab) => {
                      const active = playerTab === tab.id
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setPlayerTab(tab.id)}
                          style={{
                            padding: '8px 16px',
                            borderRadius: 8,
                            border: active ? '1.5px solid var(--sk-public-brand)' : '1px solid var(--sk-public-strong-line)',
                            background: active ? 'var(--sk-public-brand)' : '#ffffff',
                            color: active ? '#ffffff' : 'var(--sk-public-ink)',
                            fontSize: 13,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {tab.label}
                        </button>
                      )
                    })}
                  </div>
                ) : null}

                <div className="os-lesson-head">
                  <p className="os-kicker">
                    {moduleIndex ? `Module 0${moduleIndex} · ` : ''}
                    Lesson {lessonIndex} · {lessonTypeLabel(selectedLesson.type, selectedLesson.title)} · {selectedLesson.duration ?? 'Self-paced'}
                  </p>
                  <h1>{selectedLesson.title}</h1>
                  <div className="os-lesson-sub">
                    <span className={selectedState.locked ? 'os-status is-idle' : selectedState.complete ? 'os-status is-done' : 'os-status'}>
                      {selectedState.locked ? 'Locked' : selectedState.complete ? 'Completed ✓' : 'In progress'}
                    </span>
                    {!selectedState.locked ? (
                      <div className="os-tools">
                        {(() => {
                          const practice = lessonPracticeLink(readyCourse.slug, selectedLesson.id)
                          const projectIsPractice = Boolean(practice && profile?.project && practice.href.startsWith(profile.project.href))
                          const dynamic = !practice && dynamicPractice?.lessonIds.includes(selectedLesson.id)
                            ? dynamicPractice
                            : null
                          if (!practice && !dynamic && !profile?.project) return null
                          return (
                            <>
                              {practice ? (
                                <Link className="os-chip" to={practice.href} title={practice.note}>
                                  {practice.label}
                                </Link>
                              ) : null}
                              {dynamic?.href ? (
                                <Link className="os-chip" to={`${dynamic.href}?lesson=${encodeURIComponent(selectedLesson.id)}`} title={dynamic.learnerNote}>
                                  Open practice
                                </Link>
                              ) : null}
                              {profile?.project && !projectIsPractice ? (
                                <Link className="os-chip" to={profile.project.href} title={profile.project.note}>
                                  {profile.project.label}
                                </Link>
                              ) : null}
                            </>
                          )
                        })()}
                      </div>
                    ) : null}
                  </div>
                </div>
                {selectedState.locked ? null : (
                  <p className="os-lead" style={{ margin: "0 0 14px", fontSize: 15, color: "var(--sk-public-muted)", lineHeight: 1.55 }}>
                    {getLessonMeta(readyCourse.slug, selectedLesson.id)?.objective ?? lessonObjective(selectedLesson)}
                  </p>
                )}

                {playerTab === 'notes' && !selectedState.locked ? (
                  <div className="os-paper" style={{ padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <div>
                        <strong style={{ fontSize: 15, color: 'var(--sk-public-ink)', display: 'block' }}>
                          Your Personal Notes · Lesson {lessonIndex}: {selectedLesson.title}
                        </strong>
                        <span style={{ fontSize: 12.5, color: 'var(--sk-public-muted)' }}>
                          Saved for your account on this browser when device storage is available. Notes are not synced across devices.
                        </span>
                      </div>
                      {personalNote.key === noteKey && personalNote.status === 'saved' ? (
                        <span role="status" style={{ fontSize: 12, fontWeight: 650, color: 'var(--sk-public-brand)', padding: '4px 8px' }}>
                          Saved on this device
                        </span>
                      ) : personalNote.key === noteKey && personalNote.status === 'unavailable' ? (
                        <span role="alert" className="os-error">Device storage unavailable. Copy your notes before leaving.</span>
                      ) : null}
                    </div>
                    <textarea
                      aria-label="Personal lesson notes"
                      value={personalNote.key === noteKey ? personalNote.value : ''}
                      disabled={!noteKey || personalNote.key !== noteKey}
                      onChange={(e) => handleSavePersonalNote(e.target.value)}
                      rows={8}
                      placeholder="Write your key takeaways, SQL/Python snippets, or questions for this lesson…"
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: 14,
                        borderRadius: 12,
                        border: '1px solid var(--sk-public-strong-line)',
                        fontSize: 14,
                        lineHeight: 1.6,
                        fontFamily: 'var(--font-body)',
                      }}
                    />
                  </div>
                ) : playerTab === 'attachments' && !selectedState.locked ? (
                  <div className="os-paper" style={{ padding: 20, display: 'grid', gap: 12 }}>
                    <strong style={{ fontSize: 15, color: 'var(--sk-public-ink)' }}>
                      Lesson Reference Materials &amp; Datasets
                    </strong>
                    <div
                      style={{
                        padding: '14px 16px',
                        borderRadius: 12,
                        border: '1px solid var(--sk-public-line)',
                        background: 'var(--sk-public-wash)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 14, color: 'var(--sk-public-ink)', display: 'block' }}>
                          {readyCourse.title} · Module 0{moduleIndex} Summary &amp; Rubric Guide
                        </strong>
                        <span style={{ fontSize: 12.5, color: 'var(--sk-public-muted)' }}>
                          Key formulas, syntax reference, and evaluation criteria for {selectedLesson.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPlayerTab('lesson')}
                        style={{
                          padding: '8px 14px',
                          borderRadius: 8,
                          border: '1px solid var(--sk-public-brand)',
                          background: 'var(--sk-public-tint)',
                          color: 'var(--sk-public-brand)',
                          fontSize: 12.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Open in Lesson View →
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="os-paper">
                    {selectedState.locked ? (
                      <LockedLessonState
                        lessonTitle={selectedLesson.title}
                        requiredLessonTitle={
                          selectedState.requiredLessonKey
                            ? allLessons.find((lesson) => lesson.id === selectedState.requiredLessonKey)?.title
                            : null
                        }
                        continueTitle={
                          allLessons.find((lesson) => isLessonUnlocked(lesson.id, allLessons, lessonStates) && !lessonStates[lesson.id]?.complete)?.title
                          ?? allLessons.find((lesson) => isLessonUnlocked(lesson.id, allLessons, lessonStates))?.title
                          ?? null
                        }
                        onContinue={() => {
                          const target = allLessons.find((lesson) => isLessonUnlocked(lesson.id, allLessons, lessonStates) && !lessonStates[lesson.id]?.complete)
                            ?? allLessons.find((lesson) => isLessonUnlocked(lesson.id, allLessons, lessonStates))
                          if (target) handleLessonSelect(target.id)
                        }}
                      />
                    ) : (
                      <LessonContentView
                        key={selectedLesson.id}
                        lesson={selectedLesson}
                        lessonState={selectedState}
                        accent={ACCENT}
                        onComplete={() => { void handleLessonComplete() }}
                        quizQuestions={selectedLesson.type === 'quiz' ? quizQuestions : undefined}
                        quizStatus={selectedLesson.type === 'quiz' ? quizStatus : undefined}
                        onQuizRetry={() => setQuizAttempt((value) => value + 1)}
                        onQuizSubmit={selectedLesson.type === 'quiz' ? handleQuizSubmit : undefined}
                        onAssignmentSubmit={selectedLesson.type === 'assignment' ? handleAssignmentSubmit : undefined}
                        assignment={
                          selectedLesson.type === 'assignment' && assignmentRecord?.lessonId === selectedLesson.id
                            ? assignmentRecord
                            : null
                        }
                        onAssignmentDraft={selectedLesson.type === 'assignment' ? handleAssignmentDraft : undefined}
                        lessonMedia={lessonMedia}
                        courseSlug={readyCourse.slug}
                      />
                    )}
                  </div>
                )}
                {actionError ? <p className="os-error" role="alert">{actionError}</p> : null}
                {!selectedState.locked ? (
                  <LessonNavigation
                    prev={prevUnlocked}
                    next={nextUnlocked}
                    nextPreview={next}
                    onNavigate={handleLessonSelect}
                    primaryAction={primaryAction}
                    hint={navHint}
                  />
                ) : null}
              </article>
            ) : (
              <div className="os-locked">
                <p className="os-eyebrow">Not found</p>
                <h2>This lesson is not in the course</h2>
                <p className="os-lead">Choose another lesson from the outline.</p>
              </div>
            )}
          </div>
        </main>

        {showAi && selectedLesson ? (
          <Suspense fallback={<SkylentAiFallback compact={aiCompact} />}>
            <SkylentAI
              key={selectedLesson.id}
              courseSlug={readyCourse.slug}
              lessonId={selectedLesson.id}
              lessonTitle={selectedLesson.title}
              lessonNumber={lessonIndex}
              lessonKind={selectedLesson.type}
              assessmentOpen={assessmentOpen}
              compact={aiCompact}
            />
          </Suspense>
        ) : null}
      </div>
    </div>
  )
}
