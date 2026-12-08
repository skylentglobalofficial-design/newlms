import { useEffect, useMemo, useState } from "react"
import { useSearchParams, useLocation, useNavigate } from "react-router-dom"
import { PageShell } from "../components/shared"
import { useCatalogCourses, useCatalogPrograms } from "../hooks/useCatalog"
import { useSiteContent } from "../hooks/useSiteContent"
import CatalogueDetailPanel from "../components/programme/CatalogueDetailPanel"
import CatalogueCourseCard from "../components/programme/CatalogueCourseCard"
import { catalogueCardRows, catalogueMatchesSubject, catalogueSubjectKey, catalogueSubjects, orderCatalogueRows } from "../components/programme/catalogue-presentation"
import { useCataloguePreview } from "../components/programme/useCataloguePreview"
import { readCatalogueSelection, type CatalogueSelection } from "../lib/learner-discovery"
import "./ProgramsIndex.css"

const previousPreviewKey = "skylent:last-catalogue-preview"
const comparisonSeenKey = "skylent:comparison-seen"
function readVisitValue(key: string) { try { return sessionStorage.getItem(key) } catch { return null } }
function saveVisitValue(key: string, value: string) { try { sessionStorage.setItem(key, value) } catch { /* Browsing still works without storage. */ } }

export default function ProgramsPage() {
  return <PageShell aurora={false}><CatalogueContent /></PageShell>
}

export function CatalogueContent({ embedded = false }: { embedded?: boolean }) {
  const catalog = useCatalogPrograms()
  const courses = useCatalogCourses()
  const { content } = useSiteContent()
  const copy = content.sections.courses
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const preview = useCataloguePreview()
  const [comparison, setComparison] = useState<readonly [CatalogueSelection, CatalogueSelection] | null>(null)
  const rows = useMemo(() => orderCatalogueRows(catalogueCardRows(catalog.data ?? [], courses.data ?? []), content.cataloguePresentation.featuredKeys), [catalog.data, courses.data, content.cataloguePresentation.featuredKeys])
  const loading = catalog.loading || courses.loading
  const confirmed = !loading && !catalog.offline && !courses.offline
  const query = params.get("q") ?? ""
  const selectedType = params.get("type")
  const type = selectedType === "professional" || selectedType === "certification" ? selectedType : "all"
  const subject = params.get("subject") ?? ""
  const subjects = useMemo(() => catalogueSubjects(rows), [rows])
  const subjectKey = catalogueSubjectKey(subject)
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const filtered = rows.filter(row => (type === "all" || (type === "professional" ? row.type === "Pro Programme" : row.type === "Skill Course"))
    && catalogueMatchesSubject(row, subject)
    && terms.every(term => `${row.title} ${row.line} ${row.subject} ${row.level} ${row.format}`.toLowerCase().includes(term)))
  const filtersActive = Boolean(query || subject || type !== "all")

  useEffect(() => { if (!embedded) document.title = "Courses · Skylent" }, [embedded])
  function updateParams(change: (current: URLSearchParams) => URLSearchParams) {
    if (embedded) { const next = change(params); navigate({ search: next.toString(), hash: location.hash }, { replace: true }); return }
    setParams(change, { replace: true })
  }
  function setFilter(name: string, value: string) {
    updateParams(current => { const next = new URLSearchParams(current); if (value) next.set(name, value); else next.delete(name); return next })
  }
  function clearFilters() {
    updateParams(current => { const next = new URLSearchParams(current); ["q", "type", "subject"].forEach(key => next.delete(key)); return next })
  }
  function openDetails(selection: CatalogueSelection) {
    const current = `${selection.kind}/${selection.slug}`
    const previousValue = readVisitValue(previousPreviewKey)
    const previous = readCatalogueSelection(previousValue)
    const showComparison = previous && previousValue !== current && readVisitValue(comparisonSeenKey) !== "1"
    setComparison(showComparison ? [previous, selection] : null)
    if (showComparison) saveVisitValue(comparisonSeenKey, "1")
    saveVisitValue(previousPreviewKey, current)
    preview.open(selection)
  }

  return <>
    <div className={"course-catalogue" + (embedded ? " course-catalogue--embedded" : "")}>
      <section className="course-catalogue__hero" aria-labelledby="course-catalogue-title"><div className="course-catalogue__container"><span className="course-catalogue__eyebrow">{copy.eyebrow || "Courses & programmes"}</span>{embedded ? <h2 id="course-catalogue-title">{copy.title}</h2> : <h1 id="course-catalogue-title">{copy.title}</h1>}{copy.description ? <p>{copy.description}</p> : null}<label className="course-catalogue__search"><span className="course-catalogue__sr">Search courses</span><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input type="search" value={query} onChange={event => setFilter("q", event.target.value)} placeholder="Search by course or subject" /></label></div></section>
      <div className="course-catalogue__container course-catalogue__body" id="catalogue">
        <div className="course-catalogue__filters" aria-label="Catalogue filters"><div className="course-catalogue__types" role="group" aria-label="Course type">{(["all", "certification", "professional"] as const).map(value => <button key={value} type="button" aria-pressed={type === value} onClick={() => setFilter("type", value === "all" ? "" : value)} data-clear-launcher>{value === "all" ? "All courses" : value === "certification" ? "Skill Courses" : "Pro Programmes"}</button>)}</div><label className="course-catalogue__subject"><span>Subject</span><select value={subjectKey} onChange={event => setFilter("subject", event.target.value)}><option value="">All subjects</option>{subjectKey && !subjects.some(option => option.value === subjectKey) ? <option value={subjectKey}>{subject}</option> : null}{subjects.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>{filtersActive ? <button className="course-catalogue__clear" type="button" onClick={clearFilters}>Clear filters</button> : null}</div>
        {!loading && !confirmed ? <p className="course-catalogue__notice" role="status">The latest availability could not be confirmed. <button type="button" onClick={() => { void catalog.reload(); void courses.reload() }}>Try again</button> before enrolling.</p> : null}
        {loading ? <div className="course-catalogue__loading" role="status"><p>Loading courses…</p><div aria-hidden="true">{[0, 1, 2].map(item => <span key={item} />)}</div></div> : <><div className="course-catalogue__results" role="status"><span>{!confirmed && !rows.length ? "Courses unavailable" : `${filtered.length} ${filtered.length === 1 ? "course" : "courses"}`}</span>{confirmed ? <span>{filtered.filter(row => row.open).length} open for enrolment</span> : null}</div>{filtered.length ? <ul className="course-catalogue__grid" id="live-courses">{filtered.map(row => <li key={row.key}><CatalogueCourseCard row={row} confirmed={confirmed} onOpen={openDetails} /></li>)}</ul> : <div className="course-catalogue__empty"><h2>{rows.length ? "No courses match these filters." : confirmed ? "No courses are published yet." : "The catalogue is temporarily unavailable."}</h2><p>{rows.length ? "Try a different subject or search term." : confirmed ? "Published courses will appear here." : "Use Try again above to load the latest published courses."}</p>{filtersActive ? <button type="button" onClick={clearFilters}>Clear filters</button> : null}</div>}</>}
      </div>
    </div>
    {preview.selection ? <CatalogueDetailPanel key={`${preview.selection.kind}/${preview.selection.slug}`} selection={preview.selection} comparison={comparison?.[1].kind === preview.selection.kind && comparison[1].slug === preview.selection.slug ? comparison : null} onClose={preview.close} /> : null}
  </>
}
