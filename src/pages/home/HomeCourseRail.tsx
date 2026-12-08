import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useSiteContent } from "../../hooks/useSiteContent"
import CatalogueCourseCard from "../../components/programme/CatalogueCourseCard"
import CatalogueDetailPanel from "../../components/programme/CatalogueDetailPanel"
import CourseArrow from "../../components/programme/CourseArrow"
import { catalogueMatchesSubject, catalogueSubjects, orderCatalogueRows, catalogueMatchesType, CATALOGUE_TYPES, type CatalogueType, type CatalogueCardRow } from "../../components/programme/catalogue-presentation"
import { useCataloguePreview } from "../../components/programme/useCataloguePreview"
import "./HomeCourseRail.css"
import "./HomeCourseDiscovery.css"

export default function HomeCourseRail({ rows, loading, confirmed, onRetry }: { rows: CatalogueCardRow[]; loading: boolean; confirmed: boolean; onRetry: () => void }) {
  const { content } = useSiteContent()
  const copy = content.sections.courses
  const preview = useCataloguePreview()
  const rail = useRef<HTMLUListElement>(null)
  const orderedRows = useMemo(() => orderCatalogueRows(rows, content.cataloguePresentation.featuredKeys), [rows, content.cataloguePresentation.featuredKeys])
  const [type, setType] = useState<CatalogueType>("all")
  const typedRows = useMemo(() => orderedRows.filter(row => catalogueMatchesType(row,type)), [orderedRows,type])
  const subjects = useMemo(() => catalogueSubjects(typedRows), [typedRows])
  const [selectedSubject, setSelectedSubject] = useState("")
  // A category disappears with its last published record, including while this page is open.
  const activeSubject = subjects.find(subject => subject.value === selectedSubject)
  const subjectKey = activeSubject?.value ?? ""
  const matchingRows = useMemo(() => typedRows.filter(row => catalogueMatchesSubject(row, subjectKey)), [typedRows, subjectKey])
  const visibleRows = useMemo(() => matchingRows.slice(0,6), [matchingRows])
  const browseParams = new URLSearchParams()
  if (type !== "all") browseParams.set("type",type)
  if (subjectKey) browseParams.set("subject",subjectKey)
  const browseHref = "/courses" + (browseParams.size ? "?" + browseParams.toString() : "")
  const [position, setPosition] = useState({ first: 1, last: 1, start: true, end: true, overflow: false })

  useEffect(() => {
    if (!loading && confirmed && selectedSubject && !subjectKey) setSelectedSubject("")
  }, [subjectKey, selectedSubject, loading, confirmed])

  useEffect(() => { rail.current?.scrollTo({ left: 0, behavior: "auto" }) }, [subjectKey,type])

  useEffect(() => {
    const element = rail.current
    if (!element) return
    let frame = 0
    function update() {
      if (!element) return
      const bounds = element.getBoundingClientRect()
      const visible = [...element.children].map((item, index) => ({ index, bounds: item.getBoundingClientRect() }))
        .filter(item => item.bounds.right > bounds.left + 12 && item.bounds.left < bounds.right - 12)
      setPosition({ first: (visible[0]?.index ?? 0) + 1, last: (visible[visible.length - 1]?.index ?? 0) + 1, start: element.scrollLeft <= 2, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 2, overflow: element.scrollWidth > element.clientWidth + 2 })
    }
    function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(update) }
    update()
    element.addEventListener("scroll", schedule, { passive: true })
    const observer = new ResizeObserver(schedule)
    observer.observe(element)
    return () => { cancelAnimationFrame(frame); element.removeEventListener("scroll", schedule); observer.disconnect() }
  }, [visibleRows, loading, copy.visible])

  function move(direction: -1 | 1) {
    const element = rail.current
    if (!element) return
    const card = element.firstElementChild as HTMLElement | null
    const gap = Number.parseFloat(getComputedStyle(element).columnGap) || 20
    const step = card ? card.getBoundingClientRect().width + gap : element.clientWidth
    const cards = Math.max(1, Math.floor((element.clientWidth + gap) / step))
    element.scrollBy({ left: direction * cards * step, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  }

  if (!copy.visible) return null
  return <section className="home-course-rail" id="programmes" aria-labelledby="home-course-heading">
    <div className="home-course-rail__container">
      <div className="home-course-rail__heading"><div>{copy.eyebrow ? <span className="home-course-rail__eyebrow">{copy.eyebrow}</span> : null}<h2 id="home-course-heading">{copy.title}</h2>{copy.description ? <p>{copy.description}</p> : null}</div><Link to={browseHref} className="home-course-rail__all" data-clear-launcher>{activeSubject ? `Explore ${activeSubject.label}` : "Explore all courses"} <CourseArrow direction="up-right" /></Link></div>
      {loading ? <div className="home-course-rail__loading" role="status"><span>Loading courses…</span><div aria-hidden="true">{[0, 1, 2].map(item => <div key={item} />)}</div></div> : <>
        {!confirmed ? <div className="home-course-rail__notice" role="status">The latest availability could not be confirmed. <button type="button" onClick={onRetry}>Try again</button></div> : null}
        {rows.length ? <>
          <div className="home-discovery-types" role="group" aria-label="Course type">{CATALOGUE_TYPES.filter(option => option.value === "all" || option.value === type || orderedRows.some(row => catalogueMatchesType(row,option.value))).map(option => <button type="button" key={option.value} aria-pressed={type === option.value} onClick={() => { setType(option.value); setSelectedSubject("") }}>{option.label}</button>)}<Link to="/career-os">Career services ↗</Link></div>
          {subjects.length ? <div className="home-course-rail__discovery"><span id="home-course-subject-label">Explore by subject</span><div className="home-course-rail__subjects" role="group" aria-labelledby="home-course-subject-label"><button type="button" aria-pressed={!subjectKey} onClick={() => setSelectedSubject("")} data-clear-launcher>All subjects</button>{subjects.map(subject => <button type="button" key={subject.value} aria-pressed={subjectKey === subject.value} onClick={() => setSelectedSubject(subject.value)} data-clear-launcher>{subject.label}</button>)}</div></div> : null}
          <p className="home-course-rail__meaning" id="home-course-format-note"><span><strong>Skill courses</strong> focus on a topic.</span><span><strong>Pro programmes</strong> connect skills in a learning path.</span></p>
          <div className="home-discovery-layout"><nav className="home-discovery-names" aria-label="Featured course names">{visibleRows.map(row => <button type="button" key={row.key} onClick={() => preview.open(row.selection)}>{row.title}<span aria-hidden="true">›</span></button>)}{matchingRows.length > visibleRows.length && <Link to={browseHref}>See all {matchingRows.length} courses →</Link>}</nav><div className="home-discovery-cards">
          <ul ref={rail} className="home-course-rail__track" aria-label={activeSubject ? `${activeSubject.label} courses and programmes` : "Courses and programmes"} aria-describedby="home-course-format-note" tabIndex={0} onKeyDown={event => { if (event.target !== event.currentTarget) return; if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); move(event.key === "ArrowRight" ? 1 : -1) } }}>
            {visibleRows.map(row => <li key={row.key}><CatalogueCourseCard row={row} confirmed={confirmed} onOpen={preview.open} /></li>)}
          </ul>
          {!visibleRows.length && <p className="home-course-rail__empty">No published courses in this category yet.</p>}
          <div className="home-course-rail__controls"><p aria-live="polite" aria-atomic="true">{position.overflow ? <>{Math.min(position.first, visibleRows.length)}–{Math.min(position.last, visibleRows.length)} <span>of {visibleRows.length}</span></> : <>{visibleRows.length} <span>{visibleRows.length === 1 ? "learning option" : "learning options"}</span></>}</p>{position.overflow ? <div><button type="button" aria-label="Previous courses" disabled={position.start} onClick={() => move(-1)} data-clear-launcher><CourseArrow direction="left" /></button><button type="button" aria-label="Next courses" disabled={position.end} onClick={() => move(1)} data-clear-launcher><CourseArrow /></button></div> : null}</div>
          </div></div>
        </> : confirmed ? <p className="home-course-rail__empty">No courses are published yet. Please check back soon.</p> : null}
      </>}
    </div>
    {preview.selection ? <CatalogueDetailPanel key={`${preview.selection.kind}/${preview.selection.slug}`} selection={preview.selection} comparison={null} onClose={preview.close} /> : null}
  </section>
}
