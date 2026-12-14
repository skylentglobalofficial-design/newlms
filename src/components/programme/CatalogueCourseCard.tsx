import { Link } from "react-router-dom"
import { usePublicOffer, type OfferResult } from "../../hooks/usePublicOffer"
import CatalogueCover from "./CatalogueCover"
import { pathwayFor } from "./career-marketing"
import { isPlainCatalogueClick } from "./CatalogueDetailPanel"
import CourseArrow from "./CourseArrow"
import type { CatalogueCardRow } from "./catalogue-presentation"
import type { CatalogueSelection } from "../../lib/learner-discovery"
import "./CatalogueCourseCard.css"

export default function CatalogueCourseCard({ row, confirmed, onOpen, checkedOffer, onRetry }: { row: CatalogueCardRow; confirmed: boolean; onOpen: (selection: CatalogueSelection) => void;checkedOffer?:OfferResult;onRetry?:()=>void }) {
  const fallback=usePublicOffer(row.selection.kind,row.slug,!checkedOffer&&confirmed&&row.open)
  const offer=checkedOffer??fallback
  const editorial=!(import.meta.env.DEV&&(import.meta.env.VITE_SKYLENT_LEGACY_HOME_TEST==="1"||import.meta.env.VITE_SKYLENT_TEAL_HOME_TEST==="1"))
  const pathway=editorial?pathwayFor(row):undefined
  return <article className="sk-course-card">
    <Link to={row.href} className="sk-course-card__link" aria-haspopup="dialog" data-clear-launcher onClick={event => { if (!isPlainCatalogueClick(event)) return; event.preventDefault(); onOpen(row.selection) }}>
      <CatalogueCover row={row} className="sk-course-card__visual" editorialKind={pathway?.key==="analytics"?"analytics":pathway?.key==="genai"?"ai":pathway?.key==="web"?"software":pathway?.key==="product"?"business":undefined}>
        <span className="sk-course-card__type">{row.type}</span>
      </CatalogueCover>
      <div className="sk-course-card__body">
        <div className="sk-course-card__eyebrow">{[row.subject, row.level].filter(Boolean).join(" · ") || "Learning programme"}</div>
        <h3>{row.title}</h3>
        {pathway||row.line ? <p className="sk-course-card__description">{pathway?.description??row.line}</p> : null}
        {[row.duration, row.format].some(Boolean) ? <ul className="sk-course-card__facts" aria-label="Course facts">{[row.duration, row.format].filter(Boolean).map((fact, index) => <li key={`${index}-${fact}`}>{fact}</li>)}</ul> : null}
        {offer.status==="open"&&<p style={{fontWeight:700,color:"var(--sk-public-ink,#18181B)",fontSize:15}}>₹{offer.price.toLocaleString("en-IN")}</p>}
        <div className="sk-course-card__footer"><span className={confirmed && row.open && offer.status==="open" ? "sk-course-card__status is-open" : "sk-course-card__status"}>{!confirmed ? "Availability unconfirmed" : !row.open || offer.status==="closed" ? "Enrolment not open" : offer.status==="open" ? "Open for enrolment" : offer.status==="loading" ? "Checking fee" : "Fee unavailable"}</span><span className="sk-course-card__action">{row.selection.kind === "program" ? "View programme" : "View course"}<CourseArrow /></span></div>
      </div>
    </Link>
    {confirmed&&row.open&&offer.status==="unavailable"&&<button type="button" className="sk-btn sk-btn-secondary sk-course-card__notify" onClick={onRetry??fallback.retry}>Check fee again</button>}
    {confirmed&&(!row.open||offer.status==="closed")&&<Link className="sk-btn sk-btn-secondary sk-course-card__notify" to={"/contact?for=enrolment&programme="+encodeURIComponent(row.title)}>Notify me</Link>}
  </article>
}
