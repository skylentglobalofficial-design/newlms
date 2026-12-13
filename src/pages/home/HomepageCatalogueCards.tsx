/** Homepage catalogue review: original decorative artwork and distinct academic cards.
 * Titles, availability, descriptions, facts and destinations come from published records.
 * Project examples are linked to the repository's authored course/project catalogue. */
import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { catalogueCoverKind, type CatalogueCardRow } from "@/components/programme/catalogue-presentation"
import type { CatalogCourseSummary, CatalogProgramSummary } from "@/lib/catalog-api"
import { degreeLevelName, degreeListingPath, degreePath, deliveryModeLabel, type Degree } from "@/lib/degrees"

type Artwork = "data" | "product" | "python" | "science" | "ai" | "web" | "finance" | "marketing" | "design" | "learning"

const examples: Readonly<Record<string, { kind: Artwork; project: string }>> = {
  "data-analytics": { kind: "data", project: "Retail Sales Review" },
  "product-management": { kind: "product", project: "Operations Inbox product case" },
  "python-programming": { kind: "python", project: "Python Transaction Pipeline & Anomaly Audit" },
  "data-science-ai": { kind: "science", project: "Customer Churn Cohort & Out-of-Time Validation Case" },
  "generative-ai": { kind: "ai", project: "Enterprise Policy RAG Grounding & Citation Audit" },
  "full-stack-web": { kind: "web", project: "Full-Stack Idempotent Wallet & Webhook Spec" },
}

const subjectArtwork: Record<ReturnType<typeof catalogueCoverKind>, Artwork> = {
  analytics: "data", business: "product", software: "web", ai: "ai",
  finance: "finance", marketing: "marketing", design: "design", learning: "learning",
}

/** Decorative only: diagrams communicate a subject, never a runtime or real learner result. */
function SubjectArtwork({ kind }: { kind: Artwork }) {
  const illustrations: Record<Artwork, ReactNode> = {
    data: <><rect x="21" y="12" width="146" height="72" rx="6" fill="#fff" stroke="#b4d0c9"/><path d="M34 28h38M34 34h23" stroke="#91b4ad" strokeWidth="3" strokeLinecap="round"/><path d="M36 70h116" stroke="#d7e7e3"/><rect x="42" y="51" width="17" height="19" rx="2" fill="#96c7b9"/><rect x="70" y="41" width="17" height="29" rx="2" fill="#61a798"/><rect x="98" y="31" width="17" height="39" rx="2" fill="#007b78"/><rect x="126" y="44" width="17" height="26" rx="2" fill="#b3d6ce"/></>,
    product: <><rect x="30" y="10" width="130" height="77" rx="6" fill="#fff" stroke="#bfd1c2"/><rect x="42" y="22" width="60" height="5" rx="2" fill="#0c7267"/><path d="M43 36h99M43 42h84" stroke="#d2e0d3" strokeWidth="3"/><rect x="42" y="51" width="30" height="23" rx="3" fill="#e1eee4"/><rect x="79" y="51" width="30" height="23" rx="3" fill="#c9dfd3"/><rect x="116" y="51" width="30" height="23" rx="3" fill="#8cb7a8"/></>,
    python: <><rect x="22" y="13" width="150" height="72" rx="6" fill="#fff" stroke="#b7d3d6"/><path d="M33 25h17" stroke="#8cb5b6" strokeWidth="3" strokeLinecap="round"/><path d="M43 40h38m-38 10h61m-48 10h41m-41 10h57" stroke="#458e88" strokeWidth="4" strokeLinecap="round"/><path d="m35 38-5 4 5 4m-5 8 5 4-5 4" stroke="#006e68" fill="none" strokeWidth="1.8"/><circle cx="149" cy="65" r="12" fill="#d9eee7"/><path d="m144 65 4 4 7-8" fill="none" stroke="#007b78" strokeWidth="2" strokeLinecap="round"/></>,
    science: <><rect x="22" y="12" width="150" height="73" rx="6" fill="#fff" stroke="#c7d8c5"/><path d="M39 27v43h116" fill="none" stroke="#b9cebf"/><path d="M42 63 65 51 88 54 111 35 135 39 153 23" fill="none" stroke="#007b78" strokeWidth="2.5" strokeLinecap="round"/><path d="M42 70 65 62 88 64 111 52 135 55 153 44" fill="none" stroke="#a0b9a7" strokeWidth="2" strokeDasharray="4 4"/><circle cx="111" cy="35" r="4" fill="#007b78"/></>,
    ai: <><rect x="22" y="13" width="150" height="72" rx="6" fill="#fff" stroke="#b4d0c9"/><rect x="34" y="26" width="43" height="43" rx="4" fill="#edf6f4" stroke="#c2d9d4"/><path d="M42 36h26m-26 8h21m-21 8h24" stroke="#83b1a8" strokeWidth="3" strokeLinecap="round"/><path d="M82 47h20m-5-5 5 5-5 5" fill="none" stroke="#007b78" strokeWidth="2"/><rect x="108" y="25" width="48" height="44" rx="4" fill="#d8ede7"/><path d="M116 36h32m-32 8h27m-27 8h17" stroke="#007b78" strokeWidth="3" strokeLinecap="round"/><path d="m139 59 4 4 7-8" fill="none" stroke="#007b78" strokeWidth="2"/></>,
    web: <><rect x="20" y="13" width="155" height="72" rx="6" fill="#fff" stroke="#bfd3cc"/><path d="M20 26h155" stroke="#d6e5e0"/><circle cx="29" cy="20" r="2" fill="#7ea99e"/><circle cx="36" cy="20" r="2" fill="#abc8bf"/><circle cx="43" cy="20" r="2" fill="#c0d5ce"/><rect x="31" y="36" width="35" height="37" rx="3" fill="#dceee8"/><rect x="74" y="36" width="88" height="14" rx="3" fill="#007b78"/><rect x="74" y="56" width="42" height="17" rx="3" fill="#c2e1d7"/><rect x="122" y="56" width="40" height="17" rx="3" fill="#e9f4ef"/></>,
    finance: <><rect x="30" y="11" width="134" height="75" rx="6" fill="#fff" stroke="#b4d0c9"/><path d="M43 27h64M43 41h107M43 53h107M43 65h107M108 35v39" stroke="#c2d9d4" strokeWidth="2"/><path d="M119 42h22m-22 12h17m-17 12h24" stroke="#007b78" strokeWidth="3" strokeLinecap="round"/></>,
    marketing: <><rect x="27" y="14" width="140" height="69" rx="6" fill="#fff" stroke="#c2d9d4"/><path d="M44 28h106l-18 17H62z" fill="#c6e3d9"/><path d="M62 47h70l-16 14H78z" fill="#77b3a2"/><path d="M78 63h38l-19 14z" fill="#007b78"/></>,
    design: <><rect x="30" y="12" width="134" height="74" rx="6" fill="#fff" stroke="#bfd3cc"/><rect x="43" y="23" width="45" height="49" rx="3" fill="#e1eee9"/><circle cx="65" cy="47" r="13" fill="#94c2b5"/><rect x="100" y="23" width="50" height="18" rx="3" fill="#007b78"/><rect x="100" y="48" width="23" height="24" rx="3" fill="#c2e1d7"/><rect x="128" y="48" width="22" height="24" rx="3" fill="#edf6f4"/></>,
    learning: <><path d="M29 18h48q15 0 20 10 5-10 20-10h48v58h-48q-15 0-20 8-5-8-20-8H29z" fill="#fff" stroke="#b4d0c9"/><path d="M97 28v55M42 34h35M42 44h35M42 54h28M117 34h35M117 44h35M117 54h28" fill="none" stroke="#76aa9e" strokeWidth="3" strokeLinecap="round"/></>,
  }
  return <div className={"slh-catalogue-art slh-art-"+kind} data-artwork={kind} aria-hidden="true"><svg viewBox="0 0 194 96" focusable="false">{illustrations[kind]}</svg></div>
}

export function ProgrammeCard({row,courses,programmes}:{row:CatalogueCardRow;courses:readonly CatalogCourseSummary[];programmes:readonly CatalogProgramSummary[]}) {
  const programme = row.selection.kind === "program" ? programmes.find(item=>item.slug===row.slug) : undefined
  const courseSlug = row.selection.kind === "course" ? row.slug : programme?.linkedCourseSlugs.length===1 ? programme.linkedCourseSlugs[0] : undefined
  const course = courses.find(item=>item.slug===courseSlug)
  const example = courseSlug ? examples[courseSlug] : undefined
  // Do not attach an authored example to a draft, unknown, or multi-course programme.
  const project = example && course?.authoredInApp===true && course.projectCount>0 && (!programme || programme.projectCount>0) ? example.project : undefined
  const kind = example?.kind ?? subjectArtwork[catalogueCoverKind(row)]
  const facts = [row.duration,row.format,row.level].filter(value=>value?.trim())
  return <article className="slh-offer slh-compact-card slh-programme-card">
    <SubjectArtwork kind={kind}/>
    <div className="slh-compact-content">
      <span className="slh-compact-type">{[row.subject,row.type].filter(Boolean).join(" · ")}</span>
      <h3>{row.title}</h3>
      {row.line&&<p className="slh-compact-desc">{row.line}</p>}
      {facts.length>0&&<p className="slh-compact-facts">{facts.join(" · ")}</p>}
      {project ? <div className="slh-compact-project"><span>Example project</span><div className="slh-project-name">{project}</div></div> :
        <div className="slh-compact-project"><span>Programme information</span>{row.moduleCount>0?row.moduleCount+" "+(row.moduleCount===1?"module":"modules"):"See the published programme details"}</div>}
      {row.open&&<p className="slh-compact-status">Open for enrolment</p>}
    </div>
    <Link className="slh-compact-action" to={row.href}>{row.selection.kind==="course"?"View course":"View programme"} <span aria-hidden="true">→</span></Link>
  </article>
}

export function AcademicCard({degree}:{degree:Degree}) {
  const institution = degree.institution?.verified ? degree.institution : undefined
  const facts = [degree.duration,deliveryModeLabel(degree.deliveryMode)].filter(Boolean)
  return <article className="slh-offer slh-compact-card slh-academic-card">
    <div className="slh-academic-identity">
      <span className="slh-degree-mark" aria-hidden="true">{degree.level==="UNDERGRADUATE"?"UG":"PG"}</span>
      <div><span className="slh-academic-label">{institution?.awardingBody?"Awarding institution":institution?"Institution":"Degree pathway"}</span><strong>{institution?.awardingBody||institution?.name||"Institution details unconfirmed"}</strong></div>
    </div>
    <div className="slh-compact-content">
      <span className="slh-compact-type">{degreeLevelName(degree.level)} · {degree.discipline}</span>
      <h3>{degree.title}</h3>
      {degree.description&&<p className="slh-compact-desc">{degree.description}</p>}
      {facts.length>0&&<p className="slh-compact-facts">{facts.join(" · ")}</p>}
      <div className="slh-compact-project"><span>Listing information</span>{degree.intake|| (degree.status==="waitlist"?"Waitlist":degree.status==="coming_soon"?"Coming soon":"Published listing · see admissions details")}</div>
    </div>
    <Link className="slh-compact-action" to={degreePath(degree)}>Degree details <span aria-hidden="true">→</span></Link>
  </article>
}

export function AcademicPathway({level}:{level:Degree["level"]}) {
  const undergraduate=level==="UNDERGRADUATE"
  return <article className="slh-offer slh-academic-pathway">
    <div><span className="slh-compact-type">{undergraduate?"Undergraduate":"Postgraduate"} · <span>In development</span></span>
      <h3>{undergraduate?"Undergraduate pathways":"Postgraduate pathways"}</h3>
      <p>{undergraduate?"Explore study options after school as confirmed listings become available.":"Explore further study after graduation as confirmed listings become available."}</p>
      <Link className="slh-pathway-link" to={degreeListingPath(null,level)}>Explore {undergraduate?"UG":"PG"} pathways <span aria-hidden="true">→</span></Link>
    </div><span className="slh-degree-mark" aria-hidden="true">{undergraduate?"UG":"PG"}</span>
  </article>
}
