import { useState, useEffect, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { C, T } from '../tokens'
import { AuthDashboardShell, AuthDashboardLayout, type AuthNavItem } from '../components/AuthDashboardShell'
import { getRoleAccent } from '../role-themes'
import { useAuth } from '../context/AuthContext'
import { fetchOrganisationDashboard, type OrganisationDashboard } from '../lib/organisation-api'
import { apiV1 } from '../lib/api-base'
import { ensureCsrfToken } from '../lib/auth-api'
import { ProductVisual } from '../components/product/ProductVisuals'

const NAV_ITEMS: AuthNavItem[] = [
  { id: 'overview', label: 'Overview & Pipeline', short: 'Home' },
  { id: 'programs', label: 'Programs & Offerings', short: 'Programs' },
  { id: 'batches', label: 'Batches & Cohorts', short: 'Batches' },
  { id: 'learners', label: 'Learner Analytics', short: 'Learners' },
  { id: 'faculty', label: 'Faculty Operations', short: 'Faculty' },
  { id: 'curriculum', label: '60-Hr Workload & L1–L5', short: 'Curriculum' },
  { id: 'assessments', label: 'Rubric & Assessments', short: 'Tests' },
  { id: 'settings', label: 'Institution Settings', short: 'Settings' },
]

const accent = getRoleAccent('organisation')

const cardStyle = {
  background: '#ffffff',
  border: '1px solid var(--sk-public-line,#e0e3d8)',
  borderRadius: 16,
  padding: '20px 24px',
  boxShadow: '0 10px 28px -12px rgba(15, 23, 42, 0.08)',
} as const

function NeutralNote({ children }: { children: ReactNode }) {
  return (
    <div style={{
      padding: '14px 16px',
      background: 'var(--sk-public-wash,#fafaf7)',
      border: '1px solid var(--sk-public-line,#e0e3d8)',
      borderRadius: 12,
      color: 'var(--sk-public-muted,#5a6253)',
      fontSize: 13.5,
      lineHeight: 1.6,
    }}>
      {children}
    </div>
  )
}

function NavIcon({ id }: { id: string }) {
  const stroke = 'currentColor'
  const s = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke, strokeWidth: 1.8 }
  if (id === 'overview') return <svg {...s}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
  if (id === 'programs') return <svg {...s}><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
  if (id === 'batches') return <svg {...s}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
  if (id === 'learners') return <svg {...s}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
  if (id === 'faculty') return <svg {...s}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
  if (id === 'curriculum') return <svg {...s}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
  if (id === 'assessments') return <svg {...s}><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
  return <svg {...s}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06-.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
}

function InstitutionWorkspace({
  institutionName,
  institutionLearners,
  programCount,
  courseCount = 0,
  memberCount = 0,
}: {
  institutionName: string
  institutionLearners: number
  programCount: number
  courseCount?: number
  memberCount?: number
  batchMessage?: string
}) {
  return (
    <div id="org-overview" className="org-institution-workspace" style={{ display: 'grid', gap: 16 }}>
      <div style={{
        background: 'linear-gradient(135deg, var(--sk-public-tint,#eef0e7) 0%, #ffffff 65%)',
        border: '1px solid var(--sk-public-strong-line,#c5cbb9)',
        borderTop: '3px solid var(--sk-public-brand,#454e32)',
        borderRadius: 16,
        padding: '20px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 16,
        flexWrap: 'wrap',
        boxShadow: '0 4px 16px -8px rgba(15, 23, 42, 0.06)',
      }}>
        <div>
          <h1 style={{ color: 'var(--sk-public-ink,#20251d)', margin: '0 0 4px', fontSize: 22, fontFamily: 'var(--font-display)' }}>
            {institutionName}
          </h1>
          <p style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 13.5, margin: 0 }}>
            Organisation L&amp;D dashboard — track member enrollments and active programmes.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link
            to="/dashboard/college"
            style={{
              background: 'var(--sk-public-brand,#454e32)',
              color: '#ffffff',
              padding: '9px 16px',
              borderRadius: 10,
              fontWeight: 600,
              fontSize: 13,
              textDecoration: 'none',
            }}
          >
            Cohort CSV Report
          </Link>
          <Link
            to="/verify"
            style={{
              background: 'var(--sk-public-wash,#fafaf7)',
              color: 'var(--sk-public-ink,#20251d)',
              border: '1px solid var(--sk-public-strong-line,#c5cbb9)',
              padding: '9px 16px',
              borderRadius: 10,
              fontWeight: 600,
              fontSize: 13,
              textDecoration: 'none',
            }}
          >
            Verify Certificates
          </Link>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14 }}>
        <div style={cardStyle}>
          <span style={{ fontSize: 11.5, color: 'var(--sk-public-muted,#5a6253)', display: 'block' }}>Organisation members</span>
          <strong style={{ fontSize: 24, color: 'var(--sk-public-ink,#20251d)', display: 'block', marginTop: 4 }}>{memberCount}</strong>
        </div>
        <div style={cardStyle}>
          <span style={{ fontSize: 11.5, color: 'var(--sk-public-muted,#5a6253)', display: 'block' }}>Active programmes</span>
          <strong style={{ fontSize: 24, color: 'var(--sk-public-ink,#20251d)', display: 'block', marginTop: 4 }}>{programCount}</strong>
        </div>
        <div style={cardStyle}>
          <span style={{ fontSize: 11.5, color: 'var(--sk-public-muted,#5a6253)', display: 'block' }}>Active courses</span>
          <strong style={{ fontSize: 24, color: 'var(--sk-public-ink,#20251d)', display: 'block', marginTop: 4 }}>{courseCount}</strong>
        </div>
        <div style={cardStyle}>
          <span style={{ fontSize: 11.5, color: 'var(--sk-public-muted,#5a6253)', display: 'block' }}>Total enrollments</span>
          <strong style={{ fontSize: 24, color: 'var(--sk-public-brand,#454e32)', display: 'block', marginTop: 4 }}>{institutionLearners}</strong>
        </div>
      </div>
    </div>
  )
}

function AcademicPipeline({
  batchMessage,
  catalogScopeMessage,
}: {
  batchMessage: string
  catalogScopeMessage?: string | null
}) {
  return (
    <div id="org-curriculum" style={cardStyle}>
      <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, display: 'block', marginBottom: 6 }}>
        60-HOUR NOTIONAL WORKLOAD &amp; L1 → L5 COMPETENCY ARCHITECTURE
      </span>
      <h3 style={{ margin: '0 0 12px', fontSize: 18, color: 'var(--sk-public-ink,#20251d)' }}>Institutional Curriculum &amp; Competency Standard</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginBottom: 14 }}>
        {[
          ['15 Hrs · Guided Notes', 'First-Principles Reading & Concept Checks'],
          ['20 Hrs · Browser Labs', 'Retail Sales SQL, Python ETL & RAG Sandboxes'],
          ['15 Hrs · Capstone', '6-Task Applied Project Studio'],
          ['10 Hrs · Red-Line & Defence', 'V1 → V2 Faculty Review & Cold Call'],
        ].map(([k, v]) => (
          <div key={k} style={{ padding: 12, borderRadius: 10, background: 'var(--sk-public-wash,#fafaf7)', border: '1px solid var(--sk-public-strong-line,#c5cbb9)' }}>
            <strong style={{ display: 'block', fontSize: 13.5, color: 'var(--sk-public-brand,#454e32)' }}>{k}</strong>
            <span style={{ fontSize: 12, color: 'var(--sk-public-muted,#5a6253)' }}>{v}</span>
          </div>
        ))}
      </div>
      <NeutralNote>
        Program → offering → batch → curriculum pipeline steps: {batchMessage}
        {catalogScopeMessage ? ` ${catalogScopeMessage}` : ''}
      </NeutralNote>
    </div>
  )
}

function ProgramOperations({ programs }: { programs: OrganisationDashboard['programs'] }) {
  return (
    <div id="org-programs" style={cardStyle}>
      <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, display: 'block', marginBottom: 6 }}>
        CATALOGUE TRACKS
      </span>
      <h3 style={{ margin: '0 0 12px', fontSize: 18, color: 'var(--sk-public-ink,#20251d)' }}>Programs &amp; offerings</h3>
      <div id="org-offerings" style={{ display: 'grid', gap: 8 }}>
        {programs.length > 0 ? programs.map((program) => (
          <div key={program.slug} style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto',
            gap: 12,
            alignItems: 'center',
            padding: '12px 14px',
            borderRadius: 10,
            background: 'var(--sk-public-wash,#fafaf7)',
            border: '1px solid var(--sk-public-line,#e0e3d8)',
          }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: 'var(--sk-public-ink,#20251d)', fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {program.name}
              </div>
              <div style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 12, marginTop: 2 }}>
                {program.duration} · {program.format}
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--sk-public-brand,#454e32)' }}>{program.enrollmentCount} enrollments</div>
              <div style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 11, marginTop: 2 }}>{program.enrollmentStatus ?? 'Not specified'}</div>
            </div>
          </div>
        )) : (
          <p style={{ color: C.slate, fontSize: 13, margin: 0 }}>No programmes are linked to this organisation yet.</p>
        )}
      </div>
    </div>
  )
}

function BatchOperations({ batchMessage }: { batchMessage: string }) {
  return (
    <div id="org-batches" style={cardStyle}>
      <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, display: 'block', marginBottom: 6 }}>
        BATCH &amp; COHORT TELEMETRY
      </span>
      <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'var(--sk-public-ink,#20251d)', margin: '0 0 12px' }}>
        Cohort performance
      </h3>
      <div id="org-batch-operations" style={{ padding: '14px 16px', background: 'var(--sk-public-wash,#fafaf7)', border: '1px solid var(--sk-public-line,#e0e3d8)', borderRadius: 12 }}>
        <p style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 13.5, margin: 0, lineHeight: 1.6 }}>
          {batchMessage}
        </p>
      </div>
    </div>
  )
}

function LearnerProgress({ enrollmentCount }: { enrollmentCount: number }) {
  return (
    <div id="org-learners" style={cardStyle}>
      <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, display: 'block', marginBottom: 6 }}>
        LEARNER OPERATIONS
      </span>
      <h3 style={{ margin: '0 0 10px', fontSize: 18, color: 'var(--sk-public-ink,#20251d)' }}>Total enrollments: {enrollmentCount}</h3>
      <p style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 13.5, margin: 0, lineHeight: 1.6 }}>
        Batch-level learner distribution requires a Batch/Cohort model. Use the College Workspace (`/dashboard/college`) to export member-level enrolment CSVs.
      </p>
    </div>
  )
}

function FacultyOperations() {
  return (
    <div id="org-faculty" style={cardStyle}>
      <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, display: 'block', marginBottom: 6 }}>
        FACULTY &amp; TA SLA GOVERNANCE
      </span>
      <h3 style={{ margin: '0 0 10px', fontSize: 18, color: 'var(--sk-public-ink,#20251d)' }}>Faculty Operations</h3>
      <p style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 13.5, margin: '0 0 12px', lineHeight: 1.6 }}>
        Faculty assignment is managed by authorised course administrators. Contact your administrator to update teaching assignments.
      </p>
      <p style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 13 }}>Faculty grading requires a separate teaching account and course assignment.</p>
    </div>
  )
}

function OrgContextRail({ programs }: { programs: OrganisationDashboard['programs'] }) {
  const topPrograms = programs.slice(0, 5)

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div id="org-assessments" style={cardStyle}>
        <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, display: 'block', marginBottom: 8 }}>
          PROGRAM ENROLLMENTS
        </span>
        {topPrograms.length > 0 ? topPrograms.map((program, i) => (
          <div key={program.slug} style={{
            marginBottom: i < topPrograms.length - 1 ? 10 : 0,
            paddingBottom: i < topPrograms.length - 1 ? 10 : 0,
            borderBottom: i < topPrograms.length - 1 ? '1px solid var(--sk-public-line,#e0e3d8)' : 'none',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, gap: 8 }}>
              <span style={{ color: 'var(--sk-public-ink,#20251d)', fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{program.name}</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: 'var(--sk-public-brand,#454e32)', flexShrink: 0 }}>{program.enrollmentCount}</span>
            </div>
            <div style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 11 }}>Programme enrolments recorded</div>
          </div>
        )) : (
          <p style={{ color: C.slate, fontSize: 13, margin: 0 }}>Assign a cohort batch above to track live learner progress.</p>
        )}
      </div>

      <div id="org-progress" style={cardStyle}>
        <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, display: 'block', marginBottom: 6 }}>
          ATTENTION &amp; SLA
        </span>
        <p style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 13, margin: 0, lineHeight: 1.6 }}>
          Faculty review availability depends on the assigned course and its published assessments.
        </p>
      </div>
    </div>
  )
}

export default function DashboardOrgPage() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [activeNav, setActiveNav] = useState('overview')
  const [dashboard, setDashboard] = useState<OrganisationDashboard | null>(null)
  const [orgError, setOrgError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [setupRequired, setSetupRequired] = useState(false)
  const [orgNameInput, setOrgNameInput] = useState('')
  const [activatingOrg, setActivatingOrg] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  useEffect(() => {
    if (!ready || !user) return
    let current = true
    setLoading(true)
    setDashboard(null)
    setOrgError(null)
    setSetupRequired(false)
    fetchOrganisationDashboard()
      .then((res) => { if (current) setDashboard(res) })
      .catch((err: unknown) => {
        if (!current) return
        const message = err instanceof Error ? err.message : 'Unable to load the organisation workspace.'
        setSetupRequired(message === 'No organisation membership found')
        setOrgError(message)
      }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [ready, user, reloadTick])

  if (!ready || !user) return null

  const institutionName = dashboard?.organisation.name ?? user.institution ?? user.name ?? 'Institution'
  const institutionLearners = dashboard?.totals.enrollmentCount ?? 0
  const programCount = dashboard?.totals.programCount ?? 0
  const programs = dashboard?.programs ?? []
  const batchMessage = dashboard?.batchModelRequired ?? 'Cohort information is not available.'

  return (
    <AuthDashboardShell
      themeId="institution"
      workspaceLabel="Institution"
      roleLabel="Institution"
      navItems={NAV_ITEMS}
      bottomNavItems={NAV_ITEMS.filter(n => ['overview', 'programs', 'batches', 'learners', 'settings'].includes(n.id))}
      activeNav={activeNav}
      onNavChange={setActiveNav}
      renderNavIcon={id => <NavIcon id={id} />}
    >
      <div className="organisation-workspace" style={{ display: 'grid', gap: 20 }}>
        {loading ? <p role="status">Loading organisation workspace…</p> : null}
        {!loading && orgError ? <div role="alert" style={cardStyle}>{orgError} <button type="button" onClick={() => setReloadTick(n => n + 1)}>Retry</button></div> : null}
        {!loading && setupRequired && !dashboard ? (
          <div style={cardStyle}>
            <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--sk-public-brand,#454e32)', display: 'block', marginBottom: 4 }}>
              ENTERPRISE L&amp;D TENANT ACTIVATION · 1-CLICK SETUP
            </span>
            <h2 style={{ margin: '0 0 6px', fontSize: 18, color: 'var(--sk-public-ink,#20251d)' }}>Activate &amp; Link Your Organisation L&amp;D Workspace</h2>
            <p style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 13.5, margin: '0 0 12px' }}>
              Enter your organisation or L&amp;D department name below to link your account and track member cohorts:
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                value={orgNameInput}
                onChange={(e) => setOrgNameInput(e.target.value)}
                placeholder={`${user.displayName || 'Skylent'} Enterprise L&D`}
                style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid var(--sk-public-strong-line,#c5cbb9)', fontSize: 13.5, minWidth: 280 }}
              />
              <button
                type="button"
                disabled={activatingOrg || orgNameInput.trim().length < 2}
                className="os-btn os-btn-primary"
                style={{ background: 'var(--sk-public-brand,#454e32)', color: '#ffffff', borderColor: 'var(--sk-public-brand,#454e32)', fontWeight: 700, cursor: activatingOrg ? 'wait' : 'pointer' }}
                onClick={async () => {
                  setActivatingOrg(true)
                  try {
                    const token = await ensureCsrfToken()
                    const res = await fetch(`${apiV1()}/organisation/onboarding`, {
                      method: 'POST',
                      credentials: 'include',
                      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
                      body: JSON.stringify({ name: orgNameInput.trim() }),
                    })
                    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not create organisation workspace.')
                    setOrgError(null)
                    setReloadTick((t) => t + 1)
                  } catch (error) {
                    setOrgError(error instanceof Error ? error.message : 'Could not create organisation workspace.')
                  } finally {
                    setActivatingOrg(false)
                  }
                }}
              >
                {activatingOrg ? 'Activating Organisation…' : '⚡ Activate Organisation L&D Workspace'}
              </button>
            </div>
          </div>
        ) : null}

        {dashboard && activeNav === 'overview' ? (
          <div style={{ display: 'grid', gap: 18 }}>
            <InstitutionWorkspace
              institutionName={institutionName}
              institutionLearners={institutionLearners}
              programCount={programCount}
              courseCount={dashboard?.totals.courseCount ?? 0}
              memberCount={dashboard?.totals.memberCount ?? 0}
              batchMessage={batchMessage}
            />
            <div className="org-two-col" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 18, alignItems: 'start' }}>
              <ProgramOperations programs={programs} />
              <OrgContextRail programs={programs} />
            </div>
          </div>
        ) : null}

        {dashboard && activeNav === 'programs' ? <ProgramOperations programs={programs} /> : null}
        {dashboard && activeNav === 'batches' ? <BatchOperations batchMessage={batchMessage} /> : null}
        {dashboard && activeNav === 'learners' ? <LearnerProgress enrollmentCount={institutionLearners} /> : null}
        {dashboard && activeNav === 'faculty' ? <FacultyOperations /> : null}
        {dashboard && activeNav === 'curriculum' ? (
          <AcademicPipeline
            batchMessage={batchMessage}
            catalogScopeMessage={dashboard?.catalogScopeMessage}
          />
        ) : null}
        {dashboard && activeNav === 'assessments' ? <OrgContextRail programs={programs} /> : null}
        {dashboard && activeNav === 'settings' ? (
          <div id="org-settings" style={cardStyle}>
            <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, display: 'block', marginBottom: 6 }}>
              INSTITUTION SETTINGS
            </span>
            <h3 style={{ margin: '0 0 8px', fontSize: 18, color: 'var(--sk-public-ink,#20251d)' }}>{institutionName} Configuration</h3>
            <p style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 14, margin: 0, lineHeight: 1.6 }}>
              The current linked organisation is {institutionName}. Configuration changes require an authorised administrator.
            </p>
          </div>
        ) : null}
      </div>
      <style>{`
        .org-two-col > * { min-width: 0; }
        @media (max-width: 900px) {
          .org-two-col { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </AuthDashboardShell>
  )
}
