import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { AuroraThemeId } from '../aurora-themes'
import { useAuth } from '../context/AuthContext'
import { HeaderNotifications } from './learner/HeaderNotifications'
import { InstallAppPrompt } from './skylent/InstallAppPrompt'
import './AuthDashboardShell.css'
import { usesEditorialWorkspace } from '../lib/editorial-theme'

export type AuthNavItem = {
  id: string
  label: string
  short?: string
  /** DOM id to scroll into view when selected */
  sectionId?: string
  /** Optional route navigation */
  href?: string
}

export type AuthDashboardShellProps = {
  themeId: AuroraThemeId
  workspaceLabel: string
  roleLabel: string
  navItems: AuthNavItem[]
  bottomNavItems?: AuthNavItem[]
  activeNav: string
  onNavChange: (id: string) =>void
  renderNavIcon: (id: string) =>ReactNode
  children: ReactNode
  header?: ReactNode
  bar?: ReactNode
  workspace?: 'learning' | 'career'
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const SUPERADMIN_DASHBOARDS = [
  { label: 'Student', href: '/dashboard/student' },
  { label: 'Faculty', href: '/dashboard/faculty' },
  { label: 'College', href: '/dashboard/college' },
  { label: 'Recruiter', href: '/dashboard/recruiter' },
  { label: 'Organisation', href: '/dashboard/organisation' },
  { label: 'Admin', href: '/dashboard/admin' },
] as const

function homeDashboardForRole(role?: string): string {
  switch (role) {
    case 'superadmin':
    case 'admin':
      return '/dashboard/admin'
    case 'faculty':
      return '/dashboard/faculty'
    case 'college':
      return '/dashboard/college'
    case 'recruiter':
      return '/dashboard/recruiter'
    case 'organisation':
      return '/dashboard/organisation'
    default:
      return '/dashboard/student'
  }
}

export function AuthDashboardShell({
  themeId,
  workspaceLabel,
  roleLabel,
  navItems,
  bottomNavItems,
  activeNav,
  onNavChange,
  renderNavIcon,
  children,
  header,
  bar,
  workspace,
}: AuthDashboardShellProps) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const editorial = usesEditorialWorkspace(location.pathname)
  const [mobileOpen, setMobileOpen] = useState(false)
  const drawerId = useId()
  const menuRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLElement>(null)

  const mobileNav = bottomNavItems ?? navItems.slice(0, 5)
  const canSwitch = user?.role === "superadmin"
  const switcher = canSwitch ? (
    <select aria-label="Switch role view" className="auth-switch" value={SUPERADMIN_DASHBOARDS.find(item=>location.pathname===item.href)?.href??""}
      onChange={event=>{setMobileOpen(false);navigate(event.currentTarget.value)}}>
      <option value="" disabled>Switch role</option>
      {SUPERADMIN_DASHBOARDS.map(({href,label})=><option key={href} value={href}>{label}</option>)}
    </select>
  ) : null

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (event: KeyboardEvent) => {
      if(event.key==='Tab'){
        const controls=drawerRef.current?.querySelectorAll<HTMLElement>('button, a, select')
        if(controls?.length){
          const first=controls[0],last=controls[controls.length-1]
          if(event.shiftKey && document.activeElement===first){event.preventDefault();last.focus()}
          else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus()}
        }
      }
      if (event.key !== 'Escape') return
      setMobileOpen(false)
      menuRef.current?.focus()
    }
    const overflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    window.addEventListener('keydown', onKey)
    drawerRef.current?.querySelector<HTMLElement>('button, a')?.focus()
    return () => {document.body.style.overflow=overflow; window.removeEventListener('keydown', onKey)}
  }, [mobileOpen])

  useEffect(()=>{const mq=window.matchMedia('(min-width: 961px)');const close=()=>setMobileOpen(false);mq.addEventListener('change',close);return ()=>mq.removeEventListener('change',close)},[])

  function handleNav(item: AuthNavItem) {
    onNavChange(item.id)
    setMobileOpen(false)
    if (item.href) {
      // Avoid piling up multiple hash history entries when switching between dashboard tabs
      const targetPathname = item.href.split("#")[0] || location.pathname
      const samePageTabSwitch =
        targetPathname === location.pathname && Boolean(location.hash) && item.href.includes("#")
      navigate(item.href, { replace: !editorial && samePageTabSwitch })
      return
    }
    requestAnimationFrame(() => {
      if (item.sectionId) {
        const el = document.getElementById(item.sectionId)
        if (el) {
          el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
          return
        }
      }
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    })
  }

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  const activeItem = navItems.find(n =>n.id === activeNav)
  const role = SUPERADMIN_DASHBOARDS.find(item=>location.pathname===item.href)?.label ?? roleLabel
  const brandHref = SUPERADMIN_DASHBOARDS.find(item=>location.pathname.startsWith(item.href))?.href ?? (editorial && location.pathname.startsWith("/career-os") ? "/dashboard/student" : homeDashboardForRole(user?.role))

  const railContent = (
    <>
      <Link to={brandHref} className="auth-shell-brand" onClick={() =>setMobileOpen(false)}>
        <img src="/skylent-purple-mark.svg" width={32} height={32} alt=""/>
        <span className="auth-shell-wordmark">Skylent</span>
      </Link>
      <p className="auth-shell-section-label">{workspaceLabel}</p>
      <nav className="auth-shell-nav" aria-label={`${workspaceLabel} sections`}>
        <ul>
          {navItems.map(item => (
            <li key={item.id}>
              <button
                type="button"
                className="auth-shell-nav-item"
                aria-current={activeNav === item.id ? 'page' : undefined}
                onClick={() =>handleNav(item)}
              >
                {editorial ? <span className="auth-shell-nav-icon" aria-hidden="true">{renderNavIcon(item.id)}</span> : null}
                <span>{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="auth-shell-user">
        {switcher}
        <div className="auth-shell-user-row">
          <span className="auth-shell-avatar" aria-hidden="true">{user?.name?.slice(0,1).toUpperCase()}</span>
          <div><div className="auth-shell-user-name">{user?.name || 'Signed in'}</div>
            <div className="auth-shell-user-role">{canSwitch?"Superadmin":roleLabel}</div>
          </div>
        </div>
        <Link className="shell-site-link" to="/?public=1">Visit website</Link>
      </div>
    </>
  )

  return (
    <div className="auth-shell" data-product={themeId} data-workspace={workspace} data-editorial-shell={editorial ? '' : undefined}>
      <aside className="auth-shell-rail auth-shell-rail--desktop" aria-label={workspaceLabel}>
        {railContent}
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className="auth-shell-overlay"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={() =>setMobileOpen(false)}
        />
      ) : null}
      <aside
        ref={drawerRef}
        id={drawerId}
        className={`auth-shell-rail auth-shell-rail--drawer${mobileOpen ? ' is-open' : ''}`}
        aria-label={workspaceLabel}
        aria-hidden={!mobileOpen}
        {...(!mobileOpen ? { inert: true } : {})}
      >
        <button className="drawer-close" type="button" aria-label="Close navigation" onClick={()=>{setMobileOpen(false);menuRef.current?.focus()}}>×</button>
        {railContent}
      </aside>

      <div className="auth-shell-main" inert={mobileOpen}>
        <header className="auth-shell-topbar">
          <button
            ref={menuRef}
            type="button"
            className="auth-shell-menu"
            onClick={() =>setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            aria-controls={drawerId}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <Link to={brandHref} className="auth-shell-brand">
            <img src="/skylent-purple-mark.svg" width={26} height={26} alt=""/>
            <span className="auth-shell-wordmark">Skylent</span>
          </Link>
          <span className="auth-shell-badge">{canSwitch && role==="Admin" ? "Super Admin" : role}</span>
          <nav className="auth-shell-crumb" aria-label="Breadcrumb">
            <Link to={brandHref}>{workspaceLabel}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{bar ?? activeItem?.label ?? workspaceLabel}</span>
          </nav>
          <div className="auth-shell-actions">
            <InstallAppPrompt variant="dashboard" />
            <HeaderNotifications variant="dashboard" />
            <Link to="/?public=1" className="shell-home">Website</Link>
            <button type="button" className="shell-exit" onClick={handleLogout}>Sign out</button>
          </div>
        </header>

        <div className="auth-shell-content">
          {header}
          {children}
        </div>
      </div>

      <nav inert={mobileOpen} className="auth-shell-bottom-nav" aria-label={`${workspaceLabel} quick navigation`}>
        {mobileNav.map(item => (
          <button
            key={item.id}
            type="button"
            aria-current={activeNav === item.id ? 'page' : undefined}
            onClick={() =>handleNav(item)}
          >
            {renderNavIcon(item.id)}
            <span>{item.short ?? item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

export function AuthDashboardLayout({
  primary,
  rail,
  className,
}: {
  primary: ReactNode
  rail: ReactNode
  className?: string
}) {
  return (
    <div className={`auth-dashboard-layout${className ? ` ${className}` : ''}`}>
      <div className="auth-dashboard-primary">{primary}</div>
      <aside className="auth-dashboard-rail">{rail}</aside>
    </div>
  )
}
