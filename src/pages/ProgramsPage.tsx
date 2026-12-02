import { ThreePillarShowcase } from "../components/programme/ThreePillarShowcase";
/**
 * /programmes — clean 3x2 catalogue index in the Skylent Royal Midnight Navy + Crisp White theme.
 *
 * Rows come from GET /catalog/programs (or the published list when that request fails,
 * see useCatalogPrograms). Readiness uses programmeTruth, the same helper as the programme page.
 * Nothing here states a fee, a learner count, or a placement outcome.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { PageShell } from "../components/shared"
import { ArrowRight } from "../components/skylent/primitives"
import { authoredProgrammeContent } from "../components/programme/programme-content"
import { programmeTruth, type ProgrammeTruth } from "../components/programme/programme-truth"
import { programs as publishedProgrammes } from "../data"
import { useCatalogCourses, useCatalogPrograms } from "../hooks/useCatalog"
import CatalogueDetailPanel, {
  isPlainCatalogueClick,
} from "../components/programme/CatalogueDetailPanel"
import { STATUS_NOT_CONFIRMED } from "../components/programme/CatalogueNotice"
import type { CatalogCourseSummary, CatalogProgramSummary } from "../lib/catalog-api"
import { AVAILABILITY_UNKNOWN, programmesIndexIntro, publicCatalogueState, publicCatalogueStatus } from "../lib/catalogue-availability"
import { catalogueProgrammeIsOpen, isPublicProgrammeIndexRow } from "../lib/programme-catalogue"
import { catalogueDetailPath, programmeSubject, readCatalogueSelection, standalonePublishedCourses, type CatalogueSelection } from "../lib/learner-discovery"
import { programmeDiscoveryFor } from "../lib/programme-discovery"
import analyticsVisual from "@/assets/site/home/program-analytics-800.webp"
import productVisual from "@/assets/site/home/program-product-800.webp"
import scienceVisual from "@/assets/site/degree-computing.jpg"
import webVisual from "@/assets/site/home/program-web-800.webp"
import aiVisual from "@/assets/site/program-ai.jpg"
import sqlVisual from "@/assets/site/program-library.jpg"
import "./ProgramsIndex.css"

type Kind = "certification" | "professional"
type Row = {
  program: CatalogProgramSummary
  truth: ProgrammeTruth
  kind: Kind
  title: string
  role: string
  line: string
  category: string
  image: string
  alt: string
  meta: string
  labBadge: string
  skills: readonly string[]
  search: string
}

const PROGRAMME_ORDER = [
  "data-analytics-pro",
  "product-management",
  "data-science-ai",
  "full-stack",
  "generative-ai-program",
  "sql-certificate",
] as const

const CARD_FACE: Record<
  string,
  {
    title: string
    role: string
    line: string
    category: string
    image: string
    alt: string
    meta: string
    labBadge: string
    skills: readonly string[]
  }
> = {
  "data-analytics-pro": {
    title: "Data Analytics",
    role: "For future Data & Business Analysts",
    line: "Go from cleaning raw spreadsheets to writing real SQL queries and defending a commercial revenue review.",
    category: "Data & SQL",
    image: analyticsVisual,
    alt: "Analytics charts and notebook on a desk.",
    meta: "5 modules · 15 lessons · 1 graded capstone",
    labBadge: "Northwind SQL Lab · 166 Rows",
    skills: ["SQL Joins & CTEs", "Spreadsheets", "Margin Audit"],
  },
  "product-management": {
    title: "Product Management",
    role: "For future Product Managers & APMs",
    line: "Learn how to interview users, isolate operational bottlenecks, and write a clear 6-week engineering spec.",
    category: "Product Strategy",
    image: productVisual,
    alt: "Product working session around a table.",
    meta: "5 modules · 15 lessons · 1 graded capstone",
    labBadge: "Harbor Desk PRD Studio",
    skills: ["PRD Scoping", "User Research", "Feature Triage"],
  },
  "data-science-ai": {
    title: "Data Science & AI",
    role: "For future Data Scientists & Analytics Engineers",
    line: "Master both SQL revenue analysis and Python automation pipelines to build and validate customer retention models.",
    category: "SQL + Python Dual Track",
    image: scienceVisual,
    alt: "Data science code and cohort analysis on screens.",
    meta: "10 modules · 30 lessons · 2 capstones",
    labBadge: "SQL + Python Dual Sandbox",
    skills: ["SQL + Python", "Cohort Analysis", "Churn Modelling"],
  },
  "full-stack": {
    title: "Full Stack Development",
    role: "For future Full-Stack & Backend Engineers",
    line: "Build complete web applications from scratch using React, TypeScript, Node/Express APIs, and PostgreSQL databases.",
    category: "Web Engineering",
    image: webVisual,
    alt: "Full-stack engineering workspace on a laptop.",
    meta: "5 modules · 15 lessons · 1 graded capstone",
    labBadge: "React, Node & PostgreSQL Lab",
    skills: ["React & TypeScript", "Node REST APIs", "PostgreSQL"],
  },
  "generative-ai-program": {
    title: "Generative AI",
    role: "For future AI & LLM Engineers",
    line: "Build reliable AI assistants that search real company documents, cite their sources, and refuse to hallucinate.",
    category: "Applied AI Systems",
    image: aiVisual,
    alt: "Generative AI system architecture and evaluation studio.",
    meta: "5 modules · 15 lessons · 1 graded capstone",
    labBadge: "Grounded RAG & Eval Studio",
    skills: ["Grounded RAG", "Prompt Guardrails", "LLM Evals"],
  },
  "sql-certificate": {
    title: "SQL for Business Analytics",
    role: "Focused single-skill SQL track",
    line: "Learn to filter, join, and aggregate multi-table retail data directly in the browser SQL workbench.",
    category: "SQL Foundation",
    image: sqlVisual,
    alt: "SQL query and analytics workspace.",
    meta: "5 modules · 15 lessons · Live SQL lab",
    labBadge: "Browser SQL Workbench",
    skills: ["Multi-Table Joins", "Aggregations", "Data Quality"],
  },
}

const KIND_COPY: Record<Kind, { title: string; lead: string; label: string }> = {
  certification: {
    title: "Skill Courses (₹1,499)",
    lead: "Focused single-skill tracks backed by in-browser practice.",
    label: "Skill Courses",
  },
  professional: {
    title: "Pro Programs (₹11,999)",
    lead: "Step-by-step career tracks combining lessons, live labs, and a final capstone project you can show employers.",
    label: "Pro Programs",
  },
}


function kindOf(program: CatalogProgramSummary): Kind | null {
  const slugKey = (program.slug || "").toLowerCase()
  const SKILL_SLUGS = ["data-analytics-pro", "data-analytics", "product-management", "python-programming", "sql-for-business-analytics"]
  const PRO_SLUGS = ["full-stack", "full-stack-web", "data-science-ai", "generative-ai-program", "generative-ai"]
  if (SKILL_SLUGS.includes(slugKey)) return "certification"
  if (PRO_SLUGS.includes(slugKey)) return "professional"
  const type = program.programType.toUpperCase()
  if (type === "CERTIFICATE") return "certification"
  if (type === "PROFESSIONAL" || !type) return "professional"
  return null
}

function outcomeFor(slug: string): string {
  return publishedProgrammes.find((program) => program.slug === slug)?.outcome ?? ""
}

function toRow(program: CatalogProgramSummary, courses: readonly CatalogCourseSummary[]): Row | null {
  if (!isPublicProgrammeIndexRow(program)) return null
  const kind = kindOf(program)
  if (!kind) return null
  const truth = programmeTruth(program)
  const face = CARD_FACE[program.slug]
  const content = truth.state === "live" ? authoredProgrammeContent(program.slug) : null
  const discovery = content ? programmeDiscoveryFor(program.slug) : null
  const title = face?.title || discovery?.courseTitle || program.name
  const role = face?.role || "Structured skill pathway"
  const line = face?.line || content?.cardLine || program.desc || "Interactive lessons, browser labs, and graded project work."
  const category = programmeSubject(program, courses)
  const image = face?.image || analyticsVisual
  const alt = face?.alt || `${title} workspace preview`
  const meta = face?.meta || "5 modules · 15 lessons · 1 capstone"
  const labBadge = face?.labBadge || "In-Browser Lab Studio"
  const skills = face?.skills || ["Guided Lessons", "Browser Lab", "Capstone Project"]
  return {
    program,
    truth,
    kind,
    title,
    role,
    line,
    category,
    image,
    alt,
    meta,
    labBadge,
    skills,
    search: `${title} ${program.name} ${role} ${line} ${category} ${skills.join(" ")} ${outcomeFor(program.slug)}`.toLowerCase(),
  }
}

function presentedOpen(row: Row): boolean {
  return catalogueProgrammeIsOpen(row.program) && row.truth.state === "live"
}

function statusText(row: Row, confirmed: boolean): string {
  const state = publicCatalogueState(confirmed, presentedOpen(row))
  if (state === "unknown" || state === "open") return confirmed ? "Open for enrolment" : STATUS_NOT_CONFIRMED
  if (row.truth.comingLater) return publicCatalogueStatus("closed")
  return row.truth.linked.some((course) => course.authored) ? "Linked courses" : "Programme listing"
}

type OpenDetails = (selection: CatalogueSelection) => void

function CatalogueCardLink({ selection, openDetails, children }: {
  selection: CatalogueSelection
  openDetails: OpenDetails
  children: ReactNode
}) {
  return (
    <Link
      to={catalogueDetailPath(selection)}
      className="pgx-card__link"
      aria-haspopup="dialog"
      data-clear-launcher
      onClick={(event) => {
        if (!isPlainCatalogueClick(event)) return
        event.preventDefault()
        openDetails(selection)
      }}
    >
      {children}
    </Link>
  )
}

function ProgrammeCard({ row, confirmed, openDetails }: { row: Row; confirmed: boolean; openDetails: OpenDetails }) {
  const isPro = row.kind === "professional"
  return (
    <li className="pgx-card">
      <CatalogueCardLink selection={{ kind: "program", slug: row.program.slug }} openDetails={openDetails}>
        <span className="pgx-card__media">
          <img src={row.image} alt="" width={800} height={500} loading="lazy" decoding="async" />
          <span className={confirmed && presentedOpen(row) ? "pgx-status pgx-status--open" : "pgx-status"}>
            {statusText(row, confirmed)}
          </span>
        </span>
        <span className="pgx-card__body">
          <span className="pgx-card__kicker">{isPro ? "Pro Program · 4–6 months" : "Skill Course · 6–8 weeks"}</span>
          <strong className="pgx-card__title">{row.title}</strong>
          <span className="pgx-card__line">{row.truth.state === "live" ? row.line
            : row.program.slug === "sql-certificate" ? "Explore the SQL outline and try the Northwind browser lab."
            : row.truth.linked.some(course => course.authored) ? `Linked learning: ${row.truth.linked.map(course => course.title).join(" and ")}.`
            : "View the published programme outline."}</span>
          <span className="pgx-skill-tags">
            {row.skills.map(skill => <span key={skill} className="pgx-skill-tag">{skill}</span>)}
          </span>
          <span className="pgx-card__footer">
            <span>{row.program.duration}</span>
            <span className="pgx-card__go">View details <ArrowRight /></span>
          </span>
        </span>
      </CatalogueCardLink>
    </li>
  )
}

function PublishedCourseCard({ course, confirmed, openDetails }: { course: CatalogCourseSummary; confirmed: boolean; openDetails: OpenDetails }) {
  const modules = `${course.moduleCount} ${course.moduleCount === 1 ? "module" : "modules"}`
  const lessons = `${course.lessonCount} ${course.lessonCount === 1 ? "lesson" : "lessons"}`
  return (
    <li className="pgx-card">
      <CatalogueCardLink selection={{ kind: "course", slug: course.slug }} openDetails={openDetails}>
        <span className="pgx-card__body">
          <span className="pgx-card__kicker">Skill course · {course.category} · {course.level}</span>
          <span>{publicCatalogueStatus(publicCatalogueState(confirmed, course.enrollable === true))}</span>
          <strong className="pgx-card__title">{course.title}</strong>
          {(course.outcome || course.description) && <span className="pgx-card__line">{course.outcome || course.description}</span>}
          <span className="pgx-card__footer">
            <span>{modules} · {lessons}</span>
            <span className="pgx-card__go">View course <ArrowRight /></span>
          </span>
        </span>
      </CatalogueCardLink>
    </li>
  )
}

const previousPreviewKey = "skylent:last-catalogue-preview"
const comparisonSeenKey = "skylent:comparison-seen"

function readVisitValue(key: string) {
  try { return sessionStorage.getItem(key) } catch { return null }
}

function saveVisitValue(key: string, value: string) {
  try { sessionStorage.setItem(key, value) } catch { /* Keep state within this catalogue page. */ }
}

export default function ProgramsPage() {
  const catalog = useCatalogPrograms()
  const courses = useCatalogCourses()
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const preview = readCatalogueSelection(params.get("preview"))
  const [previousPreview, setPreviousPreview] = useState<string | null>(() => readVisitValue(previousPreviewKey))
  const [comparisonSeen, setComparisonSeen] = useState(() => readVisitValue(comparisonSeenKey) === "1")
  const [comparison, setComparison] = useState<readonly [CatalogueSelection, CatalogueSelection] | null>(null)


  function openDetails(selection: CatalogueSelection) {
    const current = `${selection.kind}/${selection.slug}`
    const previous = readCatalogueSelection(previousPreview)
    const showComparison = previous && previousPreview !== current && !comparisonSeen
    setComparison(showComparison ? [previous, selection] : null)
    if (showComparison) {
      setComparisonSeen(true)
      saveVisitValue(comparisonSeenKey, "1")
    }
    setPreviousPreview(current)
    saveVisitValue(previousPreviewKey, current)

    const next = new URLSearchParams(params)
    next.set("preview", `${selection.kind}/${selection.slug}`)
    navigate({ search: `?${next}`, hash: location.hash }, { state: { fromCatalogue: true } })
  }

  function closeDetails() {
    if (location.state?.fromCatalogue) {
      navigate(-1)
      return
    }
    const next = new URLSearchParams(params)
    next.delete("preview")
    navigate({ search: next.size ? `?${next}` : "", hash: location.hash }, { replace: true })
  }

  const urlQuery = params.get("q") ?? ""
  const query = urlQuery
  const urlKind = params.get("type")
  const kind = urlKind === "certification" || urlKind === "professional" ? urlKind : "all"

  function setKindFilter(nextKind: Kind | "all") {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (nextKind === "all") next.delete("type")
      else next.set("type", nextKind)
      return next
    }, { replace: true })
  }
  const category = params.get("subject") || "All"

  function setFilter(name: string, value: string) {
    setParams(current => {
      const next = new URLSearchParams(current)
      if (value) next.set(name, value)
      else next.delete(name)
      return next
    }, { replace: true })
  }

  useEffect(() => {
    if (catalog.loading) return
    const hash = window.location.hash.replace("#", "")
    if (!hash) return
    const el = document.getElementById(hash)
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [catalog.loading])

  const rows = useMemo(() => (catalog.data ?? []).map(programme => toRow(programme, courses.data ?? [])).filter((row): row is Row => row !== null), [catalog.data, courses.data])
  const publishedCourses = standalonePublishedCourses(rows.map(row => row.program), courses.data ?? [])
  const categories = ["All", ...new Set([...rows.map(row => row.category), ...publishedCourses.map(course => course.category)])]
  const catalogueKnown = !catalog.offline && !catalog.loading
  const needle = query.trim().toLowerCase()
  const terms = needle.split(/\s+/).filter(Boolean)
  const shown = rows
    .filter((row) => {
      if (kind !== "all" && row.kind !== kind) return false
      if (category !== "All" && row.category !== category) return false
      return terms.every(term => row.search.includes(term))
    })
    .sort((a, b) => {
      if (catalogueKnown && presentedOpen(a) !== presentedOpen(b)) return presentedOpen(a) ? -1 : 1
      const rank = (slug: string) => {
        const index = PROGRAMME_ORDER.indexOf(slug as (typeof PROGRAMME_ORDER)[number])
        return index === -1 ? PROGRAMME_ORDER.length : index
      }
      return rank(a.program.slug) - rank(b.program.slug)
    })

  const shownCourses = publishedCourses.filter(course => kind !== "professional"
    && (category === "All" || course.category === category)
    && terms.every(term => `${course.title} ${course.category} ${course.level} ${course.description ?? ""} ${course.outcome ?? ""}`.toLowerCase().includes(term)))
  const shownCount = shown.length + shownCourses.length

  const confirmed = !catalog.offline
  const openTitles = catalogueKnown
    ? rows.filter((row) => presentedOpen(row)).map((row) => row.title)
    : []
  const intro = catalog.loading ? "Checking which programmes are open." : programmesIndexIntro(catalogueKnown, openTitles)
  const filtersActive = Boolean(needle) || kind !== "all" || category !== "All"

  function clearFilters() {
    const next = new URLSearchParams(params)
    next.delete("q")
    next.delete("type")
    next.delete("subject")
    setParams(next, { replace: true })
  }

  return (
    <PageShell aurora={false}>
      <div className="site-light pgx">
        <section className="pgx-intro" aria-labelledby="pgx-title">
          <div className="sky-container pgx-intro__split">
            <div className="pgx-intro__inner">
              <h1 id="pgx-title">Find your next course.</h1>
              <p className="pgx-lede">Browse Skill Courses and Pro Programme outlines. Open a course to see its lessons and availability.</p>
              <p className="pgx-sr">{intro}</p>
            </div>
            <label className="pgx-search">
              <span className="pgx-sr">Search programmes</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <line x1="20" y1="20" x2="16.5" y2="16.5" />
              </svg>
              <input id="programme-search" type="search" value={query} onChange={(event) => setFilter("q", event.target.value)} placeholder="Search courses" />
            </label>
          </div>
        </section>
        <section className="pgx-tools" aria-label="Catalogue filters">
          <div className="sky-container">
            <div className="pgx-filters">
              <div className="pgx-filter">
                <span className="pgx-filter__label">Type</span>
                <div className="pgx-chips" role="group" aria-label="Programme type">
                  {(["all", "professional", "certification"] as const).map((item) => (
                    <button key={item} type="button" aria-pressed={kind === item} className={kind === item ? "is-on" : undefined} onClick={() => setKindFilter(item)}>
                      {item === "all" ? "All" : KIND_COPY[item].label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="pgx-filter">
                <span className="pgx-filter__label">Subject</span>
                <div className="pgx-chips" role="group" aria-label="Subject">
                  {categories.map((item) => (
                    <button key={item} type="button" aria-pressed={category === item} className={category === item ? "is-on" : undefined} onClick={() => setFilter("subject", item === "All" ? "" : item)}>
                      {item}
                    </button>
                  ))}
                </div>
              </div>
              {filtersActive ? (
                <button type="button" className="pgx-clear" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : null}
            </div>
          </div>
        </section>

        {catalog.loading ? (
          <div className="sky-container pgx-loading" aria-busy="true" aria-label="Loading programmes">
            {[0, 1, 2].map((i) => (
              <div key={i} className="pgx-skel" aria-hidden="true">
                <span className="sky-skeleton" style={{ width: "100%", height: 140 }} />
                <span className="sky-skeleton" style={{ width: "40%" }} />
                <span className="sky-skeleton" style={{ width: "70%", height: 22 }} />
              </div>
            ))}
          </div>
        ) : rows.length === 0 && publishedCourses.length === 0 ? (
          <div className="sky-container pgx-empty">
            <p className="pgx-empty__title">No programmes are published yet.</p>
            <p>New programmes appear here as soon as they are added to the catalogue.</p>
          </div>
        ) : (
          <div id="catalogue">
            {catalog.offline ? (
              <div className="sky-container">
                <p className="pgx-offline" role="status">
                  <strong>{STATUS_NOT_CONFIRMED}.</strong> This list could not be checked with the Skylent catalogue just now, so availability is not confirmed. You can browse programmes;{" "}
                  <button type="button" onClick={() => void catalog.reload()}>try again</button> before enrolling.
                </p>
              </div>
            ) : null}
            {shownCount === 0 ? (
              <div className="sky-container pgx-empty">
                <p className="pgx-empty__title">No programme matches that search.</p>
                <button type="button" className="sk-btn sk-btn-secondary" onClick={clearFilters}>
                  Clear filters
                </button>
              </div>
            ) : (
              <section id="live-courses" className="pgx-section" aria-labelledby="pgx-professional">
                <div className="sky-container">
                  <header className="pgx-section__head">
                    <div>
                      <h2 id="pgx-professional">
                        {confirmed ? "Courses" : "Availability could not be confirmed"}
                      </h2>
                    </div>
                    <p>
                      {confirmed
                        ? `${shownCount} ${shownCount === 1 ? "course" : "courses"}`
                        : AVAILABILITY_UNKNOWN}
                    </p>
                  </header>
                  <ul className="pgx-grid">
                    {shown.map((row) => (
                      <ProgrammeCard key={`programme:${row.program.slug}`} row={row} confirmed={!catalog.offline} openDetails={openDetails} />
                    ))}
                    {shownCourses.map(course => <PublishedCourseCard key={`course:${course.slug}`} course={course} confirmed={!courses.offline && !courses.loading} openDetails={openDetails} />)}
                  </ul>
                </div>
              </section>
            )}
          </div>
        )}

      </div>
      {preview && <CatalogueDetailPanel key={params.get("preview")} selection={preview} comparison={comparison?.[1].kind === preview.kind && comparison[1].slug === preview.slug ? comparison : null} onClose={closeDetails} />}
    </PageShell>
  )
}
