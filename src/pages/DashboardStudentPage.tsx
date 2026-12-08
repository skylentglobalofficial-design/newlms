import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { CatalogueContent } from './ProgramsPage'
import { AuthDashboardShell } from '../components/AuthDashboardShell'
import { LEARNER_NAV, LEARNER_MOBILE_NAV, LearnerNavIcon, learnerNavId } from '../components/learner/learner-nav'
import { useAuth } from '../context/AuthContext'
import { learnerErrorMessage } from '../components/lms/lms-utils'
import { useLmsDashboard } from '../hooks/useLms'
import {
  canOpenEnrollment,
  fetchLmsEnrollments,
  type ApiEnrollmentSummary,
} from '../lib/lms-api'
import { myCourseRows } from '../lib/my-courses'
import CareerRiseCard from '../components/learner/CareerRiseCard'
import { findProjectForCourse, listLearnerProjects, learnerProjectPath, projectStatusLabel, type ProjectSummary } from '../lib/projects-api'
import { fetchMyCertificates, issueCertificate, issueProgrammeCertificate, type SkylentCertificate } from '../lib/skylent-api'
import { fetchSkylentAiStatus } from '../lib/skylent-ai-api'
import ElixirWalletPanel from '../components/learner/ElixirWallet'
import { computeLearnerExecutionStreak } from '../lib/execution-streak'
import { truthOf } from '../lib/truth'
import { courseProductProfile } from '../lib/course-product'
import { dashboardSqlLabHref, practiceEnvironmentForCourse } from '../lib/practice-environments'
import { isAuthoredCourse } from '../lib/authored-courses'
import { AiMark, AI_NAME, ArrowRight, TruthChip } from '../components/skylent/primitives'
import analyticsVisual from '@/assets/site/home/program-analytics-800.webp'
import productVisual from '@/assets/site/home/program-product-800.webp'
import scienceVisual from '@/assets/site/degree-computing.jpg'
import webVisual from '@/assets/site/home/program-web-800.webp'
import aiVisual from '@/assets/site/program-ai.jpg'
import sqlVisual from '@/assets/site/program-library.jpg'
import './LearnWorkspace.css'
import './StudentHome.css'
import { SkyAIExperience } from './home/SkyAIExperience'
import { LabsContent } from './LabsPage'

const CACHE_ENROLLMENTS_KEY = 'skylent_cache_enrollments_v1'
const CACHE_PROJECTS_KEY = 'skylent_cache_projects_v1'
const CACHE_CERTS_KEY = 'skylent_cache_certs_v1'

let memEnrollments: ApiEnrollmentSummary[] | null = null
let memProjects: ProjectSummary[] | null = null
let memCerts: SkylentCertificate[] | null = null

function readCache<T>(key: string, mem: T | null): T | null {
  if (mem) return mem
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function writeCache<T>(key: string, value: T) {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore storage errors
  }
}

function courseThumbForSlug(slug?: string | null): string {
  switch (slug) {
    case 'product-management': return productVisual
    case 'python-programming': return sqlVisual
    case 'data-science-ai': return scienceVisual
    case 'generative-ai': return aiVisual
    case 'full-stack-web': return webVisual
    default: return analyticsVisual
  }
}

function ProgressRing({
  percent,
  size = 54,
  stroke = 5,
  color = 'var(--sk-public-brand,#5142b5)',
  label,
}: {
  percent: number
  size?: number
  stroke?: number
  color?: string
  label?: string
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (clamped / 100) * circumference
  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--sk-public-line,#e2e8f0)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </svg>
      <span style={{ position: 'absolute', fontSize: size >= 90 ? 18 : 11.5, fontWeight: 600, color: 'var(--sk-public-ink,#0f172a)', fontFamily: 'var(--font-mono)' }}>
        {label ?? `${clamped}%`}
      </span>
    </div>
  )
}

function looksLikeFullName(name: string): boolean {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return parts.length >= 2 && !name.includes('@')
}

function CertificateName() {
  const { user, updateDisplayName } = useAuth()
  const current = user?.name || ''
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(current)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [localLockedUntil, setLocalLockedUntil] = useState<string | null>(() => {
    if (typeof window === 'undefined' || !user?.id) return null
    try {
      return window.localStorage.getItem(`skylent:name-locked-until:${user.id}`)
    } catch {
      return null
    }
  })
  if (!user) return null
  const complete = looksLikeFullName(current)
  const effectiveLockedUntil = user.nameChangeLockedUntil || localLockedUntil
  const isLocked = Boolean(
    effectiveLockedUntil && new Date(effectiveLockedUntil).getTime() > Date.now(),
  )
  const lockedDateLabel = effectiveLockedUntil
    ? new Date(effectiveLockedUntil).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : ''

  async function save() {
    const next = draft.trim().replace(/\s+/g, ' ')
    if (!looksLikeFullName(next)) {
      setError('Enter your first and last name as they should appear on a certificate.')
      return
    }
    if (next.toLowerCase() === current.trim().toLowerCase()) {
      setEditing(false)
      return
    }
    setSaving(true)
    setError(null)
    try {
      await updateDisplayName(next)
      const sixMonthsLater = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString()
      setLocalLockedUntil(sixMonthsLater)
      try {
        window.localStorage.setItem(`skylent:name-locked-until:${user?.id ?? ''}`, sixMonthsLater)
      } catch {
        // ignore
      }
      setEditing(false)
    } catch (err) {
      setError(learnerErrorMessage(err, 'Your name could not be saved. Try again in a moment.'))
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="sh-row sh-name">
      {editing ? (
        <form className="sh-name-form" onSubmit={(event) => { event.preventDefault(); void save() }}>
          <label htmlFor="sh-cert-name" className="sh-note">Full name on certificates</label>
          <p style={{ margin: '4px 0 8px', fontSize: 12, color: '#b45309', background: '#fffbeb', border: '1px solid #fde68a', padding: '8px 10px', borderRadius: 8, fontWeight: 600 }}>
            Note: To prevent certificate misuse, your account &amp; certificate name can only be changed once every 6 months (180 days). Please verify your spelling carefully before saving.
          </p>
          <input id="sh-cert-name" className="sh-name-input" value={draft} maxLength={120} autoComplete="name" onChange={(event) => setDraft(event.target.value)} />
          <div className="sh-name-actions">
            <button type="submit" className="os-btn os-btn-primary" disabled={saving}>{saving ? 'Saving & Locking…' : 'Save name (Locks for 6 months)'}</button>
            <button type="button" className="os-btn os-btn-ghost" disabled={saving} onClick={() => { setEditing(false); setDraft(current); setError(null) }}>Cancel</button>
          </div>
          {error ? <span className="os-error" role="alert">{error}</span> : null}
        </form>
      ) : (
        <>
          <div className="sh-row-main">
            <strong>Name on certificates: {current || 'not set'}</strong>
            <span className="sh-note">
              {isLocked
                ? `Certificates print this name. Name change is locked for 6 months (until ${lockedDateLabel}) to prevent certificate misuse.`
                : complete
                  ? 'Certificates print this name. (Can only be changed once every 6 months)'
                  : 'A certificate needs your first and last name.'}
            </span>
          </div>
          {isLocked ? (
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                padding: '5px 10px',
                borderRadius: 999,
                background: 'var(--sk-public-subtle,#f1f5f9)',
                color: 'var(--sk-public-muted,#475569)',
                whiteSpace: 'nowrap',
              }}
              title={`Next name change allowed after ${lockedDateLabel}`}
            >
              Locked until {lockedDateLabel}
            </span>
          ) : (
            <button type="button" className="os-link sh-row-link" onClick={() => { setDraft(current); setEditing(true) }}>
              {complete ? 'Change (1x / 6M)' : 'Add full name'}
            </button>
          )}
        </>
      )}
    </div>
  )
}

type Loaded<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error' }
type AiAvailability = 'checking' | 'available' | 'unavailable' | 'unknown'
type StudentTabId = 'overview' | 'courses' | 'explore' | 'projects' | 'certificates' | 'wallet' | 'profile' | 'skyai'

function ListError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="sh-empty sh-list-error" role="status">
      <span>{what} could not be loaded.</span>
      <button type="button" className="os-link" onClick={onRetry}>Try again</button>
    </div>
  )
}

function formatDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function Skeleton() {
  return (
    <div className="sh-skeleton" role="status" aria-label="Loading your learning">
      <span className="os-skeleton" style={{ width: 120 }} />
      <span className="os-skeleton" style={{ height: 30, width: 'min(420px, 80%)' }} />
      <span className="os-skeleton" style={{ height: 168 }} />
      <span className="os-skeleton" style={{ height: 96 }} />
      <span className="os-skeleton" style={{ height: 96 }} />
    </div>
  )
}

/**
 * Full-Viewport Portal Plan Selection Modal (z-index: 99999)
 * Never clipped by .auth-shell-rail (z-index: 120) and closes automatically on sidebar navigation, Escape, or backdrop click.
 */
function LearnerProfileSettingsSection() {
  const { user } = useAuth()
  const storageKey = user?.id ? `skylent:learner-prof-details:${user.id}` : "skylent:learner-prof-details:default"
  const [savedToast, setSavedToast] = useState(false)
  const [prof, setProf] = useState<{
    phone: string
    phoneLocked: boolean
    status: string
    organization: string
    roleOrDegree: string
    graduationYear: string
    targetTrack: string
    linkedinUrl: string
    githubUrl: string
  }>(() => {
    const fallback = {
      phone: "",
      phoneLocked: false,
      status: "",
      organization: "",
      roleOrDegree: "",
      graduationYear: "",
      targetTrack: "",
      linkedinUrl: "",
      githubUrl: "",
    }
    if (typeof window === "undefined") return fallback
    try {
      const raw = window.localStorage.getItem(storageKey)
      if (!raw) return fallback
      return { ...fallback, ...(JSON.parse(raw) as Record<string, unknown>) }
    } catch {
      return fallback
    }
  })

  if (!user) return null

  function handleSaveProf(e: React.FormEvent) {
    e.preventDefault()
    const cleanPhone = prof.phone.replace(/\D/g, "").slice(-10)
    const next = {
      ...prof,
      phone: cleanPhone.length === 10 ? cleanPhone : prof.phone,
      phoneLocked: false,
    }
    setProf(next)
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // ignore
    }
    setSavedToast(true)
    window.setTimeout(() => setSavedToast(false), 3000)
  }

  return (
    <section id="profile-settings" aria-label="My Profile and Account Settings" style={{ display: "grid", gap: 20 }}>
      <div
        style={{
          padding: "22px 24px",
          borderRadius: 16,
          background: "linear-gradient(135deg, var(--sk-public-tint,#f5f3ff) 0%, #ffffff 65%)",
          border: "1px solid var(--sk-public-line,#e2e8f0)",
          borderTop: "3px solid var(--sk-public-brand,#5142b5)",
          color: "var(--sk-public-ink,#0f172a)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: "rgba(255,255,255,0.16)",
              border: "1.5px solid rgba(255,255,255,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
              fontWeight: 600,
            }}
          >
            {user.avatar || "LR"}
          </div>
          <div>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--sk-public-brand)" }}>
              Account &amp; Profile Settings
            </span>
            <h2 style={{ margin: "4px 0 2px", fontSize: 22, color: "var(--sk-public-ink,#0f172a)" }}>{user.name}</h2>
            <span style={{ fontSize: 13, color: "var(--sk-public-muted,#475569)" }}>{user.email}</span>
          </div>
        </div>
        <Link
          to="/account/password"
          style={{
            padding: "10px 16px",
            borderRadius: 10,
            background: "#ffffff",
            color: "var(--sk-public-ink,#0f172a)",
            fontSize: 13,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          Change Password (3-Month Policy)
        </Link>
      </div>

      {/* 1. Certificate Name (6-Month Lock) & Registered Email/Mobile Lock */}
      <div className="sh-card">
        <header className="sh-card-head">
          <h2>Account identity</h2>
        </header>
        <CertificateName />
        <p className="sh-body">Professional and contact details below are saved on this browser only. They do not change your verified sign-in identity.</p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 14,
            marginTop: 14,
          }}
        >
          <div style={{ padding: "12px 14px", borderRadius: 12, background: "var(--sk-public-wash,#f8fafc)", border: "1px solid var(--sk-public-line,#e2e8f0)" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--sk-public-muted,#64748b)", textTransform: "uppercase", display: "block" }}>
              Registered Email Address (Locked)
            </span>
            <strong style={{ fontSize: 14, color: "var(--sk-public-ink,#0f172a)", display: "block", marginTop: 4 }}>{user.email}</strong>
            <span style={{ fontSize: 11.5, color: "#059669", fontWeight: 600 }}>Permanently bound to this account</span>
          </div>
          <div style={{ padding: "12px 14px", borderRadius: 12, background: "var(--sk-public-wash,#f8fafc)", border: "1px solid var(--sk-public-line,#e2e8f0)" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--sk-public-muted,#64748b)", textTransform: "uppercase", display: "block" }}>
              Contact number (+91) · local profile
            </span>
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                <input
                  type="tel"
                  maxLength={10}
                  value={prof.phone}
                  onChange={(e) => setProf({ ...prof, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                  placeholder="Enter 10-digit mobile"
                  style={{ flex: 1, padding: "7px 10px", borderRadius: 8, border: "1px solid var(--sk-public-strong-line,#cbd5e1)", fontSize: 13 }}
                />
              </div>
            <small className="sh-note">Saved on this device only, not verified by OTP.</small>
          </div>
        </div>
      </div>

      {/* 2. Professional & Academic Details */}
      <form className="sh-card" onSubmit={handleSaveProf}>
        <header className="sh-card-head">
          <h2>Professional &amp; academic details</h2>
          {savedToast ? (
            <span style={{ fontSize: 12.5, fontWeight: 700, color: "#059669" }}>✓ Saved on this device</span>
          ) : null}
        </header>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            gap: 14,
            marginBottom: 16,
          }}
        >
          <label style={{ display: "grid", gap: 5, fontSize: 12.5, fontWeight: 700, color: "var(--sk-public-ink,#334155)" }}>
            Current Status
            <select
              value={prof.status}
              onChange={(e) => setProf({ ...prof, status: e.target.value })}
              style={{ padding: "9px 12px", borderRadius: 10, border: "1px solid var(--sk-public-strong-line,#cbd5e1)", fontSize: 13.5, background: "#ffffff" }}
            >
              <option value="">Select your current status</option>
              <option value="College Student / Final Year">College Student / Final Year</option>
              <option value="Recent Graduate / Job Seeker">Recent Graduate / Job Seeker</option>
              <option value="Working Professional (1-3 Yrs)">Working Professional (1-3 Yrs)</option>
              <option value="Working Professional (3+ Yrs)">Working Professional (3+ Yrs)</option>
            </select>
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12.5, fontWeight: 700, color: "var(--sk-public-ink,#334155)" }}>
            College / University or Company Name
            <input
              type="text"
              value={prof.organization}
              onChange={(e) => setProf({ ...prof, organization: e.target.value })}
              placeholder="e.g. NIT Rourkela / TCS"
              style={{ padding: "9px 12px", borderRadius: 10, border: "1px solid var(--sk-public-strong-line,#cbd5e1)", fontSize: 13.5 }}
            />
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12.5, fontWeight: 700, color: "var(--sk-public-ink,#334155)" }}>
            Degree / Branch or Job Role
            <input
              type="text"
              value={prof.roleOrDegree}
              onChange={(e) => setProf({ ...prof, roleOrDegree: e.target.value })}
              placeholder="e.g. B.Tech CSE / Data Analyst"
              style={{ padding: "9px 12px", borderRadius: 10, border: "1px solid var(--sk-public-strong-line,#cbd5e1)", fontSize: 13.5 }}
            />
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12.5, fontWeight: 700, color: "var(--sk-public-ink,#334155)" }}>
            Graduation Year
            <input
              type="text"
              value={prof.graduationYear}
              onChange={(e) => setProf({ ...prof, graduationYear: e.target.value })}
              placeholder="e.g. 2026"
              style={{ padding: "9px 12px", borderRadius: 10, border: "1px solid var(--sk-public-strong-line,#cbd5e1)", fontSize: 13.5 }}
            />
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12.5, fontWeight: 700, color: "var(--sk-public-ink,#334155)" }}>
            LinkedIn Profile URL
            <input
              type="url"
              value={prof.linkedinUrl}
              onChange={(e) => setProf({ ...prof, linkedinUrl: e.target.value })}
              placeholder="https://linkedin.com/in/yourname"
              style={{ padding: "9px 12px", borderRadius: 10, border: "1px solid var(--sk-public-strong-line,#cbd5e1)", fontSize: 13.5 }}
            />
          </label>
          <label style={{ display: "grid", gap: 5, fontSize: 12.5, fontWeight: 700, color: "var(--sk-public-ink,#334155)" }}>
            GitHub / Portfolio URL
            <input
              type="url"
              value={prof.githubUrl}
              onChange={(e) => setProf({ ...prof, githubUrl: e.target.value })}
              placeholder="https://github.com/yourname"
              style={{ padding: "9px 12px", borderRadius: 10, border: "1px solid var(--sk-public-strong-line,#cbd5e1)", fontSize: 13.5 }}
            />
          </label>
        </div>
        <button type="submit" className="os-btn os-btn-primary">
          Save details on this device
        </button>
      </form>

      {/* 3. 3-Month (90-Day) Mandatory Password Auto-Rotation Policy Card */}
      <div className="sh-card" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 14 }}>
        <div>
          <strong style={{ fontSize: 15.5, color: "var(--sk-public-ink,#0f172a)", display: "block" }}>
            Password security
          </strong>
          <span className="sh-note">
            Update your account password using the secure password settings.
          </span>
        </div>
        <Link className="os-btn os-btn-primary" to="/account/password" style={{ textDecoration: "none" }}>
          Update Password →
        </Link>
      </div>
    </section>
  )
}

export default function DashboardStudentPage() {
  const { user, ready } = useAuth()
  const { workspace, course, loading, error, reload } = useLmsDashboard()
  const navigate = useNavigate()
  const { pathname, hash, search } = useLocation()
  const activeNav = learnerNavId(pathname, hash)
  const studentTab: StudentTabId = ({
    'my-courses': 'courses', 'projects': 'projects', 'explore-programmes': 'explore',
    'skyai': 'skyai', 'certificates': 'certificates', 'wallet': 'wallet', 'settings': 'profile',
  } as Record<string, StudentTabId>)[activeNav] ?? 'overview'
  const [courseFilter, setCourseFilter] = useState<'all' | 'in_progress' | 'completed'>('all')

  const [enrollments, setEnrollments] = useState<Loaded<ApiEnrollmentSummary[]>>(() => {
    const cached = readCache(CACHE_ENROLLMENTS_KEY, memEnrollments)
    return cached ? { status: 'ready', data: cached } : { status: 'loading' }
  })
  const [projects, setProjects] = useState<Loaded<ProjectSummary[]>>(() => {
    const cached = readCache(CACHE_PROJECTS_KEY, memProjects)
    return cached ? { status: 'ready', data: cached } : { status: 'loading' }
  })
  const [certificates, setCertificates] = useState<Loaded<SkylentCertificate[]>>(() => {
    const cached = readCache(CACHE_CERTS_KEY, memCerts)
    return cached ? { status: 'ready', data: cached } : { status: 'loading' }
  })
  const [claiming, setClaiming] = useState<string | null>(null)
  const [claimError, setClaimError] = useState<{ slug: string; message: string } | null>(null)
  const [_aiStatus, setAiStatus] = useState<AiAvailability>('available')
  const [listsKey, setListsKey] = useState(0)

  const paymentCancelled = useMemo(() => {
    const params = new URLSearchParams(search)
    return params.get('payment') === 'cancelled' || params.get('payment') === 'failed'
  }, [search])

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) }, [hash, pathname])

  const loadLists = useCallback((signal: AbortSignal) => {
    void fetchLmsEnrollments()
      .then((data) => {
        if (!signal.aborted) {
          memEnrollments = data
          writeCache(CACHE_ENROLLMENTS_KEY, data)
          setEnrollments({ status: 'ready', data })
        }
      })
      .catch(() => {
        if (!signal.aborted) {
          setEnrollments((prev) => (prev.status === 'ready' ? prev : { status: 'error' }))
        }
      })

    void listLearnerProjects(signal)
      .then((data) => {
        if (!signal.aborted) {
          memProjects = data
          writeCache(CACHE_PROJECTS_KEY, data)
          setProjects({ status: 'ready', data })
        }
      })
      .catch(() => {
        if (!signal.aborted) {
          setProjects((prev) => (prev.status === 'ready' ? prev : { status: 'error' }))
        }
      })

    void fetchMyCertificates(signal)
      .then((data) => {
        if (!signal.aborted) {
          memCerts = data
          writeCache(CACHE_CERTS_KEY, data)
          setCertificates({ status: 'ready', data })
        }
      })
      .catch(() => {
        if (!signal.aborted) {
          setCertificates((prev) => (prev.status === 'ready' ? prev : { status: 'error' }))
        }
      })
  }, [])

  // Do NOT include `workspace` in dependencies here — otherwise when `workspace` finishes loading,
  // it aborts the in-flight `fetchLmsEnrollments()` and restarts it, causing a 3-4s skeleton delay!
  useEffect(() => {
    if (!user?.id) return
    const controller = new AbortController()
    loadLists(controller.signal)
    return () => controller.abort()
  }, [user?.id, loadLists, listsKey])

  const retryLists = useCallback(() => {
    setEnrollments({ status: 'loading' })
    setProjects({ status: 'loading' })
    setCertificates({ status: 'loading' })
    setListsKey((value) => value + 1)
  }, [])

  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    void fetchSkylentAiStatus(controller.signal)
      .then((status) => { if (!controller.signal.aborted) setAiStatus(status.available ? 'available' : 'unavailable') })
      .catch(() => { if (!controller.signal.aborted) setAiStatus('unavailable') })
    return () => controller.abort()
  }, [user])

  async function claimCertificate(courseSlug: string) {
    setClaiming(courseSlug)
    setClaimError(null)
    try {
      const issued = await issueCertificate(courseSlug)
      setCertificates((current) => ({
        status: 'ready',
        data: [issued, ...(current.status === 'ready' ? current.data.filter((item) => item.code !== issued.code) : [])],
      }))
    } catch (err) {
      setClaimError({ slug: courseSlug, message: learnerErrorMessage(err, 'The certificate could not be issued right now. Try again in a moment.') })
    } finally {
      setClaiming(null)
    }
  }

  async function claimProgrammeMasterCertificate(programSlug: string) {
    const key = `programme:${programSlug}`
    setClaiming(key)
    setClaimError(null)
    try {
      const issued = await issueProgrammeCertificate(programSlug)
      setCertificates((current) => ({
        status: 'ready',
        data: [issued, ...(current.status === 'ready' ? current.data.filter((item) => item.code !== issued.code) : [])],
      }))
    } catch (err) {
      setClaimError({ slug: key, message: learnerErrorMessage(err, 'The programme master certificate could not be issued right now. Try again in a moment.') })
    } finally {
      setClaiming(null)
    }
  }

  const crumbSection =
    studentTab === 'skyai' ? 'SkyAI' : studentTab === 'profile'
      ? 'My Profile & Settings'
      : studentTab === 'courses'
        ? 'My Courses'
        : studentTab === 'explore'
          ? 'Explore Programmes'
          : studentTab === 'projects'
            ? 'Projects & Labs'
            : studentTab === 'certificates'
              ? 'Certificates & Proof'
              : studentTab === 'wallet'
                ? 'Learning Credits'
                : 'Dashboard'

  const effectiveActiveNav = activeNav

  const shell = {
    themeId: 'data-science' as const,
    workspace: 'learning' as const,
    workspaceLabel: 'My learning',
    roleLabel: user?.role === 'superadmin' ? 'Superadmin' : user?.role === 'admin' ? 'Admin' : 'Learner',
    navItems: LEARNER_NAV,
    bottomNavItems: LEARNER_MOBILE_NAV,
    activeNav: effectiveActiveNav,
    onNavChange: () => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) },
    renderNavIcon: (id: string) => <LearnerNavIcon id={id} />,
    bar: (
      <strong style={{ fontSize: 15, fontWeight: 700, color: 'var(--sk-public-ink,#0f172a)' }}>{crumbSection}</strong>
    ),
  }

  if (!ready || !user) return null

  if (error && !workspace && studentTab === 'overview') {
    return (
      <AuthDashboardShell {...shell}>
        <div className="sh sh-state" id="student-learning">
          <p className="os-eyebrow">My Courses</p>
          {error === 'Sign in to continue.' ? (
            <>
              <h1>Your session has ended</h1>
              <p className="os-lead">Sign in again to see your learning. Nothing has been lost.</p>
              <div className="os-actions">
                <Link className="os-btn os-btn-primary" to="/login" state={{ returnTo: '/dashboard/student' }}>Sign in</Link>
              </div>
            </>
          ) : (
            <>
              <h1>Your learning could not be loaded</h1>
              <p className="os-lead">{learnerErrorMessage(new Error(error))}</p>
              <div className="os-actions">
                <button type="button" className="os-btn os-btn-primary" onClick={() => void reload()}>Try again</button>
              </div>
            </>
          )}
        </div>
      </AuthDashboardShell>
    )
  }

  if (loading && !workspace && enrollments.status !== 'ready' && studentTab === 'overview') {
    return (
      <AuthDashboardShell {...shell}>
        <div className="sh"><Skeleton /></div>
      </AuthDashboardShell>
    )
  }

  const enrolmentRows = enrollments.status === 'ready' ? enrollments.data : []
  const certificateRows = certificates.status === 'ready' ? certificates.data : []
  const projectRows = projects.status === 'ready' ? projects.data : []

  // Immediate fallback to workspace.course while enrollments list is still fetching so My Courses never shows a grey skeleton!
  const allMyCourses = (() => {
    const rows = myCourseRows(enrolmentRows)
    if (rows.length > 0) return rows
    if (course && workspace) {
      return [
        {
          key: `ws:${course.slug}`,
          slug: course.slug,
          title: course.title,
          status: workspace.progress.allComplete ? ('completed' as const) : ('active' as const),
          progressPct: workspace.progress.progressPct,
          completedCount: workspace.progress.completedCount,
          totalLessons: workspace.progress.totalLessons,
          programmeName: null,
        },
      ]
    }
    return []
  })()

  const filteredMyCourses = allMyCourses.filter((row) => {
    if (courseFilter === 'completed') return row.status === 'completed' || (row.progressPct ?? 0) >= 100
    if (courseFilter === 'in_progress') return row.status !== 'completed' && (row.progressPct ?? 0) < 100
    return true
  })

  const pageHeading = (
    <header className="student-page-heading">
      <div><p className="student-page-eyebrow">My learning</p>
        <h1>{studentTab === 'overview' ? `Welcome, ${user.name.split(/\s+/)[0] || 'learner'}` : crumbSection}</h1>
        <p>{({
          overview: 'Pick up where you left off and make progress at your own pace.',
          courses: 'Your enrolled courses, progress and learning materials.',
          explore: 'Find your next course in the current published catalogue.',
          projects: 'Practise your skills and build work you can explain.',
          skyai: 'Get guidance inside your lessons, or explore prepared examples.',
          certificates: 'Your issued certificates and eligible awards.',
          wallet: 'Manage your learning credits and available resources.',
          profile: 'Manage your account, professional details and security.',
        } satisfies Record<StudentTabId, string>)[studentTab]}</p>
      </div>
      {studentTab === 'overview' ? <Link className="student-heading-action" to="/dashboard/student#explore-programmes">Explore courses <ArrowRight /></Link> : null}
    </header>
  )
  const exploreProgrammesSection = (
    <section id="explore-programmes" aria-label="Explore programmes inside your dashboard">
      {paymentCancelled ? <p className="student-notice" role="status">Payment was not completed. Check your order status before trying again.</p> : null}
      <CatalogueContent embedded />
    </section>
  )

  const myLearning = (
    <section
      className={studentTab === 'courses' ? 'sh-card student-course-list student-course-list--full' : 'sh-card student-course-list'}
      aria-labelledby="sh-my-learning"
    >
      <header className="sh-card-head" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 id="sh-my-learning">My Courses</h2>
          <span className="sh-note">{allMyCourses.length} {allMyCourses.length === 1 ? 'enrolled course' : 'enrolled courses'}</span>
        </div>
        <div className="student-course-filters" role="group" aria-label="Filter enrolled courses">
          {[
            { id: 'all' as const, label: 'All' },
            { id: 'in_progress' as const, label: 'In Progress' },
            { id: 'completed' as const, label: 'Completed' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={courseFilter === f.id}
              onClick={() => setCourseFilter(f.id)}
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                border: courseFilter === f.id ? '1.5px solid var(--sk-public-brand,#5142b5)' : '1px solid var(--sk-public-strong-line,#cbd5e1)',
                background: courseFilter === f.id ? 'var(--sk-public-tint,#f5f3ff)' : '#ffffff',
                color: courseFilter === f.id ? 'var(--sk-public-brand,#5142b5)' : 'var(--sk-public-muted,#475569)',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>
      {enrollments.status === 'loading' && allMyCourses.length === 0 ? (
        <div className="sh-row"><span className="os-skeleton" style={{ width: '60%' }} /></div>
      ) : enrollments.status === 'error' && allMyCourses.length === 0 ? (
        <ListError what="Your enrolments" onRetry={retryLists} />
      ) : filteredMyCourses.length === 0 ? (
        <p className="sh-empty">
          No courses match this filter yet.{' '}
          <button
            type="button"
            className="os-link"
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit' }}
            onClick={() => navigate('/dashboard/student#explore-programmes')}
          >
            Explore programmes
          </button>{' '}
          or <Link className="os-link" to="/programmes">view public catalogue</Link>.
        </p>
      ) : (
        <div className="student-course-grid">
          {filteredMyCourses.map((item) => {
            const title = item.title
            const pct = item.progressPct
            const completed = item.completedCount
            const total = item.totalLessons
            const openHref = canOpenEnrollment(item.status) && item.slug ? `/learn/${item.slug}` : null
            const thumb = courseThumbForSlug(item.slug)
            return (
              <article key={item.key} className="student-enrolled-card">
                <div className="student-enrolled-card__main">
                  <img
                    src={thumb}
                    alt={title}
                    className="student-enrolled-card__image"
                  />
                  <div>
                    <strong style={{ fontSize: 15.5, color: 'var(--sk-public-ink,#0f172a)', display: 'block', marginBottom: 3 }}>{title}</strong>
                    <span style={{ fontSize: 12.5, color: 'var(--sk-public-muted,#64748b)', display: 'block' }}>
                      {item.programmeName ? `${item.programmeName} · ` : ''}
                      {completed !== null && total !== null ? `${completed}/${total} lessons completed` : 'Progress not available yet'}
                    </span>
                  </div>
                </div>
                <div className="student-enrolled-card__actions">
                  {pct !== null ? <ProgressRing percent={pct} size={46} stroke={4.5} /> : null}
                  {openHref ? (
                    <Link
                      className="os-btn os-btn-primary"
                      to={openHref}
                      style={{ textDecoration: 'none', padding: '9px 16px', borderRadius: 10, fontSize: 13, fontWeight: 700 }}
                    >
                      {item.status === 'completed' || pct === 100 ? 'Review course' : completed !== null && completed > 0 ? 'Resume learning' : 'Open course'} <ArrowRight />
                    </Link>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )

  const issuedFor = (slug: string, title: string) =>
    certificateRows.some((cert) => (cert.courseSlug ? cert.courseSlug === slug : cert.courseTitle === title))
  const claimable: Array<{ key: string; courseSlug: string; courseTitle: string }> = []
  const claimableProgrammes: Array<{ key: string; programSlug: string; programName: string }> = []
  const seenClaims = new Set<string>()
  const seenProgrammeClaims = new Set<string>()
  for (const item of enrolmentRows) {
    const linked = item.courses ?? []
    if (linked.length > 0) {
      for (const courseRow of linked) {
        if (!isAuthoredCourse(courseRow.slug) || !courseRow.progress.allComplete) continue
        if (issuedFor(courseRow.slug, courseRow.title) || seenClaims.has(courseRow.slug)) continue
        seenClaims.add(courseRow.slug)
        claimable.push({ key: `${item.id}:${courseRow.slug}`, courseSlug: courseRow.slug, courseTitle: courseRow.title })
      }
      const authoredLinked = linked.filter((courseRow) => isAuthoredCourse(courseRow.slug))
      if (
        item.programSlug &&
        authoredLinked.length > 0 &&
        authoredLinked.every((courseRow) => courseRow.progress.allComplete) &&
        !seenProgrammeClaims.has(item.programSlug) &&
        !certificateRows.some((cert) => (cert.code.includes('-PGM') || cert.code.includes('-PRG-')) && cert.courseTitle === (item.programName ?? item.programSlug))
      ) {
        seenProgrammeClaims.add(item.programSlug)
        claimableProgrammes.push({
          key: `prg:${item.id}:${item.programSlug}`,
          programSlug: item.programSlug,
          programName: item.programName ?? item.programSlug,
        })
      }
      continue
    }
    if (
      item.certificateEligible &&
      item.courseSlug &&
      !item.programSlug &&
      isAuthoredCourse(item.courseSlug) &&
      !issuedFor(item.courseSlug, item.courseTitle ?? '') &&
      !seenClaims.has(item.courseSlug)
    ) {
      seenClaims.add(item.courseSlug)
      claimable.push({ key: item.id, courseSlug: item.courseSlug, courseTitle: item.courseTitle ?? item.courseSlug })
    }
  }

  const evidence = (
    <section className="sh-card sh-proof" id="student-evidence" aria-labelledby="sh-evidence">
      <header className="sh-card-head">
        <h2 id="sh-evidence">Evidence and certificates</h2>
        {certificates.status === 'ready' ? <TruthChip state={truthOf('certificates')} /> : null}
      </header>
      {certificates.status === 'loading' ? (
        <div className="sh-row"><span className="os-skeleton" style={{ width: '50%' }} /></div>
      ) : certificates.status === 'error' ? (
        <ListError what="Your certificates" onRetry={retryLists} />
      ) : (
        <>
          {certificateRows.length > 0 ? (
            <ul className="sh-rows">
              {certificateRows.map((cert) => (
                <li key={cert.code} className="sh-row">
                  <div className="sh-row-main">
                    <strong>{cert.courseTitle}</strong>
                    <span className="sh-note">{cert.code} · issued {formatDate(cert.issuedAt)}</span>
                  </div>
                  {cert.revoked ? (
                    <span className="os-status is-idle">Revoked</span>
                  ) : (
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <a
                        className="os-link sh-row-link"
                        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`https://skylent.live/verify/${cert.code}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Share ${cert.courseTitle} certificate on LinkedIn`}
                      >
                        Share on LinkedIn ↗
                      </a>
                      <Link className="os-link sh-row-link" to={`/verify/${cert.code}`} aria-label={`Verify the ${cert.courseTitle} certificate`}>
                        Verify <ArrowRight />
                      </Link>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          <CertificateName />
          {claimableProgrammes.map((prog) => {
            const claimKey = `programme:${prog.programSlug}`
            return (
              <div key={prog.key} className="sh-row sh-claim">
                <div className="sh-row-main">
                  <strong>{prog.programName} · Programme Master Certificate</strong>
                  <span className="sh-note">Every course in this programme is complete. Claim your Programme Master Certificate.</span>
                  {claimError?.slug === claimKey ? (
                    <span className="os-error" role="alert">{claimError.message}</span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="os-btn os-btn-primary"
                  disabled={claiming !== null}
                  onClick={() => void claimProgrammeMasterCertificate(prog.programSlug)}
                >
                  {claiming === claimKey ? 'Issuing…' : 'Claim Master Certificate'}
                </button>
              </div>
            )
          })}
          {claimable.map((item) => (
            <div key={item.key} className="sh-row sh-claim">
              <div className="sh-row-main">
                <strong>{item.courseTitle}</strong>
                <span className="sh-note">Every lesson in this course is complete. No certificate issued yet.</span>
                {claimError?.slug === item.courseSlug ? (
                  <span className="os-error" role="alert">{claimError.message}</span>
                ) : null}
              </div>
              <button
                type="button"
                className="os-btn os-btn-primary"
                disabled={claiming !== null}
                onClick={() => void claimCertificate(item.courseSlug)}
              >
                {claiming === item.courseSlug ? 'Issuing…' : 'Claim certificate'}
              </button>
            </div>
          ))}
          {certificateRows.length === 0 && claimable.length === 0 && claimableProgrammes.length === 0 ? (
            <p className="sh-empty">No certificates yet. Complete your course requirements to see any eligible certificate.</p>
          ) : null}
        </>
      )}
      <p className="sh-foot">
        Project evidence is kept in your Career Portfolio.{' '}
        <Link className="os-link" to="/career-os/projects">View your projects <ArrowRight /></Link>
      </p>
    </section>
  )

  const upcomingEventsWidget = (
    <section className="sh-card student-events" aria-label="Events and workshops">
      <header className="sh-card-head"><h2>Events &amp; workshops</h2></header>
      <p className="sh-body">See the published schedule for upcoming sessions and registration details.</p>
      <p className="sh-foot"><Link className="os-link" to="/events">View schedule <ArrowRight /></Link></p>
    </section>
  )

  if (!course || !workspace) {
    return (
      <AuthDashboardShell {...shell}>
        <div className="sh student-workspace" data-student-view={studentTab}>
          {pageHeading}
          {studentTab === 'skyai' ? (
            <SkyAIExperience embedded />
          ) : studentTab === 'projects' ? (
            <LabsContent embedded />
          ) : studentTab === 'profile' ? (
            <LearnerProfileSettingsSection />
          ) : studentTab === 'wallet' ? (
            <section className="sh-card" aria-label="Elixir wallet"><ElixirWalletPanel /></section>
          ) : studentTab === 'certificates' ? (
            <div className="sh-stack">{evidence}</div>
          ) : studentTab === 'courses' ? (
            myLearning
          ) : studentTab === 'explore' ? (
            exploreProgrammesSection
          ) : (
            <><section className="student-welcome-empty"><div><p className="student-page-eyebrow">Your next step</p><h2>Your learning journey starts here.</h2><p>Choose a course to begin. Enrolled courses and their progress will appear in My Courses.</p><Link className="os-btn os-btn-primary" to="/dashboard/student#explore-programmes">Explore courses <ArrowRight /></Link></div><img className="student-welcome-photo" src="/images/skylent-learner-stock.jpg" alt="" draggable={false} loading="lazy" /></section><div className="student-overview-grid">{myLearning}{upcomingEventsWidget}</div></>
          )}
        </div>
      </AuthDashboardShell>
    )
  }

  const allLessons = course.modules.flatMap((module) => module.lessons)
  const resume = workspace.resume
  const resumeLesson = allLessons.find((lesson) => lesson.id === resume.lessonId) ?? null
  const resumeNumber = resumeLesson ? allLessons.findIndex((lesson) => lesson.id === resumeLesson.id) + 1 : 0
  const { completedCount, totalLessons, progressPct, allComplete } = workspace.progress
  const resumeHref = resume.lessonId ? `/learn/${course.slug}/${resume.lessonId}` : `/learn/${course.slug}`
  const profile = courseProductProfile(course.slug)
  const completedModulesCount = course.modules.filter((m) =>
    m.lessons.length > 0 && m.lessons.every((l) => workspace.lessonStates[l.id]?.complete),
  ).length
  const totalModulesCount = course.modules.length
  const checksAttempted = allLessons.filter(
    (l) => (l.type === 'quiz' || l.type === 'assignment') && workspace.lessonStates[l.id]?.started,
  ).length
  const totalChecks = allLessons.filter(l => l.type === 'quiz' || l.type === 'assignment').length

  const currentProject = findProjectForCourse(projectRows, course.slug)

  const projectsSection = (
    <section
      className={hash === '#student-projects' || studentTab === 'projects' ? 'sh-card sh-card--focused' : 'sh-card'}
      id="student-projects"
      aria-labelledby="sh-project"
    >
      <header className="sh-card-head">
        <h2 id="sh-project">Current project &amp; browser lab</h2>
        {currentProject ? (
          <span className={currentProject.status === 'ready_to_review' ? 'os-status is-done' : currentProject.status === 'not_started' ? 'os-status is-idle' : 'os-status'}>
            {projectStatusLabel(currentProject.status)}
          </span>
        ) : null}
      </header>
      {projects.status === 'loading' && !profile?.project ? (
        <div className="sh-row"><span className="os-skeleton" style={{ width: '55%' }} /></div>
      ) : projects.status === 'error' && !profile?.project ? (
        <ListError what="Your projects" onRetry={retryLists} />
      ) : currentProject ? (
        <div className="sh-row">
          <div className="sh-row-main">
            <strong>{currentProject.title}</strong>
            <span className="sh-note">
              {currentProject.progress.complete} of {currentProject.progress.total} tasks complete · updated {formatDate(currentProject.updatedAt)}
            </span>
            <div className="os-progress-bar sh-row-bar" role="progressbar" aria-label={`${currentProject.title} tasks`} aria-valuemin={0} aria-valuemax={currentProject.progress.total} aria-valuenow={currentProject.progress.complete}>
              <span style={{ width: `${currentProject.progress.total ? (currentProject.progress.complete / currentProject.progress.total) * 100 : 0}%` }} />
            </div>
          </div>
          <Link className="os-link sh-row-link" to={learnerProjectPath(currentProject.courseSlug, currentProject.projectType)} aria-label={`Open ${currentProject.title}`}>
            Open project <ArrowRight />
          </Link>
        </div>
      ) : profile?.project ? (
        <div className="sh-row">
          <div className="sh-row-main">
            <strong>{profile.project.title || 'Capstone Project Studio'}</strong>
            <span className="sh-note">{profile.project.note}</span>
          </div>
          <Link className="os-link sh-row-link" to={profile.project.href}>
            {profile.project.label} <ArrowRight />
          </Link>
        </div>
      ) : (
        <p className="sh-empty">This course has no separate project workspace. Assignments stay in the lesson path.</p>
      )}
      {(() => {
        const environment = practiceEnvironmentForCourse(course.slug)
        const sqlLabHref = dashboardSqlLabHref(course.slug, resume.lessonId)
        if (environment?.status === 'runs') {
          if (!sqlLabHref) return <span id="student-practice" />
          return (
            <div className="sh-row" id="student-practice">
              <div className="sh-row-main">
                <strong>SkyLab SQL Practice</strong>
                <span className="sh-note">{environment.honesty}</span>
              </div>
              <Link className="os-link sh-row-link" to={sqlLabHref}>
                Open SQL Lab <ArrowRight />
              </Link>
            </div>
          )
        }
        if (environment?.status === 'written') {
          return (
            <div className="sh-row" id="student-practice">
              <div className="sh-row-main">
                <strong>Operations Inbox PRD Studio</strong>
                <span className="sh-note">{environment.honesty}</span>
              </div>
              <Link className="os-link sh-row-link" to={environment.href}>
                Open Studio <ArrowRight />
              </Link>
            </div>
          )
        }
        return <span id="student-practice" />
      })()}
    </section>
  )

  const activityDates = [
    ...projectRows.map(p => p.updatedAt),
    ...certificateRows.map(c => c.issuedAt),
    ...Object.values(workspace.lessonStates).map(state => state.completedAt || state.lastAccessedAt || state.startedAt),
  ]
  const streak = computeLearnerExecutionStreak(activityDates)

  return (
    <AuthDashboardShell {...shell}>
      <div className="sh student-workspace" data-student-view={studentTab}>
        {pageHeading}
        {studentTab === 'overview' ? (
          <section className="student-welcome-empty student-welcome-active"><div><p className="student-page-eyebrow">Keep learning</p><h2>Make your next step count.</h2><p>Your enrolled lessons and projects are ready when you are.</p><Link className="os-btn os-btn-primary" to={resumeHref}>Continue learning <ArrowRight /></Link></div><img className="student-welcome-photo" src="/images/skylent-learner-stock.jpg" alt="" draggable={false} loading="lazy" /></section>
        ) : null}
        {studentTab === 'overview' ? (
          <div className="student-metrics" aria-label="Your current learning">
            <div><span>Course progress</span><strong>{progressPct}%</strong><small>{course.title}</small></div>
            <div><span>My courses</span><strong>{allMyCourses.length}</strong><small><Link to="/dashboard/student#sh-my-learning">View courses</Link></small></div>
            <div><span>Lessons completed</span><strong>{completedCount}<em> / {totalLessons}</em></strong><small>Current course</small></div>
            <div><span>Learning streak</span><strong>{streak.currentStreakDays}<em> days</em></strong><small>Recorded activity</small></div>
          </div>
        ) : null}
        {studentTab === 'skyai' && <SkyAIExperience embedded resumeHref={resumeHref} progress={progressPct} />}
        {/* Resume Learning Card */}
        {(() => {
          let lastSlug = ''
          try { lastSlug = localStorage.getItem('skylent_last_course_slug') || '' } catch {}
          const rows = (allMyCourses || []) as Array<Record<string, any>>
          const byLast = lastSlug ? rows.find((r) => (r.slug || r.courseSlug) === lastSlug) : undefined
          const byProgress = [...rows].sort((a, b) => (Number(b.completedCount ?? b.completed ?? 0) - Number(a.completedCount ?? a.completed ?? 0)))[0]
          const preferredResumeRow = byLast || byProgress
          const prefSlug = preferredResumeRow ? String(preferredResumeRow.slug || preferredResumeRow.courseSlug || '') : ''
          const usePref = Boolean(preferredResumeRow && prefSlug && prefSlug !== course.slug)
          const rSlug = usePref ? prefSlug : course.slug
          const rTitle = usePref ? String(preferredResumeRow!.title || course.title) : course.title
          const rCompleted = usePref ? Number(preferredResumeRow!.completedCount ?? preferredResumeRow!.completed ?? 0) : completedCount
          const rTotal = usePref ? Number(preferredResumeRow!.totalLessons ?? preferredResumeRow!.total ?? 0) : totalLessons
          const rPct = usePref ? (rTotal > 0 ? Math.round((rCompleted / rTotal) * 100) : null) : progressPct
          const rDone = rTotal > 0 && rCompleted >= rTotal
          const rHref = usePref ? `/learn/${rSlug}` : (allComplete ? `/learn/${course.slug}` : resumeHref)
          return studentTab === 'overview' ? (
          <section
            id="student-learning"
            aria-labelledby="sh-continue"
            className="student-resume-card"
            style={{
              background: 'linear-gradient(135deg, var(--sk-public-tint,#f5f3ff) 0%, #ffffff 60%)',
              border: '1px solid var(--sk-public-strong-line,#ddd6fe)',
              borderTop: '3px solid var(--sk-public-brand,#5142b5)',
              borderRadius: 16,
              padding: '20px 22px',
              marginBottom: 20,
              boxShadow: '0 10px 28px -16px rgba(15, 23, 42, 0.08)',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--sk-public-muted,#64748b)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>
              Resume Learning
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0, flex: '1 1 320px' }}>
                <img
                  src={courseThumbForSlug(rSlug)}
                  alt={rTitle}
                  style={{ width: 128, height: 84, objectFit: 'cover', borderRadius: 12, border: '1px solid var(--sk-public-line,#e2e8f0)', flexShrink: 0 }}
                />
                <div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--sk-public-brand,#5142b5)', display: 'block', marginBottom: 2 }}>
                    {usePref ? `${rTitle} · In Progress` : `${course.title} · Module ${resume.moduleIndex} of ${resume.moduleTotal}`}
                  </span>
                  <h2 id="sh-continue" style={{ margin: '0 0 6px', fontSize: 19, color: 'var(--sk-public-ink,#0f172a)', fontFamily: 'var(--font-display)' }}>
                    {rDone ? `Completed: ${rTitle}` : usePref ? `Continue ${rTitle}` : `${resumeNumber ? `Lecture ${resumeNumber}: ` : ''}${resume.lessonTitle || course.title}`}
                  </h2>
                  <span style={{ fontSize: 13, color: 'var(--sk-public-muted,#64748b)' }}>
                    {usePref ? (rPct === null ? 'Progress not available yet' : `${rCompleted}/${rTotal} Lessons Completed (${rPct}%)`) : `${completedModulesCount}/${totalModulesCount} Modules Completed · ${completedCount}/${totalLessons} Lessons (${progressPct}%)`}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                {rPct !== null ? <ProgressRing percent={rPct} size={54} stroke={5} /> : null}
                <Link
                  className="os-btn os-btn-primary"
                  to={rHref}
                  style={{ padding: '12px 20px', borderRadius: 10, background: 'var(--sk-public-brand,#5142b5)', color: '#ffffff', fontWeight: 700, fontSize: 14, textDecoration: 'none' }}
                >
                  {rDone ? 'Review Course' : 'Continue Learning'} <ArrowRight />
                </Link>
              </div>
            </div>
          </section>
        ) : null
        })()}

        {studentTab === 'overview' ? (
          <div className="student-overview-grid">
            <div>{myLearning}</div>
            <div className="student-overview-side">
              <section className="sh-card student-activity" aria-label="Recorded learning activity">
                <header className="sh-card-head"><h2>Learning activity</h2><span className="sh-note">Last 14 days · UTC</span></header>
                <div className="student-activity-body">
                  <div className="student-activity-grid" role="list" aria-label="Recorded daily activity">
                    {streak.heatmapDays.map(day => <div key={day.date} role="listitem" title={`${day.label}: ${day.count} recorded actions`} aria-label={`${day.label}: ${day.count} recorded actions`} data-active={day.active || undefined}/>)}
                  </div>
                  <p className="sh-note">Based on available lesson, project and certificate timestamps. No activity is assumed for missing dates.</p>
                  <div className="student-activity-facts"><span>Checks attempted <strong>{checksAttempted} / {totalChecks}</strong></span><span>Modules completed <strong>{completedModulesCount} / {totalModulesCount}</strong></span></div>
                </div>
              </section>
              {upcomingEventsWidget}
            </div>
          </div>
        ) : null}

        {/* Dedicated My Courses View (Static App Tab — Only Enrolled Courses & Certificates) */}
        {studentTab === 'courses' ? (
          <>{myLearning}</>
        ) : null}

        {/* Explore Programmes View */}
        {studentTab === 'explore' ? exploreProgrammesSection : null}

        {studentTab === 'projects' ? (
          <div className="sh-stack">
            {projectsSection}
            <section className="sh-card student-lab-discovery"><header className="sh-card-head"><h2>Explore available labs</h2><Link className="os-link" to="/labs">Lab catalogue <ArrowRight /></Link></header><p className="sh-body">Open the lab catalogue for available browser workspaces and guided practice.</p></section>
            <LabsContent embedded />
            <CareerRiseCard />
          </div>
        ) : null}

        {studentTab === 'certificates' ? (
          <div className="sh-stack">
            {evidence}
          </div>
        ) : null}

        {studentTab === 'wallet' ? (
          <section className="sh-card" aria-label="Elixir wallet" style={{ marginTop: 12 }}>
            <ElixirWalletPanel />
          </section>
        ) : null}

        {studentTab === 'profile' ? <LearnerProfileSettingsSection /> : null}
      </div>

    </AuthDashboardShell>
  )
}
