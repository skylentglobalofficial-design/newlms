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

/** Original editorial vignettes. Stylised subject imagery, not screenshots or real results. */
function SubjectArtwork({ kind, programme }: { kind: Artwork; programme: boolean }) {
  const ink = "#43365e", accent = "#7358a6", mist = "#ded3ed", paper = "#fcfaff"
  const illustrations: Record<Artwork, ReactNode> = {
    data: <>
      <path d="M29 84 142 17 288 58 175 109Z" fill="#ded3ed" opacity=".65"/>
      <g transform="translate(73 9)"><rect x="4" y="5" width="174" height="83" rx="8" fill="#ac9ac8"/><rect width="174" height="83" rx="8" fill={paper} stroke="#ac9ac8"/><rect width="174" height="17" rx="7" fill={ink}/><path d="M11 8h29" stroke="#c9bbdf" strokeWidth="3" strokeLinecap="round"/><path d="M19 29v42h136M19 43h136M19 57h136" fill="none" stroke="#ede6f6"/>{[21,35,28,49,40,58].map((h,i)=><rect key={i} x={26+i*20} y={71-h*.72} width="12" height={h*.72} rx="2" fill={i===5?accent:i%2? "#ac9ac8":mist}/>)}</g>
      <g transform="translate(28 49)"><rect x="3" y="4" width="71" height="46" rx="6" fill="#c9bbdf"/><rect width="71" height="46" rx="6" fill={paper} stroke="#c9bbdf"/><rect x="9" y="8" width="53" height="7" rx="2" fill={accent}/><path d="M9 22h53M9 30h53M9 38h53M26 21v18M44 21v18" stroke="#ded3ed"/></g>
      <circle cx="264" cy="28" r="16" fill={ink}/><path d="M255 28l6 6 11-13" stroke="white" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    </>,
    product: <>
      <path d="M34 83 155 16 283 61 169 111Z" fill="#ded3ed"/>
      <g transform="translate(71 11) rotate(-6 79 42)"><rect x="4" y="5" width="158" height="84" rx="7" fill="#c9bbdf"/><rect width="158" height="84" rx="7" fill={paper} stroke="#c9bbdf"/><rect x="10" y="10" width="76" height="7" rx="3" fill={ink}/><path d="M10 24h138" stroke="#ded3ed"/>{[0,1,2].map(i=><g key={i} transform={"translate("+(10+i*47)+" 33)"}><rect width="41" height="39" rx="4" fill={i===1?"#ede6f6":"#ede6f6"}/><rect x="5" y="5" width="31" height="5" rx="2" fill={i===1?accent:"#ac9ac8"}/><rect x="5" y="16" width="31" height="6" rx="2" fill="white"/><rect x="5" y="26" width="31" height="6" rx="2" fill="white"/></g>)}</g>
      <g transform="translate(230 37) rotate(8 27 30)"><rect x="3" y="3" width="53" height="57" rx="6" fill="#c9bbdf"/><rect width="53" height="57" rx="6" fill="#ede6f6" stroke="#ac9ac8"/><path d="M9 12h35M9 20h25" stroke={ink} strokeWidth="3" strokeLinecap="round"/><path d="m10 36 5 5 8-10m4 5h15" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round"/></g>
      <path d="M39 36c-10 0-16 7-16 15s7 15 16 15h10l8 7v-8c8-2 12-7 12-14 0-8-6-15-16-15Z" fill={ink}/><path d="M34 47h24m-24 7h17" stroke="#ede6f6" strokeWidth="2" strokeLinecap="round"/>
    </>,
    python: <>
      <path d="M35 83 156 18 286 65 174 110Z" fill="#ded3ed"/>
      <g transform="translate(24 30)"><rect width="61" height="54" rx="7" fill={paper} stroke="#ac9ac8"/><path d="M12 14h37M12 22h29M12 30h37M12 38h22" stroke="#ac9ac8" strokeWidth="3" strokeLinecap="round"/><path d="M62 27h30m-7-6 7 6-7 6" fill="none" stroke={ink} strokeWidth="2"/></g>
      <g transform="translate(116 14)"><rect x="4" y="5" width="121" height="83" rx="8" fill="#ac9ac8"/><rect width="121" height="83" rx="8" fill="#43365e"/><rect x="9" y="9" width="103" height="11" rx="3" fill="#665286"/><circle cx="16" cy="14" r="2" fill="#c9bbdf"/><circle cx="23" cy="14" r="2" fill="#ac9ac8"/><path d="M14 31h16m5 0h37M23 43h31m6 0h35M23 55h43M23 67h24m8 0h41" stroke="#ded3ed" strokeWidth="3" strokeLinecap="round"/><path d="M14 31h16M23 55h25" stroke="#c9bbdf" strokeWidth="3" strokeLinecap="round"/></g>
      <path d="M238 56h26m-6-6 6 6-6 6" stroke={ink} strokeWidth="2" fill="none"/><rect x="266" y="39" width="32" height="35" rx="7" fill="#fcfaff" stroke="#ac9ac8"/><path d="m273 56 6 6 11-13" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round"/>
    </>,
    science: <>
      <path d="M32 86 148 16 292 60 174 110Z" fill="#ded3ed"/>
      <g transform="translate(64 10)"><rect x="4" y="5" width="183" height="86" rx="8" fill="#c9bbdf"/><rect width="183" height="86" rx="8" fill={paper} stroke="#ac9ac8"/><path d="M20 16v55h144M20 34h144M20 52h144" stroke="#ded3ed" fill="none"/><path d="M21 60c27-8 39-21 62-20s38-17 77-22" fill="none" stroke={accent} strokeWidth="2.8"/><path d="M21 66c27-3 43-10 65-11s36-10 74-18" stroke="#ac9ac8" fill="none" strokeWidth="1.8" strokeDasharray="4 4"/>{[[33,58],[49,50],[62,52],[83,40],[98,35],[118,36],[140,24],[160,18]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3" fill={i%2?ink:accent}/>)}</g>
      <g transform="translate(22 41)"><rect width="54" height="51" rx="6" fill={ink}/>{[0,1,2,3,4,5,6,7,8].map(i=><rect key={i} x={8+i%3*13} y={7+Math.floor(i/3)*13} width="10" height="10" rx="1.5" fill={["#ded3ed","#ac9ac8","#ede6f6"][i%3]}/>)}</g>
      <circle cx="264" cy="58" r="23" fill="#ede6f6" stroke="#8975ac"/><path d="M264 58v-16a16 16 0 1 1-15 23Z" fill={accent}/><circle cx="264" cy="58" r="10" fill="#ede6f6"/>
    </>,
    ai: <>
      <path d="M34 87 155 14 284 64 174 110Z" fill="#ded3ed"/>
      <g transform="translate(23 22)"><rect x="6" y="6" width="65" height="68" rx="6" fill="#ac9ac8"/><rect x="3" y="3" width="65" height="68" rx="6" fill="#ede6f6" stroke="#ac9ac8"/><rect width="65" height="68" rx="6" fill={paper} stroke="#ac9ac8"/><path d="M10 13h44M10 24h33M10 35h44M10 46h26M10 57h40" stroke="#ac9ac8" strokeWidth="3" strokeLinecap="round"/></g>
      <path d="M95 56h40m-8-7 8 7-8 7M180 56h30m-8-7 8 7-8 7" stroke={ink} strokeWidth="2.3" fill="none" strokeLinecap="round"/>
      <g transform="translate(139 34)"><rect width="37" height="44" rx="8" fill={ink}/><circle cx="10" cy="12" r="3" fill="#ded3ed"/><circle cx="27" cy="12" r="3" fill="#ded3ed"/><circle cx="18" cy="31" r="4" fill="#ded3ed"/><path d="M10 12h17L18 31Z" stroke="#c9bbdf" fill="none"/></g>
      <g transform="translate(216 14)"><rect x="4" y="5" width="80" height="82" rx="7" fill="#ac9ac8"/><rect width="80" height="82" rx="7" fill={paper} stroke="#ac9ac8"/><rect x="9" y="11" width="62" height="25" rx="4" fill="#ede6f6"/><path d="M16 20h46M16 27h31" stroke={accent} strokeWidth="2.6" strokeLinecap="round"/><path d="M11 47h48M11 56h55" stroke="#ac9ac8" strokeWidth="3" strokeLinecap="round"/><rect x="10" y="64" width="38" height="10" rx="3" fill={ink}/><path d="m57 68 4 4 8-10" stroke={accent} fill="none" strokeWidth="2.2"/></g>
    </>,
    web: <>
      <path d="M26 86 145 14 291 62 174 111Z" fill="#ded3ed"/>
      <g transform="translate(42 11)"><rect x="4" y="5" width="172" height="85" rx="8" fill="#ac9ac8"/><rect width="172" height="85" rx="8" fill={paper} stroke="#ac9ac8"/><rect width="172" height="17" rx="7" fill={ink}/><circle cx="12" cy="9" r="2" fill="#ede6f6"/><circle cx="20" cy="9" r="2" fill="#c9bbdf"/><rect x="10" y="25" width="42" height="50" rx="4" fill="#ede6f6"/><path d="M17 35h27M17 45h20M17 55h27" stroke="#ac9ac8" strokeWidth="3" strokeLinecap="round"/><rect x="61" y="25" width="101" height="20" rx="4" fill={accent}/><rect x="61" y="52" width="47" height="23" rx="4" fill="#ded3ed"/><rect x="115" y="52" width="47" height="23" rx="4" fill="#ede6f6"/></g>
      <g transform="translate(221 30)"><rect x="4" y="5" width="61" height="61" rx="8" fill="#ac9ac8"/><rect width="61" height="61" rx="8" fill="#43365e"/><path d="m18 22-9 9 9 9m25-18 9 9-9 9m-7-25-11 32" stroke="#ded3ed" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/></g>
    </>,
    finance: <><path d="M35 88 155 16 285 66 172 111Z" fill="#ded3ed"/><g transform="translate(57 13)"><rect x="4" y="5" width="164" height="82" rx="7" fill="#ac9ac8"/><rect width="164" height="82" rx="7" fill={paper} stroke="#ac9ac8"/><rect x="10" y="10" width="144" height="14" rx="3" fill={ink}/><path d="M10 35h144M10 49h144M10 63h144M93 25v47M128 25v47" stroke="#ded3ed"/><path d="M19 35h47m-47 14h60m-60 14h43M100 35h20m-20 14h14m-14 14h23" stroke="#8975ac" strokeWidth="3" strokeLinecap="round"/></g><g transform="translate(238 48)"><ellipse cx="26" cy="28" rx="25" ry="18" fill="#ac9ac8"/><ellipse cx="26" cy="22" rx="25" ry="18" fill="#ded3ed" stroke="#8975ac"/><path d="M15 22h22M26 13v18" stroke={ink} strokeWidth="2" strokeLinecap="round"/></g></>,
    marketing: <><path d="M33 89 152 14 289 63 172 111Z" fill="#ede6f6"/><g transform="translate(75 10)"><rect x="4" y="5" width="170" height="85" rx="8" fill="#c9bbdf"/><rect width="170" height="85" rx="8" fill={paper} stroke="#c9bbdf"/><path d="M18 17h134l-24 18H42z" fill="#ded3ed"/><path d="M42 38h86l-17 16H59z" fill="#8975ac"/><path d="M59 57h52L85 78z" fill={ink}/><path d="M11 12h31m86 62h31" stroke="#ded3ed" strokeWidth="2"/></g><g transform="translate(25 50)"><rect width="58" height="42" rx="6" fill={ink}/><circle cx="15" cy="15" r="5" fill="#c9bbdf"/><circle cx="29" cy="15" r="5" fill="#ded3ed"/><circle cx="43" cy="15" r="5" fill="#c9bbdf"/><path d="M10 30h38" stroke="#ded3ed" strokeWidth="3" strokeLinecap="round"/></g><path d="M253 38h35m-10-9 10 9-10 9" stroke={accent} strokeWidth="3" fill="none" strokeLinecap="round"/></>,
    design: <><path d="M30 87 147 15 291 61 173 110Z" fill="#ded3ed"/><g transform="translate(72 10) rotate(-3 80 40)"><rect x="4" y="5" width="164" height="84" rx="7" fill="#ac9ac8"/><rect width="164" height="84" rx="7" fill={paper} stroke="#ac9ac8"/><rect x="10" y="11" width="54" height="61" rx="5" fill="#ede6f6"/><circle cx="37" cy="42" r="18" fill="#ac9ac8"/><path d="M37 24v36M19 42h36" stroke="#fcfaff"/><rect x="73" y="11" width="81" height="24" rx="4" fill={accent}/><rect x="73" y="43" width="38" height="29" rx="4" fill="#ded3ed"/><rect x="117" y="43" width="37" height="29" rx="4" fill="#ede6f6"/></g><g transform="translate(226 42) rotate(10 29 24)"><rect width="59" height="49" rx="5" fill={ink}/><circle cx="15" cy="14" r="7" fill="#c9bbdf"/><circle cx="42" cy="14" r="7" fill="#ded3ed"/><circle cx="15" cy="35" r="7" fill="#ede6f6"/><circle cx="42" cy="35" r="7" fill="#8975ac"/></g></>,
    learning: <><path d="M37 86 152 16 285 62 173 110Z" fill="#ded3ed"/><path d="M68 21h58q23 0 34 14 11-14 34-14h58v66h-58q-23 0-34 9-11-9-34-9H68Z" fill="#ac9ac8"/><path d="M62 14h60q24 0 38 15 14-15 38-15h60v66h-60q-24 0-38 11-14-11-38-11H62Z" fill={paper} stroke="#c9bbdf"/><path d="M160 29v61M77 32h57M77 43h57M77 54h42M184 32h58M184 43h58M184 54h42" stroke="#ac9ac8" strokeWidth="3" strokeLinecap="round"/><path d="M214 14v33l-11-8-11 8V14" fill={accent}/></>,
  }
  return <div className={"slh-catalogue-art slh-art-"+kind} data-artwork={kind} data-art-variant={programme?"pathway":"subject"} aria-hidden="true">
    <svg viewBox="0 0 320 112" focusable="false">
      {programme ? <>
        <g transform="translate(4 12) scale(.75)">{illustrations[kind]}</g>
        {/* A symbolic learning path, not an assertion of a particular number of modules. */}
        <g transform="translate(236 12)">
          <rect x="3" y="5" width="58" height="87" rx="9" fill="#c9bbdf"/>
          <rect width="58" height="87" rx="9" fill="#fcfaff" stroke="#ac9ac8"/>
          <path d="M15 20v47" stroke="#c9bbdf" strokeWidth="2"/>
          {[0,1,2].map(i=><g key={i} transform={"translate(15 "+(19+i*23)+")"}><circle r="5" fill={i===2?"#7358a6":"#ded3ed"} stroke="#8975ac"/><path d="M12-2h22M12 4h15" stroke={i===2?"#665286":"#ac9ac8"} strokeWidth="2.4" strokeLinecap="round"/></g>)}
        </g>
      </> : illustrations[kind]}
    </svg>
  </div>
}

export function ProgrammeCard({row,courses,programmes}:{row:CatalogueCardRow;courses:readonly CatalogCourseSummary[];programmes:readonly CatalogProgramSummary[]}) {
  const programme = row.selection.kind === "program" ? programmes.find(item=>item.slug===row.slug) : undefined
  const courseSlug = row.selection.kind === "course" ? row.slug : programme?.linkedCourseSlugs.length===1 ? programme.linkedCourseSlugs[0] : undefined
  const course = courses.find(item=>item.slug===courseSlug)
  const example = courseSlug ? examples[courseSlug] : undefined
  // Do not attach an authored example to a draft, unknown, or multi-course programme.
  const project = example && course?.authoredInApp===true && course.projectCount>0 && (!programme || programme.projectCount>0) ? example.project : undefined
  const kind = example?.kind ?? subjectArtwork[catalogueCoverKind(row)]
  const availability = row.open ? "Open for enrolment" : programme?.enrollmentStatus === "waitlist" ? "Admissions Open Soon" : programme?.enrollmentStatus === "coming_soon" ? "Coming soon" : undefined
  const isProgramme = row.selection.kind === "program"
  const moduleFact = isProgramme && project && row.moduleCount > 0 ? row.moduleCount + (row.moduleCount === 1 ? " module" : " modules") : ""
  const facts = [row.duration,row.format,row.level,moduleFact].filter(value=>value?.trim())
  return <article className="slh-offer slh-compact-card slh-programme-card" data-offering={isProgramme?"programme":"course"}>
    <SubjectArtwork kind={kind} programme={isProgramme}/>
    <div className="slh-compact-content">
      <div className="slh-card-kicker"><span className="slh-compact-type">{[row.subject,row.type].filter(Boolean).join(" · ")}</span>{availability&&<span className="slh-compact-status" data-open={row.open}>{availability}</span>}</div>
      <h3>{row.title}</h3>
      {row.line&&<p className="slh-compact-desc">{row.line}</p>}
      {facts.length>0&&<p className="slh-compact-facts">{facts.join(" · ")}</p>}
      {project ? <div className="slh-compact-project"><span>Example project</span><div className="slh-project-name">{project}</div></div> :
        <div className="slh-compact-project"><span>Programme information</span>{row.moduleCount>0?row.moduleCount+" "+(row.moduleCount===1?"module":"modules"):"See the published programme details"}</div>}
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
      <div><span className="slh-academic-label">{institution?.awardingBody?"Awarding institution":institution?"Institution":"Degree pathway"}</span><strong>{institution?.awardingBody||institution?.name||"Institution details unconfirmed"}</strong>{institution?.awardingBody&&institution.name!==institution.awardingBody&&<span className="slh-academic-partner">{institution.name}</span>}</div>
    </div>
    <div className="slh-compact-content">
      <span className="slh-compact-type">{degreeLevelName(degree.level)} · {degree.discipline}</span>
      <h3>{degree.title}</h3>
      {degree.description&&<p className="slh-compact-desc">{degree.description}</p>}
      {facts.length>0&&<p className="slh-compact-facts">{facts.join(" · ")}</p>}
      <div className="slh-compact-project slh-academic-facts">{degree.eligibility&&<div><span>Eligibility</span><p>{degree.eligibility}</p></div>}<div><span>{degree.intake?"Published intake":"Listing information"}</span><p>{degree.intake|| (degree.status==="waitlist"?"Admissions Open Soon":degree.status==="coming_soon"?"Coming soon":"Published listing · see admissions details")}</p></div></div>
    </div>
    <Link className="slh-compact-action" to={degreePath(degree)}>Degree details <span aria-hidden="true">→</span></Link>
  </article>
}

export function AcademicPathway({level}:{level:Degree["level"]}) {
  const undergraduate=level==="UNDERGRADUATE"
  return <article className="slh-offer slh-academic-pathway">
    <div className="slh-pathway-content"><div className="slh-pathway-kicker"><span className="slh-compact-type">Pathway discovery</span><span className="slh-pathway-state">In development</span></div>
      <h3>{undergraduate?"Undergraduate pathways":"Postgraduate pathways"}</h3>
      <p>{undergraduate?"Explore study options after school as confirmed listings become available.":"Explore further study after graduation as confirmed listings become available."}</p>
      <Link className="slh-pathway-link" to={degreeListingPath(null,level)}>Explore {undergraduate?"UG":"PG"} pathways <span aria-hidden="true">→</span></Link>
    </div><div className="slh-pathway-art" aria-hidden="true"><svg viewBox="0 0 120 110" focusable="false"><path d="M14 83 60 16 106 83 60 104Z" fill="#ded3ed"/><path d="M21 43 60 23 99 43 60 63Z" fill="#43365e"/><path d="M38 54v21q22 17 44 0V54L60 67Z" fill="#7358a6"/><path d="M96 45v28" fill="none" stroke="#43365e" strokeWidth="2"/><circle cx="96" cy="75" r="3" fill="#43365e"/><path d="M28 90h64" stroke="#ac9ac8" strokeWidth="2" strokeLinecap="round"/></svg><span>{undergraduate?"UG":"PG"}</span></div>
  </article>
}
