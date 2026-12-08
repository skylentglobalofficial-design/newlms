import { Link } from "react-router-dom"
import { useState, type ReactNode } from "react"
import { isPlainCatalogueClick } from "./CatalogueDetailPanel"
import CourseArrow from "./CourseArrow"
import { catalogueCoverKind, type CatalogueCardRow, type CatalogueCoverKind } from "./catalogue-presentation"
import type { CatalogueSelection } from "../../lib/learner-discovery"
import "./CatalogueCourseCard.css"

/** Decorative, original subject illustrations. These are not screenshots or learner results. */
function SubjectCover({ kind }: { kind: CatalogueCoverKind }) {
  return <svg viewBox="0 0 360 136" fill="none" aria-hidden="true" focusable="false">
    <circle cx="295" cy="64" r="78" fill="currentColor" opacity=".06" />
    <circle cx="90" cy="132" r="66" fill="currentColor" opacity=".04" />
    {kind === "analytics" ? <>
      <rect x="114" y="26" width="218" height="94" rx="11" fill="white" fillOpacity=".88" stroke="currentColor" strokeOpacity=".22" />
      <path d="M132 46h58M132 53h32M132 101h181M132 82h181M132 64h181" stroke="currentColor" strokeOpacity=".12" strokeLinecap="round" />
      <rect x="143" y="81" width="24" height="20" rx="3" fill="currentColor" opacity=".3" />
      <rect x="182" y="65" width="24" height="36" rx="3" fill="currentColor" opacity=".5" />
      <rect x="221" y="54" width="24" height="47" rx="3" fill="currentColor" opacity=".75" />
      <rect x="260" y="39" width="24" height="62" rx="3" fill="currentColor" />
      <path d="m143 72 48-22 44 5 52-28" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="287" cy="27" r="5" fill="white" stroke="currentColor" strokeWidth="2" />
    </> : kind === "software" ? <>
      <rect x="108" y="24" width="225" height="98" rx="11" fill="white" fillOpacity=".9" stroke="currentColor" strokeOpacity=".25" />
      <path d="M108 45h225" stroke="currentColor" strokeOpacity=".18" />
      {[122, 132, 142].map(x => <circle key={x} cx={x} cy="35" r="2.5" fill="currentColor" opacity=".45" />)}
      <rect x="121" y="58" width="93" height="50" rx="6" fill="currentColor" opacity=".08" />
      <path d="m143 73-10 10 10 10m49-20 10 10-10 10m-20-24-9 29" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="227" y="58" width="92" height="18" rx="4" fill="currentColor" opacity=".25" />
      <rect x="227" y="84" width="42" height="24" rx="4" fill="currentColor" opacity=".12" />
      <rect x="277" y="84" width="42" height="24" rx="4" fill="currentColor" opacity=".45" />
    </> : kind === "ai" ? <>
      <path d="M130 60h25l19 23m-44 22h25l19-22m25 0h30" stroke="currentColor" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
      <rect x="105" y="49" width="37" height="24" rx="7" fill="white" stroke="currentColor" strokeOpacity=".25" />
      <rect x="105" y="94" width="37" height="24" rx="7" fill="white" stroke="currentColor" strokeOpacity=".25" />
      <path d="M116 58h15m-15 6h9m-9 38h15m-15 6h9" stroke="currentColor" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
      <circle cx="188" cy="83" r="29" fill="currentColor" opacity=".13" />
      <circle cx="188" cy="83" r="21" fill="white" stroke="currentColor" strokeOpacity=".45" />
      <path d="m188 69 4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10Z" fill="currentColor" />
      <rect x="236" y="38" width="94" height="79" rx="10" fill="white" fillOpacity=".9" stroke="currentColor" strokeOpacity=".25" />
      <rect x="248" y="51" width="24" height="7" rx="3.5" fill="currentColor" opacity=".5" />
      <path d="M248 72h68m-68 10h55m-55 10h61m-61 10h35" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" strokeLinecap="round" />
      <path d="m216 26 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z" fill="currentColor" opacity=".65" />
    </> : kind === "business" ? <>
      <rect x="113" y="27" width="219" height="94" rx="11" fill="white" fillOpacity=".9" stroke="currentColor" strokeOpacity=".22" />
      {[128, 195, 262].map((x, index) => <g key={x}>
        <rect x={x} y="41" width="53" height="6" rx="3" fill="currentColor" opacity={.25 + index * .2} />
        <rect x={x} y="55" width="53" height={index === 1 ? 32 : 22} rx="5" fill="currentColor" opacity=".1" />
        <path d={`M${x + 8} 64h29M${x + 8} 70h19`} stroke="currentColor" strokeOpacity=".4" strokeWidth="2" strokeLinecap="round" />
        <rect x={x} y={index === 1 ? 94 : 85} width="53" height={index === 1 ? 12 : 22} rx="5" fill="currentColor" opacity={index === 2 ? .3 : .08} />
      </g>)}
      <circle cx="305" cy="30" r="12" fill="currentColor" />
      <path d="m299 30 4 4 8-8" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </> : kind === "marketing" ? <>
      <path d="m132 70 57-26v60l-57-20V70Z" fill="white" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M132 70h-13v14h13m11 6 5 24h15l-8-20m43-36 12-7m-12 23h17m-17 17 12 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m148 63 29-13v47l-29-10V63Z" fill="currentColor" opacity=".16" />
      <rect x="235" y="30" width="96" height="86" rx="10" fill="white" fillOpacity=".9" stroke="currentColor" strokeOpacity=".22" />
      <rect x="247" y="43" width="72" height="25" rx="5" fill="currentColor" opacity=".2" />
      <path d="M247 79h57m-57 9h38" stroke="currentColor" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" />
      {[253, 268, 283].map(x => <circle key={x} cx={x} cy="102" r="5" fill="currentColor" opacity=".3" />)}
    </> : kind === "finance" ? <>
      <rect x="115" y="27" width="116" height="94" rx="10" fill="white" fillOpacity=".9" stroke="currentColor" strokeOpacity=".24" />
      <path d="M130 44h35m-35 18h29m-29 14h29m-29 14h29m28-28h28m-28 14h28m-28 14h28M130 106h85" stroke="currentColor" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" />
      <path d="M245 106h84m-74-12V78m28 16V62m28 32V42" stroke="currentColor" strokeOpacity=".22" strokeWidth="13" strokeLinecap="round" />
      <path d="m246 70 27-20 17 6 32-29m-13 0h13v13" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </> : kind === "design" ? <>
      <rect x="116" y="29" width="142" height="89" rx="10" fill="white" fillOpacity=".9" stroke="currentColor" strokeOpacity=".23" />
      <circle cx="160" cy="70" r="26" fill="currentColor" opacity=".22" />
      <path d="m175 93 29-51 30 51h-59Z" fill="currentColor" opacity=".6" />
      <rect x="247" y="51" width="79" height="61" rx="9" fill="white" stroke="currentColor" strokeOpacity=".25" />
      {[261, 283, 305].map((x, index) => <rect key={x} x={x} y="65" width="12" height="32" rx="6" fill="currentColor" opacity={.2 + index * .3} />)}
      <path d="M267 30h35m-18-17v35" stroke="currentColor" strokeWidth="2" strokeOpacity=".55" strokeLinecap="round" />
    </> : <>
      <path d="M132 39c25-8 47-5 68 7 21-12 43-15 68-7v74c-25-8-47-5-68 7-21-12-43-15-68-7V39Z" fill="white" fillOpacity=".9" stroke="currentColor" strokeOpacity=".35" strokeWidth="2" strokeLinejoin="round" />
      <path d="M200 46v74m-52-65 35 6m-35 9 35 6m-35 9 35 6m34-30 35-6m-35 21 35-6m-35 21 35-6" stroke="currentColor" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
      <circle cx="291" cy="49" r="20" fill="currentColor" opacity=".15" />
      <path d="m291 36 4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9Z" fill="currentColor" />
    </>}
  </svg>
}

export function CatalogueCover({ row, className = "", children }: { row: Pick<CatalogueCardRow,"title"|"subject"|"coverUrl">; className?: string; children?: ReactNode }) {
  const [failedUrl, setFailedUrl] = useState<string | undefined>()
  return <div className={"sk-course-cover " + className} data-cover={catalogueCoverKind(row)}>
    {row.coverUrl && failedUrl !== row.coverUrl ? <img src={row.coverUrl} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailedUrl(row.coverUrl)} /> : <SubjectCover kind={catalogueCoverKind(row)} />}
    {children}
  </div>
}

export default function CatalogueCourseCard({ row, confirmed, onOpen }: { row: CatalogueCardRow; confirmed: boolean; onOpen: (selection: CatalogueSelection) => void }) {
  return <article className="sk-course-card">
    <Link to={row.href} className="sk-course-card__link" aria-haspopup="dialog" data-clear-launcher onClick={event => { if (!isPlainCatalogueClick(event)) return; event.preventDefault(); onOpen(row.selection) }}>
      <CatalogueCover row={row} className="sk-course-card__visual">
        <span className="sk-course-card__type">{row.certificateProgramme ? "Certificate programme" : row.type}</span>
      </CatalogueCover>
      <div className="sk-course-card__body">
        <div className="sk-course-card__eyebrow">{[row.subject, row.level].filter(Boolean).join(" · ") || "Learning programme"}</div>
        <h3>{row.title}</h3>
        {row.line ? <p className="sk-course-card__description">{row.line}</p> : null}
        {[row.duration, row.format].some(Boolean) ? <ul className="sk-course-card__facts" aria-label="Course facts">{[row.duration, row.format].filter(Boolean).map((fact, index) => <li key={`${index}-${fact}`}>{fact}</li>)}</ul> : null}
        <div className="sk-course-card__footer"><span className={confirmed && row.open ? "sk-course-card__status is-open" : "sk-course-card__status"}>{!confirmed ? "Availability unconfirmed" : row.open ? "Open for enrolment" : "View availability"}</span><span className="sk-course-card__action">{row.selection.kind === "program" ? "View programme" : "View course"}<CourseArrow /></span></div>
      </div>
    </Link>
  </article>
}
