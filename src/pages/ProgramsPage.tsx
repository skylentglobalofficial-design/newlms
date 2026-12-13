import { useEffect, useMemo, useState } from "react"
import { useSearchParams, useLocation, useNavigate } from "react-router-dom"
import { PageShell } from "../components/shared"
import { useCatalogCourses, useCatalogPrograms } from "../hooks/useCatalog"
import { useSiteContent } from "../hooks/useSiteContent"
import { useCatalogueOffers } from "../hooks/usePublicOffer"
import CatalogueDetailPanel from "../components/programme/CatalogueDetailPanel"
import CatalogueCourseCard from "../components/programme/CatalogueCourseCard"
import { catalogueCardRows, catalogueMatchesSubject, catalogueSubjectKey, catalogueSubjects, orderCatalogueRows, catalogueType, catalogueMatchesType, CATALOGUE_TYPES, catalogueFacetValues } from "../components/programme/catalogue-presentation"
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
  const offers=useCatalogueOffers(rows,confirmed)
  const [filtersExpanded, setFiltersExpanded] = useState(false)
  const query = params.get("q") ?? ""
  const type = catalogueType(params.get("type"))
  const level = params.get("level") ?? ""
  const format = params.get("format") ?? ""
  const duration = params.get("duration") ?? ""
  const availability = params.get("availability") ?? ""
  const sort = params.get("sort") ?? ""
  const typeRows = rows.filter(row => catalogueMatchesType(row, type))
  const subject = params.get("subject") ?? ""
  const subjects = catalogueSubjects(typeRows)
  const subjectKey = catalogueSubjectKey(subject)
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const filtered = typeRows.filter(row => catalogueMatchesSubject(row, subject)
    && (!level || row.level.trim() === level)
    && (!format || row.format.trim() === format)
    && (!duration || row.duration.trim() === duration)
    && (availability !== "open" || offers.get(row).status==="open")
    && (availability !== "not-open" || offers.get(row).status==="closed")
    && terms.every(term => `${row.title} ${row.line} ${row.subject} ${row.level} ${row.format}`.toLowerCase().includes(term)))
  const matchingAvailabilityRows=typeRows.filter(row=>catalogueMatchesSubject(row,subject)&&(!level||row.level.trim()===level)&&(!format||row.format.trim()===format)&&(!duration||row.duration.trim()===duration)&&terms.every(term=>`${row.title} ${row.line} ${row.subject} ${row.level} ${row.format}`.toLowerCase().includes(term)))
  const checking=matchingAvailabilityRows.some(row=>offers.get(row).status==="loading")
  const uncertain=matchingAvailabilityRows.some(row=>offers.get(row).status==="unavailable")
  if (sort === "az" || sort === "za") filtered.sort((a,b) => (sort === "az" ? 1 : -1) * a.title.localeCompare(b.title))
  const filtersActive = Boolean(query || subject || type !== "all" || level || format || duration || availability || sort)

  useEffect(() => { if (!embedded) document.title = "Courses · Skylent" }, [embedded])
  function updateParams(change: (current: URLSearchParams) => URLSearchParams) {
    if (embedded) { const next = change(params); navigate({ search: next.toString(), hash: location.hash }, { replace: true }); return }
    setParams(change, { replace: true })
  }
  function setFilter(name: string, value: string) {
    updateParams(current => { const next = new URLSearchParams(current); if (value) next.set(name, value); else next.delete(name); return next })
  }
  function clearFilters() {
    updateParams(current => { const next = new URLSearchParams(current); ["q", "type", "subject", "level", "format", "duration", "availability", "sort"].forEach(key => next.delete(key)); return next })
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
      <section className="course-catalogue__hero" aria-label={embedded ? "Search published courses" : undefined} aria-labelledby={embedded ? undefined : "course-catalogue-title"}>
        <div className="course-catalogue__container">
          {!embedded && <>
            <span className="course-catalogue__eyebrow">{copy.eyebrow || "Courses & programmes"}</span>
            <h1 id="course-catalogue-title">{copy.title}</h1>
            {copy.description && <p>{copy.description}</p>}
          </>}
          <label className="course-catalogue__search"><span className="course-catalogue__sr">Search courses</span><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input type="search" value={query} onChange={event => setFilter("q", event.target.value)} placeholder="Search by course or subject" /></label></div></section>
      <div className="course-catalogue__container course-catalogue__body" id="catalogue">
        <div className="course-catalogue__filters" aria-label="Catalogue filters">
          <div className="course-catalogue__types" role="group" aria-label="Course type">{CATALOGUE_TYPES.filter(option => option.value === "all" || option.value === type || rows.some(row => catalogueMatchesType(row, option.value))).map(option => <button key={option.value} type="button" aria-pressed={type === option.value} onClick={() => {
            updateParams(current => { const next = new URLSearchParams(current); ["subject","level","format","duration"].forEach(key => next.delete(key)); if (option.value === "all") next.delete("type"); else next.set("type",option.value); return next })
          }} data-clear-launcher>{option.label}</button>)}</div>
          <a className="course-catalogue__career-link" href="/career-os">Career support <span aria-hidden="true">↗</span></a>
        </div>
        <div className="course-catalogue__discovery">
        <button type="button" className="course-catalogue__filter-toggle" aria-expanded={filtersExpanded} aria-controls="catalogue-refinements" onClick={() => setFiltersExpanded(value => !value)}>
          {filtersExpanded ? "Hide filters" : "Show filters"}
        </button>
        <aside id="catalogue-refinements" data-expanded={filtersExpanded} className="course-catalogue__sidebar" aria-label="Refine courses">
          <div className="course-catalogue__sidebar-head"><strong>Filters</strong>{filtersActive && <button className="course-catalogue__clear" type="button" onClick={clearFilters}>Clear all</button>}</div>
          <div className="course-catalogue__subject-list" role="group" aria-label="Subject"><span>Subject</span>
            <button type="button" aria-pressed={!subjectKey} onClick={() => setFilter("subject","")}>All subjects <small>{typeRows.length}</small></button>
            {subjects.map(option => <button key={option.value} type="button" aria-pressed={subjectKey === option.value} onClick={() => setFilter("subject",option.value)}>{option.label}<small>{option.count}</small></button>)}
            {subjectKey && !subjects.some(option => option.value === subjectKey) && <button type="button" aria-pressed="true" onClick={() => setFilter("subject","")}>{subject} ×</button>}
          </div>
          {([["level","Level",level],["format","Delivery format",format],["duration","Duration",duration]] as const).map(([key,label,value]) => <label key={key} className="course-catalogue__facet"><span>{label}</span><select value={value} onChange={event => setFilter(key,event.target.value)}><option value="">Any {label.toLowerCase()}</option>{value && !catalogueFacetValues(typeRows,key).includes(value) && <option value={value}>{value}</option>}{catalogueFacetValues(typeRows,key).map(option => <option key={option}>{option}</option>)}</select></label>)}
          <label className="course-catalogue__facet"><span>Enrolment</span><select value={availability} onChange={event => setFilter("availability",event.target.value)}><option value="">All availability</option><option value="open">Open for enrolment</option><option value="not-open">Not open yet</option></select></label>
          <p className="course-catalogue__filter-note">Career assistance includes only programmes with career support explicitly enabled by the administrator. Enrolment does not guarantee employment.</p>
        </aside>
        <div className="course-catalogue__results-pane">
          <label className="course-catalogue__sort"><span>Sort by</span><select value={sort} onChange={event => setFilter("sort",event.target.value)}><option value="">Featured first</option><option value="az">Name A–Z</option><option value="za">Name Z–A</option></select></label>
        {!loading && !confirmed ? <p className="course-catalogue__notice" role="status">The latest availability could not be confirmed. <button type="button" onClick={() => { void catalog.reload(); void courses.reload() }}>Try again</button> before enrolling.</p> : null}
        {loading ? <div className="course-catalogue__loading" role="status"><p>Loading courses…</p><div aria-hidden="true">{[0, 1, 2].map(item => <span key={item} />)}</div></div> : <><div className="course-catalogue__results" role="status"><span>{!confirmed && !rows.length ? "Courses unavailable" : `${filtered.length} ${filtered.length === 1 ? "course" : "courses"}`}</span>{confirmed ? <span>{checking?"Checking enrolment":`${filtered.filter(row=>offers.get(row).status==="open").length} open for enrolment`}{uncertain&&!checking?<> · some fees unavailable <button className="course-catalogue__clear" type="button" onClick={offers.retry}>Retry fees</button></>:null}</span> : null}</div>{filtered.length ? <ul className="course-catalogue__grid" id="live-courses">{filtered.map(row => <li key={row.key}><CatalogueCourseCard row={row} confirmed={confirmed} checkedOffer={offers.get(row)} onRetry={offers.retry} onOpen={openDetails} /></li>)}</ul> : <div className="course-catalogue__empty"><h2>{availability&&checking?"Checking current availability…":availability&&uncertain?"Current availability could not be confirmed.":rows.length ? "No courses match these filters." : confirmed ? "No courses are published yet." : "The catalogue is temporarily unavailable."}</h2><p>{availability&&checking?"Checking prices before showing matching offerings.":availability&&uncertain?"Retry fees or select All availability to browse.":rows.length ? "Try a different subject or search term." : confirmed ? "Published courses will appear here." : "Use Try again above to load the latest published courses."}</p>{filtersActive ? <button type="button" onClick={clearFilters}>Clear filters</button> : null}</div>}</>}
        </div>
        </div>
      </div>
    </div>
    {preview.selection ? <CatalogueDetailPanel key={`${preview.selection.kind}/${preview.selection.slug}`} selection={preview.selection} comparison={comparison?.[1].kind === preview.selection.kind && comparison[1].slug === preview.selection.slug ? comparison : null} onClose={preview.close} /> : null}
  </>
}
