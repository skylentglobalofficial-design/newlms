import { Link } from "react-router-dom"
import { isPlainCatalogueClick } from "./CatalogueDetailPanel"
import CourseArrow from "./CourseArrow"
import type { CatalogueCardRow } from "./catalogue-presentation"
import type { CatalogueSelection } from "../../lib/learner-discovery"
import "./CatalogueCourseCard.css"

export default function CatalogueCourseCard({ row, confirmed, onOpen }: { row: CatalogueCardRow; confirmed: boolean; onOpen: (selection: CatalogueSelection) => void }) {
  return <article className="sk-course-card">
    <Link to={row.href} className="sk-course-card__link" aria-haspopup="dialog" data-clear-launcher onClick={event => { if (!isPlainCatalogueClick(event)) return; event.preventDefault(); onOpen(row.selection) }}>
      <div className="sk-course-card__visual">
        {row.coverUrl ? <img src={row.coverUrl} alt="" loading="lazy" decoding="async" draggable={false} /> : <svg viewBox="0 0 320 150" fill="none" aria-hidden="true"><rect x="71" y="25" width="178" height="107" rx="13" fill="white" fillOpacity=".8" stroke="currentColor" strokeOpacity=".25"/><rect x="86" y="40" width="47" height="57" rx="7" fill="currentColor" fillOpacity=".14"/><path d="M96 55h27M96 66h18M96 77h23M148 49h71M148 63h58M148 77h78M86 114h141" stroke="currentColor" strokeOpacity=".65" strokeWidth="4" strokeLinecap="round"/><circle cx="245" cy="31" r="20" fill="currentColor"/><path d="m236 31 6 6 12-13" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>}
        <span className="sk-course-card__type">{row.type}</span>
      </div>
      <div className="sk-course-card__body">
        <div className="sk-course-card__eyebrow">{[row.subject, row.level].filter(Boolean).join(" · ") || "Learning programme"}</div>
        <h3>{row.title}</h3>
        {row.line ? <p className="sk-course-card__description">{row.line}</p> : null}
        <ul className="sk-course-card__facts" aria-label="Course facts">{[row.duration, row.format].filter(Boolean).map((fact, index) => <li key={`${index}-${fact}`}>{fact}</li>)}</ul>
        <div className="sk-course-card__footer"><span className={confirmed && row.open ? "sk-course-card__status is-open" : "sk-course-card__status"}>{!confirmed ? "Availability unconfirmed" : row.open ? "Open for enrolment" : "View availability"}</span><span className="sk-course-card__arrow" aria-label="View details"><CourseArrow direction="up-right" /></span></div>
      </div>
    </Link>
  </article>
}
