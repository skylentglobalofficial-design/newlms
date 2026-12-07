import { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { HeaderWalletAndNotifications } from './learner/HeaderWalletAndNotifications'
import { HomepageAnnouncement } from './HomepageAnnouncement'
import { useSiteContent } from '../hooks/useSiteContent'
import { HomepageLinksContext, useHomepageSectionAvailability } from '../context/HomepageLinksContext'
import { HOMEPAGE_OVERVIEW_HASH, resolveHomepageHref, resolveHomepageLinks, type HomepageSectionAvailability } from '../lib/homepage-links'
import { catalogueCardRows } from './programme/catalogue-presentation'
import {
  courseEnrollmentMessage,
  programEnrollmentMessage,
  type CatalogEnrollmentStatus,
  fetchCatalogCourses,
  fetchCatalogPrograms,
} from '../lib/catalog-api'
import { fulfillCatalogEnrollment, learnPathForWorkspace } from '../lib/catalog-enrollment'
import type { UserRole } from '../context/AuthContext'
import { C, T } from '../tokens'
import { PublicCanvas, useAuroraTheme } from './foundation'
import { getDomainAccent, type AuroraThemeId } from '../aurora-themes'
import { ArrowRight, type JourneyStage } from './skylent/primitives'
import SiteAssistant from './skylent/SiteAssistant'
import { InstallAppPrompt } from './skylent/InstallAppPrompt'
import { TermsConsent } from './legal/TermsConsent'
import { rememberEnrolConsent } from '../lib/policy'
import { buildSkylentTiersForPrice, saveStoredCourseTier, type SkylentTierId } from '../lib/enrolment-tiers'

// Re-export color tokens for backward compatibility
export { C } from '../tokens'

// ── PRODUCT VISUAL REFS ──
export const IMG = {
  studentsLecture: 'skylent:schooling-classroom',
  groupTech: 'skylent:fullstack-workspace',
}

// ── HOOKS ──
export function useFadeIn(threshold = 0.08) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reveal = () => setVisible(true)
    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight * 0.98 && rect.bottom > 0) {
      reveal()
      return
    }
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { reveal(); obs.disconnect() } }, { threshold, rootMargin: '80px 0px' })
    obs.observe(el)
    const fallback = window.setTimeout(reveal, 700)
    return () => { obs.disconnect(); window.clearTimeout(fallback) }
  }, [threshold])
  return { ref, visible }
}

export function useInView() {
  const ref = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); obs.disconnect() } }, { threshold: 0.1 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return { ref, inView }
}

export function useCountUp(target: number, inView: boolean, duration = 1600) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (!inView) return
    let start: number | null = null
    let raf: number
    const tick = (ts: number) => {
      if (!start) start = ts
      const p = Math.min((ts - start) / duration, 1)
      setVal(Math.round(p * target))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [inView, target, duration])
  return val
}

// ── FADE IN COMPONENT ──
export function FadeIn({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const capped = Math.min(delay, 80)
  return (
    <div className={`skylent-fade-in${className ? ` ${className}` : ''}`} style={capped ? { animationDelay: `${capped}ms` } : undefined}>
      {children}
    </div>
  )
}

// ── ENROLLMENT MODAL (V62: Instant 0ms GPU-Lag-Free 3-Tier Plan Selector) ──
export type CatalogEnrollItem = {
  kind: 'course' | 'program'
  slug: string
  title: string
  enrollmentStatus?: CatalogEnrollmentStatus
  enrollable: boolean
  linkedCourseSlugs?: string[]
  initialTier?: SkylentTierId
}

export function EnrollmentModal({ item, onClose }: { item: CatalogEnrollItem; onClose: () => void; themeId?: AuroraThemeId }) {
  const navigate = useNavigate()
  const [offer, setOffer] = useState<{ tier: SkylentTierId; price: number } | null>(null)
  const [loadingOffer, setLoadingOffer] = useState(item.enrollable)
  useEffect(() => {
    if (!item.enrollable) return
    const controller = new AbortController()
    const query = new URLSearchParams({ targetKind: item.kind, targetSlug: item.slug })
    fetch(`/api/v1/payments/offer?${query}`, { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(payload => { if (!controller.signal.aborted) setOffer(payload?.data ?? null) })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLoadingOffer(false) })
    return () => controller.abort()
  }, [item.enrollable, item.kind, item.slug])
  const tiers = buildSkylentTiersForPrice(0).filter(tier => tier.id === offer?.tier)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onCloseRef.current()
      }
      if (e.key !== "Tab") return
      const targets = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled])') ?? [])
      const first = targets[0]
      const last = targets.at(-1)
      const active = document.activeElement
      if (!first || !last) return
      if (e.shiftKey ? active === first : active === last) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      }
    }
    window.addEventListener("keydown", onKey)
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKey)
      previouslyFocused?.focus()
    }
  }, [])

  function handleBuyPlan(tierId: SkylentTierId) {
    if (!item.enrollable) {
      onClose()
      navigate("/contact")
      return
    }
    saveStoredCourseTier(item.slug, tierId)
    for (const linked of item.linkedCourseSlugs ?? []) {
      saveStoredCourseTier(linked, tierId)
    }
    onClose()
    const params = new URLSearchParams({
      kind: item.kind,
      slug: item.slug,
    })
    navigate(`/checkout?${params.toString()}`)
  }

  return (
    <>
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(15, 23, 42, 0.72)",
          backdropFilter: "blur(4px)",
          zIndex: 500,
        }}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="enrollment-modal-title"
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%,-50%)",
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: 20,
          padding: 0,
          width: 820,
          maxWidth: "96vw",
          zIndex: 501,
          boxShadow: "0 28px 70px -12px rgba(15, 23, 42, 0.45)",
          overflowY: "auto",
          maxHeight: "92vh",
          fontFamily: "var(--font-body)",
        }}
      >
        {/* Clean Header */}
        <div
          style={{
            background: "#ffffff",
            borderBottom: "1px solid #e2e8f0",
            padding: "20px 28px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: "#5142b5",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                display: "block",
                marginBottom: 4,
              }}
            >
              {(item.title || "").replace(/\s+with\s+Gen\s*AI/gi, "")}
            </span>
            <h2
              id="enrollment-modal-title"
              style={{
                margin: 0,
                fontSize: "clamp(20px, 2.4vw, 26px)",
                fontWeight: 600,
                color: "#0f172a",
                fontFamily: "var(--font-display)",
              }}
            >
              Review enrolment
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close plan selection dialog"
            style={{
              background: "#f1f5f9",
              border: "1px solid #cbd5e1",
              borderRadius: 10,
              padding: "8px 14px",
              cursor: "pointer",
              color: "#334155",
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            ✕ Close
          </button>
        </div>

        {/* 3 Side-by-Side Plan Cards (Basic / Premium / Pro Recommended) */}
        <div style={{ padding: "24px 28px 28px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 285px), 1fr))",
              gap: 18,
              alignItems: "stretch",
            }}
          >
            {!offer ? <p role="status">{loadingOffer ? "Checking availability and price…" : "This offer is unavailable right now."}</p> : null}
            {tiers.map((tier) => {
              const isProCard = tier.id === "flagship"
              const displayTitle =
                tier.id === "certificate"
                  ? "Skill Course Plan"
                  : "Pro Programme"
              return (
                <article
                  key={tier.id}
                  style={{
                    borderRadius: 16,
                    padding: "24px 22px",
                    background: isProCard
                      ? "linear-gradient(160deg, #2e1065 0%, #4c1d95 55%, #5142b5 100%)"
                      : "#ffffff",
                    color: isProCard ? "#ffffff" : "#0f172a",
                    border: isProCard ? "2px solid #6d28d9" : "1px solid #e2e8f0",
                    boxShadow: isProCard
                      ? "0 20px 44px -14px rgba(76, 29, 149, 0.45)"
                      : "0 8px 24px -12px rgba(15, 23, 42, 0.08)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 18,
                  }}
                >
                  <div>
                    {/* Plan Name + Recommended Badge */}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 12,
                      }}
                    >
                      <h3
                        style={{
                          margin: 0,
                          fontSize: 19,
                          fontWeight: 600,
                          color: isProCard ? "#ffffff" : "#0f172a",
                        }}
                      >
                        {displayTitle}
                      </h3>
                      {isProCard ? (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: "4px 10px",
                            borderRadius: 999,
                            background: "rgba(255,255,255,0.2)",
                            color: "#ffffff",
                          }}
                        >
                          {tier.shortBadge}
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "3px 9px",
                            borderRadius: 999,
                            background: tier.includesCareerOS ? "#f5f3ff" : "#f1f5f9",
                            color: tier.includesCareerOS ? "#5142b5" : "#475569",
                          }}
                        >
                          {tier.shortBadge}
                        </span>
                      )}
                    </div>

                    {/* Price + Strikethrough MRP */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: 10,
                        marginBottom: 16,
                      }}
                    >
                      <strong
                        style={{
                          fontSize: 28,
                          fontWeight: 600,
                          color: isProCard ? "#ffffff" : "#0f172a",
                        }}
                      >
                        ₹{offer?.price.toLocaleString("en-IN")}
                      </strong>

                    </div>

                    {/* Buy Now Button */}
                    <button
                      type="button"
                      onClick={() => handleBuyPlan(tier.id)}
                      style={{
                        width: "100%",
                        padding: "12px 18px",
                        borderRadius: 10,
                        border: isProCard ? "none" : "1px solid #ddd6fe",
                        background: isProCard ? "#ffffff" : "#ede9fe",
                        color: isProCard ? "#3b0764" : "#5142b5",
                        fontSize: 14.5,
                        fontWeight: 600,
                        cursor: "pointer",
                        marginBottom: 18,
                        transition: "transform 120ms ease",
                      }}
                    >
                      Review checkout
                    </button>

                    {/* Feature List */}
                    <div
                      style={{
                        borderTop: isProCard
                          ? "1px solid rgba(255,255,255,0.18)"
                          : "1px solid #f1f5f9",
                        paddingTop: 14,
                        display: "grid",
                        gap: 10,
                      }}
                    >
                      {tier.features.map((feat) => (
                        <div
                          key={feat}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 9,
                            fontSize: 13,
                            lineHeight: 1.45,
                            color: isProCard ? "#f8fafc" : "#334155",
                          }}
                        >
                          <span
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: "50%",
                              background: isProCard ? "rgba(255,255,255,0.22)" : "#dcfce7",
                              color: isProCard ? "#ffffff" : "#15803d",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 11,
                              fontWeight: 600,
                              flexShrink: 0,
                              marginTop: 1,
                            }}
                          >
                            ✓
                          </span>
                          <span>{feat}</span>
                        </div>
                      ))}
                      {(tier.notIncluded ?? []).map((nf) => (
                        <div
                          key={nf}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 9,
                            fontSize: 12.5,
                            lineHeight: 1.45,
                            color: isProCard ? "rgba(255,255,255,0.55)" : "#94a3b8",
                          }}
                        >
                          <span
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: "50%",
                              background: "#f1f5f9",
                              color: "#94a3b8",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 10,
                              fontWeight: 600,
                              flexShrink: 0,
                              marginTop: 1,
                            }}
                          >
                            ✕
                          </span>
                          <span>{nf}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}

type PublicNavGroup = { label: string; to: string; tagline: string; match: readonly string[] }

function underRoute(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`)
}

function groupIsCurrent(group: PublicNavGroup, pathname: string, hash = ''): boolean {
  if (group.to.includes('#')) return group.to === pathname + hash
  return group.match.some((base) => underRoute(pathname, base))
}

/** Stage of the public journey a route belongs to. Routes outside the journey have no current stage. */
export function journeyStageFor(pathname: string): JourneyStage | undefined {
  const under = (base: string) => underRoute(pathname, base)
  if (pathname === '/' || under('/path')) return 'Discover'
  if (['/programmes', '/programs', '/courses', '/skills', '/education', '/exams', '/school'].some(under)) return 'Choose'
  if (under('/verify')) return 'Prove'
  if (under('/career-os')) return 'Grow'
  return undefined
}

const MOBILE_MENU_FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function dashRoute(role: UserRole): string {
  switch (role) {
    case 'student': return '/dashboard/student'
    case 'faculty': return '/dashboard/faculty'
    case 'organisation': return '/dashboard/organisation'
    case 'college': return '/dashboard/college'
    case 'recruiter': return '/dashboard/recruiter'
    case 'admin': return '/dashboard/curriculum'
    case 'superadmin': return '/dashboard/admin'
  }
}

/* Generic destinations complement the current published catalogue fetched by the search UI. */
type SearchEntry = { label: string; to: string; group: 'Courses' | 'Programmes' | 'Degrees' | 'Explore'; keywords?: string }
const SEARCH_INDEX: readonly SearchEntry[] = [
  { label: 'Workshops & Elixir Case Store', to: '/events', group: 'Explore', keywords: 'workshop webinar elixir coins case study cashback' },
  { label: 'All courses', to: '/courses', group: 'Courses', keywords: 'all courses programmes certification professional catalogue' },
  { label: 'Certification programmes', to: '/courses?type=certification', group: 'Programmes', keywords: 'certificate short' },
  { label: 'Professional programmes', to: '/courses?type=professional', group: 'Programmes', keywords: 'capstone career' },
  { label: 'Undergraduate degrees', to: '/education?level=ug', group: 'Degrees', keywords: 'ug bachelor degree' },
  { label: 'Postgraduate degrees', to: '/education?level=pg', group: 'Degrees', keywords: 'pg postgraduate degree' },
  { label: 'Online degrees', to: '/education?mode=online', group: 'Degrees', keywords: 'distance remote' },
  { label: 'Campus degrees', to: '/education?mode=campus', group: 'Degrees', keywords: 'offline in person college' },
  { label: 'Pro Programmes', to: '/courses?type=professional', group: 'Explore', keywords: 'career profile resume jobs projects evidence' },
  { label: 'For institutions', to: '/institutions', group: 'Explore', keywords: 'college university partner' },
  { label: 'Check a certificate', to: '/verify', group: 'Explore', keywords: 'verify certificate' },
  { label: 'For Employers', to: '/employers', group: 'Explore', keywords: 'verify candidate recruiting early access' },
  { label: 'Contact', to: '/contact', group: 'Explore', keywords: 'help support call counselling' },
]
const SEARCH_DEFAULT_GROUPS: readonly SearchEntry['group'][] = ['Courses', 'Degrees']

function searchSuggestionsFor(query: string, index: readonly SearchEntry[] = SEARCH_INDEX): SearchEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) return index.filter((item) => SEARCH_DEFAULT_GROUPS.includes(item.group)).slice(0, 5)
  return index.filter((item) => `${item.label} ${item.keywords ?? ''}`.toLowerCase().includes(q)).slice(0, 8)
}

function searchPathFor(query: string, index: readonly SearchEntry[]) {
  const q = query.trim()
  const first = searchSuggestionsFor(q, index)[0]
  return first ? first.to : `/courses?q=${encodeURIComponent(q)}`
}

function groupedHints(hints: SearchEntry[]): [string, SearchEntry[]][] {
  const out: [string, SearchEntry[]][] = []
  for (const hint of hints) {
    const last = out[out.length - 1]
    if (last && last[0] === hint.group) last[1].push(hint)
    else out.push([hint.group, [hint]])
  }
  return out
}

/** Nav availability marks use the shared truth chips, so the header stays inside the frozen palette. */
export function Nav() {
  const { content } = useSiteContent()
  const homeAvailability = useHomepageSectionAvailability()
  const [catalogueSearch, setCatalogueSearch] = useState<SearchEntry[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const navRef = useRef<HTMLDivElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const mobileMenuRef = useRef<HTMLDivElement>(null)
  const mobileMenuWasOpenRef = useRef(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuth()

  // One measured clearance for the announcement, navigation row and safe-area inset.
  useLayoutEffect(() => {
    const header = navRef.current
    const canvas = header?.closest<HTMLElement>('.skylent-public-canvas')
    if (!header || !canvas) return
    let lastHeight = 0
    const measure = () => {
      const height = Math.ceil(header.getBoundingClientRect().height)
      if (height > 0 && height !== lastHeight) {
        canvas.style.setProperty('--site-header-h', `${height}px`)
        lastHeight = height
      }
    }
    measure()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(header)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      canvas.style.removeProperty('--site-header-h')
    }
  }, [])

  const navGroups: readonly PublicNavGroup[] = resolveHomepageLinks(content.navigation, content, homeAvailability, location.search).map(item => ({
    label: item.label, to: item.href, tagline: item.label,
    match: item.href === '/courses' ? ['/courses', '/course', '/programmes', '/programs']
      : item.href.startsWith('/') && !item.href.includes('#') ? [item.href.split('?')[0]] : [],
  }))
  // Search published catalogue records so newly authored courses are discoverable.
  useEffect(() => {
    if (!searchOpen && !menuOpen) return
    let active = true
    void Promise.allSettled([fetchCatalogPrograms(), fetchCatalogCourses()]).then(([programs, courses]) => {
      if (!active) return
      const rows = catalogueCardRows(programs.status === 'fulfilled' ? programs.value : [], courses.status === 'fulfilled' ? courses.value : [])
      setCatalogueSearch(rows.map(row => ({label:row.title,to:row.href,group:'Courses',keywords:`${row.line} ${row.subject} ${row.level}`})))
    })
    return () => { active = false }
  }, [searchOpen, menuOpen])
  const searchIndex = [...catalogueSearch, ...SEARCH_INDEX].flatMap(item => {
    const to = resolveHomepageHref(item.to, content, homeAvailability, location.search)
    return to ? [{ ...item, to }] : []
  })

  // Primary action: sign up when signed out, back to learning when signed in. Find My Path is no
  // longer a header destination; path discovery happens inside Skylent AI.
  const pathCta = useMemo(
    () => (user ? { to: dashRoute(user.role), label: 'My learning' } : { to: '/signup', label: 'Get started' }),
    [user],
  )

  useEffect(() => {
    if (!menuOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [menuOpen])

  useEffect(() => {
    setMenuOpen(false)
    setAccountOpen(false)
    setSearchOpen(false)
  }, [location.pathname, location.hash])


  useEffect(() => {
    if (menuOpen) {
      mobileMenuWasOpenRef.current = true
      return
    }
    if (!mobileMenuWasOpenRef.current) return
    mobileMenuWasOpenRef.current = false
    requestAnimationFrame(() => menuTriggerRef.current?.focus())
  }, [menuOpen])

  useEffect(() => {
    if (!menuOpen) return
    const menuRoot = mobileMenuRef.current
    if (!menuRoot) return
    const rootEl: HTMLElement = menuRoot

    function focusables(): HTMLElement[] {
      return Array.from(rootEl.querySelectorAll<HTMLElement>(MOBILE_MENU_FOCUSABLE)).filter(
        (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true',
      )
    }

    requestAnimationFrame(() => {
      const closeBtn = rootEl.querySelector<HTMLElement>('.skn-sheet__close')
      ;(closeBtn ?? focusables()[0])?.focus()
    })

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Tab') return
      const items = focusables()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement as HTMLElement | null
      if (e.shiftKey) {
        if (active === first || !rootEl.contains(active)) {
          e.preventDefault()
          last.focus()
        }
        return
      }
      if (active === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  useEffect(() => {
    function onEscape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      setAccountOpen(false)
      setSearchOpen(false)
      if (menuOpen) {
        e.preventDefault()
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [menuOpen])

  useEffect(() => {
    function onPointer(e: MouseEvent) {
      if (!navRef.current?.contains(e.target as Node)) {
        setAccountOpen(false)
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [])

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    if (!q) return
    setSearchQuery('')
    setSearchOpen(false)
    setMenuOpen(false)
    navigate(searchPathFor(q, searchIndex))
  }

  function pickSearchSuggestion(to: string) {
    setSearchQuery('')
    setSearchOpen(false)
    setMenuOpen(false)
    navigate(to)
  }

  const searchHints = searchSuggestionsFor(searchQuery, searchIndex)
  const accountPath = user ? dashRoute(user.role) : '/login'
  const closeSheet = () => setMenuOpen(false)

  return (
    <div ref={navRef} role="banner" className={`skylent-site-nav skn${location.pathname === '/' ? ' skn--home' : ''}`}>
      {location.pathname === '/' && <HomepageAnnouncement />}
      <nav aria-label="Primary">
      <div className="skn__bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Link to="/" className="skn__mark" aria-label={`${content.brand.name} home`} style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
            <img src="/skylent-ribbon-mark.png" alt="" aria-hidden="true" width={28} height={28} style={{ width: 28, height: 28, objectFit: "contain", display: "block", flexShrink: 0 }} />
            <span>{content.brand.name}</span>
          </Link>
        </div>

        <ul className="skn__links">
          {navGroups.map((group) => (
            <li key={group.label} className="skn__group">
              <Link to={group.to} className="skn__link" aria-current={groupIsCurrent(group, location.pathname, location.hash) ? 'page' : undefined}>
                {group.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="skn__actions">
          <div className="skn__search">
            <button
              type="button"
              className="skn__icon-btn"
              aria-label="Search"
              aria-expanded={searchOpen}
              aria-controls="nav-search-panel"
              onClick={() => {
                setAccountOpen(false)
                setSearchOpen((isOpen) => !isOpen)
                window.setTimeout(() => searchRef.current?.focus(), 0)
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><line x1="20" y1="20" x2="16.5" y2="16.5" /></svg>
            </button>
            {searchOpen ? (
              <form id="nav-search-panel" className="skn-search" onSubmit={handleSearch}>
                <input
                  ref={searchRef}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search courses, degrees, or verify a certificate"
                  aria-label="Search Skylent"
                  autoComplete="off"
                />
                {searchHints.length > 0 ? (
                  groupedHints(searchHints).map(([group, hints]) => (
                    <div key={group} className="skn-search__group">
                      <p className="skn-search__heading">{group}</p>
                      <ul aria-label={group}>
                        {hints.map((item) => (
                          <li key={item.to}>
                            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => pickSearchSuggestion(item.to)}>
                              {item.label}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                ) : (
                  <p className="skn-search__empty">No match in the menu. Press Enter to search courses.</p>
                )}
              </form>
            ) : null}
          </div>

          {user ? (
            <>
            <HeaderWalletAndNotifications variant="public" />
            <div className="skn__account">
              <button
                type="button"
                className="skn__account-btn"
                aria-expanded={accountOpen}
                aria-haspopup="true"
                aria-controls="nav-account-menu"
                aria-label={`Account menu${user.name ? `, ${user.name}` : ''}`}
                onClick={() => {
                  setSearchOpen(false)
                  setAccountOpen((isOpen) => !isOpen)
                }}
              >
                <span className="skn__avatar" aria-hidden="true">{user.avatar}</span>
                <span className="skn__account-name">{user.name.length > 14 ? `${user.name.slice(0, 14)}...` : user.name}</span>
              </button>
              {accountOpen ? (
                <div id="nav-account-menu" className="skn-menu skn-menu--account" role="group" aria-label="Account">
                  <Link to={accountPath} className="skn-menu__item">
                    <span className="skn-menu__label">Your account</span>
                  </Link>
                  <button
                    type="button"
                    className="skn-menu__item"
                    onClick={() => {
                      logout()
                      navigate('/')
                      setAccountOpen(false)
                    }}
                  >
                    <span className="skn-menu__label">Sign out</span>
                  </button>
                </div>
              ) : null}
            </div>
            </>
          ) : (
            <>

              <Link to="/login" className="skn__signin">
                Sign in
              </Link>
            </>
          )}

          <InstallAppPrompt variant="nav" />

          <Link to={pathCta.to} className="skn__cta sk-btn sk-btn-primary">
            {pathCta.label}
            <ArrowRight />
          </Link>

          <button
            ref={menuTriggerRef}
            type="button"
            className="skn__burger"
            aria-expanded={menuOpen}
            aria-controls="mobile-site-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => {
              setAccountOpen(false)
              setSearchOpen(false)
              setMenuOpen((isOpen) => !isOpen)
            }}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div ref={mobileMenuRef} id="mobile-site-menu" className="skn-sheet" role="dialog" aria-modal="true" aria-label="Site menu">
          <div className="skn-sheet__toolbar">
            <p className="skn-sheet__title">Menu</p>
            <button type="button" className="skn-sheet__close" onClick={closeSheet} aria-label="Close menu">
              Close
            </button>
          </div>

          <form className="skn-sheet__search" onSubmit={handleSearch}>
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search Skylent"
              aria-label="Search Skylent"
              autoComplete="off"
            />
            <button type="submit">Search</button>
          </form>
          {searchQuery.trim() && searchHints.length > 0 ? (
            <ul className="skn-sheet__hints" aria-label="Suggestions">
              {searchHints.map((item) => (
                <li key={item.to}>
                  <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => pickSearchSuggestion(item.to)}>
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <ul className="skn-sheet__groups">
            {navGroups.map((group) => (
              <li key={group.label} className="skn-sheet__group">
                <Link to={group.to} className="skn-sheet__hub" aria-current={groupIsCurrent(group, location.pathname, location.hash) ? 'page' : undefined} onClick={closeSheet}>
                  <span className="skn-sheet__label">{group.label}</span>
                  <span className="skn-sheet__tagline">{group.tagline}</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="skn-sheet__actions">
            <Link to={pathCta.to} onClick={closeSheet} className="sk-btn sk-btn-primary">
              {pathCta.label}
              <ArrowRight />
            </Link>
            {user ? (
              <>
                <Link to="/dashboard/student" onClick={closeSheet} className="sk-btn sk-btn-secondary">
                  Elixir Wallet &amp; Case Store
                </Link>
                <Link to={accountPath} onClick={closeSheet} className="sk-btn sk-btn-secondary">
                  Your account
                </Link>
                <button
                  type="button"
                  className="sk-btn sk-btn-secondary"
                  onClick={() => {
                    logout()
                    navigate('/')
                    closeSheet()
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/events" onClick={closeSheet} className="sk-btn sk-btn-secondary">
                  Workshops &amp; Webinars
                </Link>
                <Link to="/login" onClick={closeSheet} className="sk-btn sk-btn-secondary">
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
      </nav>
    </div>
  )
}

export function Footer() {
  const { content } = useSiteContent()
  const location = useLocation()
  const homeAvailability = useHomepageSectionAvailability()
  const columns = content.footer.columns.map(column => ({ ...column, links: resolveHomepageLinks(column.links, content, homeAvailability, location.search) })).filter(column => column.links.length)
  return (
    <footer className="skylent-site-footer skf">
      <div className="skf__top">
        <div className="skf__brand">
          <Link to="/" className="skf__mark" aria-label={`${content.brand.name} home`} style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <img src="/skylent-ribbon-mark.png" alt="" aria-hidden="true" width={30} height={30} style={{ width: 30, height: 30, objectFit: "contain", display: "block", flexShrink: 0 }} />
            <span>{content.brand.name}</span>
          </Link>
          <p className="skf__line">{content.footer.description}</p>
          <p style={{ margin: "8px 0 0", fontSize: 12.5, opacity: 0.78 }}>
            <a href={`mailto:${content.footer.supportEmail}`}>{content.footer.supportEmail}</a>{content.footer.address && <> &middot; {content.footer.address}</>}
          </p>
        </div>
        <nav aria-label="Footer" className="skf__nav">
          {columns.map((column) => (
            <div key={column.title} className="skf__col">
              <h2 className="skf__title">{column.title}</h2>
              <ul className="skf__links">
                {column.links.map(({label, href}) => (
                  <li key={href + label}>
                    <Link to={href}>{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="skf__meta">
        <p>{content.footer.copyright}</p>
        <p className="skf__legal">
          <Link to="/terms">Terms &amp; Conditions</Link>
          <Link to="/privacy">Privacy Policy</Link>
        </p>
      </div>
    </footer>
  )
}

/* ── Page shell ────────────────────────────────────────────────────────────────
   Canonical public shell: PublicCanvas (surface), fixed Nav, the journey locator,
   main, Footer. The fixed-nav offset lives on the locator strip (skylent-public.css). */

export function PageShell({
  children,
  aurora,
  auroraTheme,
  homeAvailability,
  anchorReady = true,
}: {
  children: React.ReactNode
  aurora?: boolean
  auroraTheme?: AuroraThemeId
  homeAvailability?: HomepageSectionAvailability
  anchorReady?: boolean
}) {
  const location = useLocation()
  const { content } = useSiteContent()
  const autoTheme = useAuroraTheme()
  const scrolledLocation = useRef<string | null>(null)
  const overviewWasOpen = useRef(false)
  const theme = auroraTheme ?? autoTheme
  const showAurora = aurora ?? false

  useEffect(() => {
    const skipLink = document.querySelector<HTMLAnchorElement>(".figma-bypass-link")
    if (!skipLink) return
    const target = skipLink.getAttribute("href") ?? "#root"
    skipLink.setAttribute("href", "#main-content")
    return () => skipLink.setAttribute("href", target)
  }, [])

  useEffect(() => {
    // A resolving catalogue can remove a skeleton above the destination. Wait
    // for the initial home layout instead of scrolling to a transient position.
    if (!anchorReady) return
    const scrollKey = location.key + location.pathname + location.hash
    if (scrolledLocation.current === scrollKey) return
    // The overview is a modal route, not a document section. Opening or
    // dismissing it must not move the page away from its original trigger.
    if (location.pathname === '/' && location.hash === HOMEPAGE_OVERVIEW_HASH) {
      overviewWasOpen.current = true
      scrolledLocation.current = scrollKey
      return
    }
    if (overviewWasOpen.current) {
      overviewWasOpen.current = false
      if (location.pathname === '/' && !location.hash) {
        scrolledLocation.current = scrollKey
        return
      }
    }
    if (location.hash) {
      const rawId = location.hash.replace('#', '')
      const id = rawId === 'courses' ? 'programmes' : rawId === 'testimonials' ? 'learner-stories' : rawId
      const frame = requestAnimationFrame(() => {
        scrolledLocation.current = scrollKey
        const el = document.getElementById(id)
        if (el) {
          const headerHeight = document.querySelector<HTMLElement>('.skylent-public-canvas .skn')?.getBoundingClientRect().height ?? T.navH
          const y = el.getBoundingClientRect().top + window.scrollY - (headerHeight + 8)
          window.scrollTo({ top: y, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
        } else {
          // The section is missing or not rendered yet: start at the top, not at the previous page's scroll position.
          window.scrollTo(0, 0)
        }
      })
      return () => cancelAnimationFrame(frame)
    } else {
      scrolledLocation.current = scrollKey
      window.scrollTo(0, 0)
    }
  }, [location.pathname, location.hash, location.key, anchorReady])

  return (
    <HomepageLinksContext.Provider value={{ content, available: homeAvailability ?? {} }}><PublicCanvas themeId={theme} aurora={showAurora}>
      <Nav />
      {/* Clearance follows the full header, including an active announcement. */}
      <div className="sk-shell-locator" aria-hidden="true" />
      <main id="main-content" tabIndex={-1} className="skylent-public-main">{children}</main>
      <Footer />
      {/* Site-wide Skylent AI: POST /api/v1/reva/chat (legacy internal route name). */}
      {(location.pathname === "/" || /^\/(?:courses|programmes|programs)(?:\/|$)/.test(location.pathname)) && <SiteAssistant />}
    </PublicCanvas></HomepageLinksContext.Provider>
  )
}

// ── GLOBAL CSS ──
export const globalCSS = `
  @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
  @keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:0.35 } }
  @keyframes spin { to { transform: rotate(360deg) } }

  * { box-sizing: border-box; }

  .skylent-section-divider {
    height: 1px;
    background: rgba(21,23,26,0.10);
    max-width: var(--max-w);
    margin: 0 auto;
  }

  .contextual-nav-panel { display: block; }
  .contextual-nav-bar { display: none; }
  .contextual-nav-bar-scroll::-webkit-scrollbar { display: none; }
  .hero-grid > *, .two-col > *, .two-col-sm > *, .institution-partnership-grid > * { min-width: 0; }

  @media (max-width: 1100px) {
    .contextual-nav-panel { display: none !important; }
    .contextual-nav-bar { display: block !important; }
    .career-hero-visual-wrap { display: block !important; }
    .hero-grid, .two-col, .two-col-sm, .skylent-page-hero { grid-template-columns: 1fr !important; gap: 32px !important; }
    .program-detail-grid { grid-template-columns: 1fr !important; }
    .program-hero-layout { grid-template-columns: 1fr !important; }
    .program-curriculum-layout { grid-template-columns: 1fr !important; }
    .program-outcomes-split { grid-template-columns: 1fr !important; }
    .three-col { grid-template-columns: 1fr 1fr !important; }
    .programs-grid { grid-template-columns: 1fr 1fr !important; }
    .intent-grid { grid-template-columns: 1fr 1fr !important; }
    .process-grid { grid-template-columns: repeat(3, 1fr) !important; }
    .career-grid { grid-template-columns: repeat(4, 1fr) !important; }
    .footer-grid { grid-template-columns: 1fr 1fr !important; gap: 24px !important; }
    .edu-grid { grid-template-columns: 1fr !important; gap: 20px !important; }
    .dash-grid { grid-template-columns: 1fr !important; }
    .hero-float { display: none !important; }
    .hero-visual, .skylent-hero-visual { aspect-ratio: 4/3 !important; max-height: 380px !important; }
    .hero-visual img, .skylent-hero-visual img { transform: none !important; }
  }
  @media (max-width: 768px) {
    .skylent-page-hero { gap: 28px !important; }
    .skylent-display-lg { font-size: clamp(30px, 8vw, 44px) !important; }
    .education-journey { grid-template-columns: 1fr !important; gap: 40px !important; }
    .education-journey-line { display: none !important; }
    .education-journey-arrow { display: none !important; }
    .education-discovery { grid-template-columns: 1fr !important; }
    .education-ug-grid { grid-template-columns: 1fr !important; }
    .education-ug-grid > *:first-child { order: 1; }
    .education-ug-grid > *:last-child { order: 0; }
    .education-value-row { grid-template-columns: 1fr !important; gap: 12px !important; }
    .education-cat-grid { grid-template-columns: 1fr !important; }
    .education-hero-visual-wrap,
    .skills-hero-visual-wrap {
      min-height: clamp(280px, 40vh, 360px) !important;
    }
    .skills-path { overflow-x: visible; }
    .skills-path > div { grid-template-columns: repeat(2, 1fr) !important; min-width: 0 !important; gap: 24px 20px !important; }
    .skills-path-line { display: none !important; }
    .skills-hero-visual-wrap { min-height: clamp(280px, 40vh, 360px) !important; }
    .skills-discovery, .skills-pro-featured { grid-template-columns: 1fr !important; }
    .skills-cert-grid > *:first-child { order: 1; }
    .skills-cert-grid > *:last-child { order: 0; }
    .skills-proof-grid { grid-template-columns: 1fr 1fr !important; gap: 24px !important; }
    .skills-proof-grid > div { border-right: none !important; padding: 0 !important; }
    .program-overview-split { grid-template-columns: 1fr !important; }
    .program-who-split { grid-template-columns: 1fr !important; }
    .program-project-featured { grid-template-columns: 1fr !important; }
    .program-reviews-grid { grid-template-columns: 1fr !important; }
    .program-workflow-panels { grid-template-columns: 1fr !important; }
    .program-artifact-panels { grid-template-columns: 1fr !important; }
    .program-cert-split { grid-template-columns: 1fr !important; }
    .program-sticky-nav-scroll { -webkit-overflow-scrolling: touch; }
  }
  @media (max-width: 900px) {
    .career-journey > div { grid-template-columns: repeat(3, 1fr) !important; gap: 24px !important; }
    .career-journey-line { display: none !important; }
    .career-ecosystem > div { grid-template-columns: repeat(3, 1fr) !important; gap: 24px !important; }
    .institution-partnership-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 16px !important; }
  }
  @media (max-width: 375px) {
    .program-tools-strip > div { padding: 12px 16px !important; font-size: 13px !important; }
    .program-pricing-wrap { margin-left: -4px; margin-right: -4px; }
    .skills-proof-grid { grid-template-columns: 1fr !important; }
    .skills-path > div { grid-template-columns: 1fr !important; min-width: 0 !important; }
    .career-journey > div { grid-template-columns: repeat(3, 1fr) !important; gap: 28px !important; }
    .career-journey-line { display: none !important; }
    .career-ecosystem > div { grid-template-columns: repeat(2, 1fr) !important; gap: 24px !important; }
    .career-job-header { display: none !important; }
    .career-job-row { grid-template-columns: 1fr auto !important; gap: 12px !important; }
    .career-support-row { grid-template-columns: 1fr !important; gap: 8px !important; }
    .institution-type-grid { grid-template-columns: 1fr !important; }
    .career-hero-visual { min-height: 340px !important; }
  }
  @media (max-width: 640px) {
    .institution-partnership-grid { grid-template-columns: 1fr !important; gap: 20px !important; }
    .institution-ecosystem-grid { grid-template-columns: 1fr !important; gap: 32px !important; }
    .institution-ecosystem-grid > div { border-right: none !important; padding: 0 !important; }
    .institution-partnership-line { display: none !important; }
    .institution-type-grid { grid-template-columns: 1fr !important; }
    .three-col { grid-template-columns: 1fr !important; }
    .programs-grid { grid-template-columns: 1fr !important; }
    .intent-grid { grid-template-columns: 1fr 1fr !important; }
    .process-grid { grid-template-columns: 1fr 1fr !important; }
    .career-grid { grid-template-columns: repeat(2, 1fr) !important; }
    .footer-grid { grid-template-columns: 1fr 1fr !important; }
    .edu-grid { grid-template-columns: 1fr !important; }
    .flow-strip { flex-direction: column !important; }
    .flow-strip > div { width: 100% !important; }
    .flow-arrow { transform: rotate(90deg); padding: 8px 0 !important; }
    .pillar-grid { grid-template-columns: 1fr !important; }
    .skills-grid { grid-template-columns: 1fr !important; }
  }
  @media (max-width: 900px) {
    .flow-strip { flex-wrap: wrap; }
    .pillar-grid { grid-template-columns: 1fr !important; }
    .skills-grid { grid-template-columns: 1fr !important; }
  }

  @media (prefers-reduced-motion: reduce) {
    * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
  }
`
