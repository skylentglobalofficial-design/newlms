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
  const icons: Record<string, string> = {
    overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    website: "M3 4h18v16H3zM3 9h18M7 6.5h.1M10 6.5h.1M8 9v11",
    catalogue: "M3 3h7v8H3zM14 3h7v8h-7zM3 15h7M3 19h5M14 15h7M14 19h5",
    programmes: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14",
    degrees: "M2 9l10-5 10 5-10 5zM6 11v6q6 4 12 0v-6M22 9v8",
    curriculum: "M4 20h4L21 7l-4-4L4 16zM14 6l4 4M13 20h8",
    users: "M3 21v-2a6 6 0 0 1 12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 4q6 3 0 7M18 14q4 1 4 7",
    orgs: "M2 9l10-6 10 6zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20",
    employers: "M3 7h18v13H3zM8 7V4h8v3M3 12q9 5 18 0M12 13v3",
    enquiries: "M2 5h20v14H2zM2 6l10 8L22 6",
    practice: "M9 3h6M10 3v7L4 20q-1 1 1 1h14q2 0 1-1l-6-10V3M8 15h8",
    courses: "M3 4h18v16H3zM10 8l6 4-6 4z",
    payments: "M2 5h20v14H2zM2 10h20M6 15h4",
    system: "M5 3h14v18H5zM9 8h6M9 12h6M9 16h4",
    seats: "M6 13V4h12v9M3 11v6h18v-6M6 17v4M18 17v4M6 13h12",
    gateway: "M12 3l8 3v6q0 5-8 10-8-5-8-10V6zM8 12l3 3 5-6",
    pipeline: "M2 4h20l-8 9v6l-4 2v-8z",
  }
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[id] ?? icons.overview} />
  </svg>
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
