import {Operations} from "../components/workspace/Operations"
import {Cohorts} from "../components/workspace/Cohorts"
import FounderControlRoom from "../components/workspace/FounderControlRoom"
import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AuthDashboardShell, type AuthNavItem } from '../components/AuthDashboardShell'
import { useRequireRole } from '../hooks/useRequireRole'
import { useAuth } from '../context/AuthContext'
const AdminUsersSection = lazy(() => import("../components/admin/AdminPeople").then(m => ({ default: m.AdminUsersSection })))
const AdminOrganisationsSection = lazy(() => import("../components/admin/AdminPeople").then(m => ({ default: m.AdminOrganisationsSection })))
const AdminEnquiriesSection = lazy(() => import("../components/admin/AdminPeople").then(m => ({ default: m.AdminEnquiriesSection })))
const AdminEmployersSection = lazy(() => import("../components/admin/AdminPeople").then(m => ({ default: m.AdminEmployersSection })))
const AdminPracticeSection = lazy(() => import("../components/admin/AdminPractice").then(m => ({ default: m.AdminPracticeSection })))
const AdminLessonMediaSection = lazy(() => import("../components/admin/AdminMedia").then(m => ({ default: m.AdminLessonMediaSection })))
const AdminPlatform = lazy(() => import('../components/admin/AdminPlatform'))
const AdminPricingAndCouponsPanel = lazy(() => import('../components/admin/AdminPricingAndCouponsPanel'))
const SiteContentStudio = lazy(() => import('../components/admin/SiteContentStudio'))
const DegreeContentStudio = lazy(() => import('../components/admin/DegreeContentStudio'))
const ProgramContentStudio = lazy(() => import('../components/admin/ProgramContentStudio'))
const CourseAuthoringStudio = lazy(() => import('./CourseBuilderPage').then(m => ({ default: m.CourseAuthoringStudio })))
const PublicProgrammeEditor = lazy(() => import('../components/PublicProgrammeEditor'))

const NAV_ITEMS: AuthNavItem[] = [
  { id: 'overview', label: 'Control room', short: 'Home' },
  { id:'operations', label:'Launch settings', short:'Launch' },
  { id:'cohorts', label:'Live cohorts', short:'Cohorts' },
  { id: 'website', label: 'Website Content', short: 'Website' },
  { id: 'catalogue', label: 'Public Programmes', short: 'Catalogue' },
  { id: 'programmes', label: 'Learning programmes', short: 'Programmes' },
  { id: 'degrees', label: 'Degree Pathways', short: 'Degrees' },
  { id: 'curriculum', label: 'Course studio', short: 'Builder' },
  { id: 'users', label: 'Users & Roles', short: 'Users' },
  { id: 'orgs', label: 'Colleges & Orgs', short: 'Orgs' },
  { id: 'employers', label: 'Employers & Hiring', short: 'Hire' },
  { id: 'enquiries', label: 'Enquiries', short: 'Mail' },
  { id: 'practice', label: 'Practice Sandboxes', short: 'Labs' },
  { id: 'courses', label: 'Lesson media', short: 'Upload' },
  { id: 'payments', label: 'Payments', short: 'Pay' },
  { id: 'system', label: 'System log', short: 'Audit' },
]

function NavIcon({ id }: { id: string }) {
  const stroke = 'currentColor'
  const s = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke, strokeWidth: 1.8 }
  if (id === 'overview') return <svg {...s}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
  if (id === 'curriculum') return <svg {...s}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
  if (id === 'users' || id === 'seats') return <svg {...s}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
  if (id === 'orgs' || id === 'pipeline') return <svg {...s}><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
  if (id === 'courses') return <svg {...s}><polygon points="12 2 2 7 12 12 22 7 12 2"/></svg>
  if (id === 'payments' || id === 'gateway') return <svg {...s}><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
  return <svg {...s}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
}

export default function DashboardAdminPage() {
  const { user, ready, authorized } = useRequireRole(['superadmin', 'admin'])
  const { user: authUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const canPublish = user?.role === 'superadmin'
  const navItems: AuthNavItem[] = canPublish ? NAV_ITEMS : [
    NAV_ITEMS[0],
    {id:'seats', label:'Batch seat fill',short:'Batches',sectionId:'batch-seats'},
    {id:'gateway', label:'PayU status',short:'PayU',sectionId:'checkout-status'},
    {id:'pipeline', label:'College pipeline',short:'Colleges',sectionId:'college-pipeline'},
    ...NAV_ITEMS.filter(item => ['curriculum','courses','payments','catalogue','operations','cohorts'].includes(item.id)),
  ]
  const requestedTab = location.hash.slice(1)
  const activeNav = navItems.some(item => item.id === requestedTab) ? requestedTab : 'overview'
  const [visitedEditors, setVisitedEditors] = useState<string[]>([])
  useEffect(() => {
    if (canPublish && ['website', 'catalogue', 'programmes', 'degrees'].includes(activeNav)) {
      setVisitedEditors(current => current.includes(activeNav) ? current : [...current, activeNav])
    }
  }, [activeNav, canPublish])
  const keepEditor = (id: string) => canPublish && (activeNav === id || visitedEditors.includes(id))
  const setActiveNav = (id: string) => {
    if (navItems.some(item => item.id === id)) navigate({ pathname: location.pathname, search: location.search, hash: '#' + id }, { replace: true })
  }

  if (!ready || !authorized || !user) return null

  const currentUserId = authUser?.id ?? user.id

  return (
    <AuthDashboardShell
      themeId="superadmin"
      workspaceLabel="Platform"
      roleLabel={canPublish ? "Super Admin" : "Platform Admin"}
      navItems={navItems}
      bottomNavItems={!canPublish ? navItems.slice(0,5) : navItems.filter(n => ['overview', 'website', 'curriculum', 'payments', 'system'].includes(n.id))}
      activeNav={activeNav}
      onNavChange={setActiveNav}
      renderNavIcon={id => <NavIcon id={id} />}
    >
      <Suspense fallback={<p role="status">Loading section…</p>}>
      <div id="admin-overview" style={{ display: 'grid', gap: 20 }}>
        {/* Keep visited editors mounted so a tab change does not discard an unsaved form. */}
        {keepEditor('website') ? <div hidden={activeNav !== 'website'}><SiteContentStudio /></div> : null}
        {activeNav==='operations'&&<Operations/>}
        {activeNav==='cohorts'&&<Cohorts role="admin"/>}
        {keepEditor('catalogue')||activeNav==='catalogue' ? <div hidden={activeNav !== 'catalogue'}><PublicProgrammeEditor /></div> : null}
        {keepEditor('programmes') ? <div hidden={activeNav !== 'programmes'}><ProgramContentStudio /></div> : null}
        {keepEditor('degrees') ? <div hidden={activeNav !== 'degrees'}><DegreeContentStudio /></div> : null}
        {['overview','seats','gateway','pipeline'].includes(activeNav) && <FounderControlRoom select={setActiveNav} owner={canPublish}/>}
        {activeNav === 'curriculum' ? <CourseAuthoringStudio embedded /> : null}

        {activeNav === 'users' ? <AdminUsersSection currentUserId={currentUserId} /> : null}

        {activeNav === 'orgs' ? <AdminOrganisationsSection /> : null}

        {activeNav === 'employers' ? <AdminEmployersSection /> : null}

        {activeNav === 'enquiries' ? <AdminEnquiriesSection /> : null}

        {activeNav === 'practice' ? <AdminPracticeSection /> : null}

        {activeNav === 'courses' ? <AdminLessonMediaSection /> : null}

        {activeNav === 'payments' ? (<><AdminPricingAndCouponsPanel />{canPublish && <AdminPlatform sectionFilter="payments" />}</>) : null}

        {activeNav === 'system' ? (
          <>
            <AdminPlatform sectionFilter="system" />
          </>
        ) : null}

      </div>
      </Suspense>
    </AuthDashboardShell>
  )
}
