import { catalogueHref, interestFor, type Subject } from "./programme-discovery"
import { previewFor } from "./CoursePreview"
import { Syllabus } from "./PrintSheet"
import { CoursePhoto, Photo } from "./CourseMedia"
import { siteMedia } from "@/config/site-media"
import { useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import type { Programme } from "../../../server/src/lib/programme-schema"
import { batchDate, Loading, ProgrammeCard, programmeHref, type useProgrammes } from "./PublicCatalogue"
import { ProgrammeIcon } from "./ProgrammeIcon"
import { Tabs } from "./PortalPreviews"

type Catalogue = ReturnType<typeof useProgrammes>


function Outcomes({items}:{items:string[]}) {
  return <ul className="programme-outcomes">{items.map(text=><li key={text}>{text}</li>)}</ul>
}

function ProgrammeFeature({item}:{item:Programme}) {
  const workshop = item.tuition_slot==="workshop"
  const outcomes = workshop ? item.curriculum_modules.map(m=>m.deliverable) : item.key_outcomes
  return <div className="pathway-feature">
    <ProgrammeCard item={item}/>
    <div className="pathway-outcomes">
      <div className="programme-meta"><ProgrammeIcon name={item.slug}/>
        {workshop ? batchDate(item) : item.duration_label}
      </div>
      <h3>{workshop ? "What you’ll build" : item.capstone_project.title}</h3>
      {!workshop && <p>{item.short_summary}</p>}
      <Outcomes items={outcomes}/>
      {workshop && <Link className="fl-text-link" to="/terms#enrolment">Refund eligibility for live seats →</Link>}
      <Syllabus item={item}/>
    </div>
  </div>
}

type DiscoveryProps = {
  catalogue: Catalogue
  subjects: Subject[]
  selected?: Subject
  choose: (name: string) => void
  help: () => void
}

export function Subjects({catalogue, subjects, selected, choose, help}: DiscoveryProps) {
  return <section id="how-it-works" tabIndex={-1} className="stone" aria-labelledby="subject-title">
    <div className="portal-width">
      <p className="portal-label">01 / Explore subjects</p>
      <div className="portal-line">
        <h2 id="subject-title">What would you like to <em>learn?</em></h2>
        <button type="button" onClick={help} className="fl-text-link" aria-haspopup="dialog">I’m not sure yet →</button>
      </div>
      {catalogue.status !== "ready" ? <Loading catalogue={catalogue}/> :
        !subjects.length ? <p role="status">No subjects are listed right now. <Link to="/programmes">Check all programmes →</Link></p> :
        <div className="subject-grid" role="group" aria-label="Choose a subject">
          {subjects.map(s => <button key={s.name} type="button" aria-pressed={selected === s} aria-controls="modules programmes"
            onClick={() => choose(s.name)}>
            <span><ProgrammeIcon name={s.name==="Career Tracks"?"full-career-track":s.rows[0].slug}/><svg width="19" height="19" fill="none" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M5 16h11V5" stroke="currentColor" strokeWidth="1.8"/></svg></span>
            <strong>{s.name}</strong>
            <span>{interestFor(s)}</span>
            <small>{s.rows.length} {s.rows.length === 1 ? "programme" : "programmes"}</small>
          </button>)}
        </div>}
    </div>
  </section>
}

const steps = [
  ["Start with a brief", "Identify who needs your work and what a good result looks like."],
  ["Make a first version", "Use the tools in your programme to build something you can test."],
  ["Review your choices", "Check your work against the brief. Where mentor review is included, use the feedback to revise it."],
  ["Show what changed", "Keep your result, the choices behind it and an example of what you improved."],
]

export function ModuleStudio({selected, choose}: Pick<DiscoveryProps, "selected" | "choose">) {
  const [slug, setSlug] = useState("")
  const row = selected?.rows.find(item => item.slug === slug) ?? selected?.rows[0]
  const preview = row && previewFor(row.slug)
  const sample = preview?.kind === "project" ? preview.sample : null
  return <section id="modules" tabIndex={-1} aria-labelledby="studio-title">
    <div className="portal-width">
      <p className="portal-label">02 / Learning experience</p>
      {selected && row ? <>
        <div className="portal-line">
          <h2 id="studio-title">Inside <em>{selected.name}.</em></h2>
          <button type="button" className="fl-text-link" onClick={() => choose("")}>Change subject ↑</button>
        </div>
        <div className="subject-studio" id="module-preview">
          <div>
            {selected.rows.length > 1 && <label>Preview a programme
              <select value={row.slug} onChange={e=>setSlug(e.target.value)}>
                {selected.rows.map(item=><option key={item.id} value={item.slug}>{item.title}</option>)}
              </select>
            </label>}
            <h3 aria-live="polite">{row.title}</h3>
            <p>{row.duration_label} · {row.tools_stack.slice(0,3).join(" · ") || row.category}</p>
            <h4>Your project</h4>
            <strong>{row.capstone_project.title}</strong>
            <p>{row.capstone_project.description}</p>
            <details key={row.slug}><summary>View module outline</summary>
              <ol>{row.curriculum_modules.map((m, i) => <li key={i}>{m.title}</li>)}</ol>
            </details>
            <Link className="portal-button" to={programmeHref(row)}>View programme →</Link>
          </div>
          {sample ? <article className="practice-case" key={row.slug}>
            <div className="case-kicker">SkyLab · Illustrative example</div>
            <h3>{sample.title}</h3><div className="case-output">{sample.output}</div>
            <p>{sample.summary}</p>
            <details><summary>{sample.detailLabel}</summary><div>{sample.detail}</div></details>
          </article> : preview?.kind === "sql" ? <SalesPreview key={row.slug}/> :
            <div className="subject-example" key={row.slug}>
              <CoursePhoto item={row}/>
              {row.curriculum_modules[0] && <details>
                <summary>Explore the first task</summary>
                <p>{row.curriculum_modules[0].deliverable}</p>
              </details>}
            </div>}
        </div>
      </> : <>
        <h2 id="studio-title">From your first brief to <em>your portfolio.</em></h2>
        <ol className="portal-steps" id="module-preview">
          {steps.map(([title,body],i)=><li key={title}>
            <Photo src={siteMedia.steps[i]}/><h3>{title}</h3><p>{body}</p>
          </li>)}
        </ol>
      </>}
    </div>
  </section>
}

function SalesPreview() {
  const [net,setNet]=useState(false)
  const regions = [["East", 84, 12], ["West", 80, 2], ["South", 61, 5]] as const
  return <article className="practice-case">
    <div className="case-kicker">SkyLab · Illustrative example</div>
    <h3>Which region sold the most?</h3>
    <div className="sales-preview">
      {regions.map(([name,units,returns])=>{
        const value=net?units-returns:units
        return <div key={name}><span>{name}</span><span style={{width:value+"%"}}/><strong>{value}</strong></div>
      })}
    </div>
    <button type="button" aria-pressed={net} onClick={()=>setNet(!net)}>Exclude returned units</button>
    <p aria-live="polite">{net?"West leads with 78 units. East had 12 returns, West had 2 and South had 5.":"East leads with 84 units before returns. Would you make the same decision after returns?"}</p>
  </article>
}

export function Programmes({catalogue, subjects, selected, choose}: Omit<DiscoveryProps,"help">) {
  const {search}=useLocation()
  const navigate=useNavigate()
  const requested=new URLSearchParams(search).get("pathway")
  const slot=(name:Programme["tuition_slot"])=>catalogue.items.find(p=>p.tuition_slot===name)
  const workshop=slot("workshop")
  const career=slot("full")
  const campus=slot("campus")
  // Keep old pathway bookmarks valid. A fresh visit shows a cross-section of subjects.
  const tabs = [
    {id:"subjects", label:selected?.name ?? "By subject"},
    ...(workshop ? [{id:"0", label:"Workshop"}] : []),
    ...(career ? [{id:"2", label:"Career track"}] : []),
    {id:"3", label:"Degree pathways"},
  ]
  const current=Math.max(0,tabs.findIndex(tab=>tab.id===requested))
  const active=tabs[current].id
  const feature=active==="0" ? workshop : active==="2" ? career : undefined
  const rows=selected?.rows ?? (requested==="1"
    ? catalogue.items.filter(p=>p.tuition_slot==="builder" || (!p.course && p.type==="skill_course" && !p.tuition_slot))
    : subjects.map(s=>s.rows[0]))
  function changeTab(index:number) {
    const query=new URLSearchParams(search)
    if(index)query.set("pathway",tabs[index].id)
    else query.delete("pathway")
    navigate({search:query.toString(),hash:"#programmes"},{replace:true,preventScrollReset:true})
  }
  return <section id="programmes" className="stone" aria-labelledby="programmes-title"><div className="portal-width">
    <p className="portal-label">03 / Programmes</p>
    <div className="portal-line">
      <h2 id="programmes-title">Compare your <em>options.</em></h2>
      {selected && <button className="fl-text-link" onClick={()=>choose("")}>All subjects ↑</button>}
    </div>
    {catalogue.status!=="ready" ? <Link className="fl-text-link" to="/programmes">Open catalogue →</Link> : <>
      <Tabs label="Programmes and events" items={tabs.map(t=>t.label)} current={current} onSelect={changeTab}>
        {active==="3" ? <article className="programme-feature degree-feature"><Photo src={siteMedia.degrees} eager/>
          <div><span className="programme-badge">Planned · Admissions closed</span>
            <h3>Degree pathways</h3><p>Explore entry requirements and a sample semester plan. Partner institutions and dates are still to be confirmed.</p>
            <Link className="portal-button" to="/education">Explore degrees →</Link></div>
        </article> : feature ? <ProgrammeFeature item={feature}/> :
          rows.length ? <div className="pc-cards" data-pair={rows.length===2}>
            {rows.slice(0,requested==="1"?5:4).map(item=><ProgrammeCard key={item.id} item={item} preview/>)}
          </div> : <p role="status">No programmes are listed here yet.</p>}
      </Tabs>
      <Link className="portal-button secondary all-programmes" to={catalogueHref(!current?selected?.name:undefined)}>
        {!current && selected ? "All "+selected.name+" programmes" : "View all programmes"} →
      </Link>
      {campus&&<Link className="programme-campus" to="/colleges">
        <strong><ProgrammeIcon name="campus"/>Looking for a campus bootcamp?</strong>
        <span>Explore campus partnerships →</span>
      </Link>}
    </>}
  </div></section>
}
