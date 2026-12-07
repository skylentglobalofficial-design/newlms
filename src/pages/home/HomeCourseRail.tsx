import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useSiteContent } from "../../hooks/useSiteContent"
import CatalogueCourseCard from "../../components/programme/CatalogueCourseCard"
import CatalogueDetailPanel from "../../components/programme/CatalogueDetailPanel"
import CourseArrow from "../../components/programme/CourseArrow"
import type { CatalogueCardRow } from "../../components/programme/catalogue-presentation"
import { useCataloguePreview } from "../../components/programme/useCataloguePreview"
import "./HomeCourseRail.css"

export default function HomeCourseRail({ rows, loading, confirmed, onRetry }: { rows: CatalogueCardRow[]; loading: boolean; confirmed: boolean; onRetry: () => void }) {
  const { content } = useSiteContent()
  const copy = content.sections.courses
  const preview = useCataloguePreview()
  const rail = useRef<HTMLUListElement>(null)
  const [position, setPosition] = useState({ first: 1, last: 1, start: true, end: true })
  useEffect(() => {
    const element = rail.current
    if (!element) return
    let frame = 0
    function update() {
      if (!element) return
      const bounds = element.getBoundingClientRect()
      const visible = [...element.children].map((item, index) => ({ index, bounds: item.getBoundingClientRect() }))
        .filter(item => item.bounds.right > bounds.left + 12 && item.bounds.left < bounds.right - 12)
      setPosition({ first: (visible[0]?.index ?? 0) + 1, last: (visible[visible.length - 1]?.index ?? 0) + 1, start: element.scrollLeft <= 2, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 2 })
    }
    function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(update) }
    update()
    element.addEventListener("scroll", schedule, { passive: true })
    const observer = new ResizeObserver(schedule)
    observer.observe(element)
    return () => { cancelAnimationFrame(frame); element.removeEventListener("scroll", schedule); observer.disconnect() }
  }, [rows, loading])

  function move(direction: -1 | 1) {
    const element = rail.current
    if (!element) return
    const card = element.firstElementChild as HTMLElement | null
    const step = card ? card.getBoundingClientRect().width + 20 : element.clientWidth
    const cards = Math.max(1, Math.floor((element.clientWidth + 20) / step))
    element.scrollBy({ left: direction * cards * step, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  }

  if (!copy.visible) return null
  return <section className="home-course-rail" id="programmes" aria-labelledby="home-course-heading">
    <div className="home-course-rail__container">
      <div className="home-course-rail__heading"><div>{copy.eyebrow ? <span className="home-course-rail__eyebrow">{copy.eyebrow}</span> : null}<h2 id="home-course-heading">{copy.title}</h2>{copy.description ? <p>{copy.description}</p> : null}</div><Link to="/courses" className="home-course-rail__all" data-clear-launcher>Explore all courses <CourseArrow direction="up-right" /></Link></div>
      {loading ? <div className="home-course-rail__loading" role="status"><span>Loading courses…</span><div aria-hidden="true">{[0, 1, 2].map(item => <div key={item} />)}</div></div> : <>
        {!confirmed ? <div className="home-course-rail__notice" role="status">The latest availability could not be confirmed. <button type="button" onClick={onRetry}>Try again</button></div> : null}
        {rows.length ? <>
          <ul ref={rail} className="home-course-rail__track" aria-label="Courses" tabIndex={0} onKeyDown={event => { if (event.target !== event.currentTarget) return; if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); move(event.key === "ArrowRight" ? 1 : -1) } }}>
            {rows.map(row => <li key={row.key}><CatalogueCourseCard row={row} confirmed={confirmed} onOpen={preview.open} /></li>)}
          </ul>
          <div className="home-course-rail__controls"><p aria-live="polite" aria-atomic="true">{position.first}–{position.last} <span>of {rows.length}</span></p><div><button type="button" aria-label="Previous courses" disabled={position.start} onClick={() => move(-1)} data-clear-launcher><CourseArrow direction="left" /></button><button type="button" aria-label="Next courses" disabled={position.end} onClick={() => move(1)} data-clear-launcher><CourseArrow /></button></div></div>
        </> : confirmed ? <p className="home-course-rail__empty">No courses are published yet. Please check back soon.</p> : null}
      </>}
    </div>
    {preview.selection ? <CatalogueDetailPanel key={`${preview.selection.kind}/${preview.selection.slug}`} selection={preview.selection} comparison={null} onClose={preview.close} /> : null}
  </section>
}
