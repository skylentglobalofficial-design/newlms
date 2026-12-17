import { WorkshopLabel } from "@/components/WorkshopAvailability"
import { useState } from "react"
import { Link } from "react-router-dom"
import type { Programme } from "../../../server/src/lib/programme-schema"
import { batchDate, Loading, money, schedule, trackHref, type useProgrammes } from "./PublicCatalogue"
import { ProgrammeIcon } from "./ProgrammeIcon"
import { Tabs } from "./PortalPreviews"

type Catalogue = ReturnType<typeof useProgrammes>
const categories = ["Live Workshops & Events", "6-Week Skill Sprints", "12-Week Career Track"]

function Outcomes({items}:{items:string[]}) {
  return <ul className="programme-outcomes">{items.map(text=><li key={text}>{text}</li>)}</ul>
}

function ProgrammeFeature({item}:{item:Programme}) {
  const workshop = item.tuition_slot==="workshop"
  const outcomes = workshop ? item.curriculum_modules.map(m=>m.deliverable) : [
    "Build a production capstone and publish the code on GitHub.",
    "Revise your work with a senior engineer and document your decisions.",
    "Practise explaining the project in 3 mock interviews and get a portfolio review.",
  ]
  return <article className="programme-feature">
    <div>
      <div className="programme-meta"><ProgrammeIcon name={item.slug}/>
        {workshop ? batchDate(item)+" · Sat–Sun" : "Portfolio review · 3 mock interviews"}
      </div>
      <h3>{item.title}</h3>
      <p className="programme-fee">{money(item.fee_inr)}</p>
      {workshop && <span className="programme-badge">100% refund within 24 hours of Session 1</span>}
      <Link className="portal-button" to={workshop?"/sprint":"/courses/"+item.slug}>
        {workshop?<WorkshopLabel/>:"Explore Career Track"} →
      </Link>
    </div>
    <div>
      <h4>{workshop?"What you’ll learn & build":"What you’ll deliver"}</h4>
      <Outcomes items={outcomes}/>
      <div className="programme-delivery"><ProgrammeIcon name="ship"/>{item.capstone_project.title}</div>
    </div>
  </article>
}

export function Programmes({catalogue}:{catalogue:Catalogue}) {
  const [tab,setTab] = useState(0)
  const slot = (name:Programme["tuition_slot"])=>catalogue.items.find(item=>item.tuition_slot===name)
  const feature = slot(tab===0?"workshop":"full")
  const sprints = catalogue.items.flatMap(item=>{
    const href = trackHref(item.slug)
    return href && item.type==="skill_course" ? [{item,href}] : []
  })
  const campus = slot("campus")
  const empty = <p role="status">No programmes are available in this category. <Link className="fl-text-link" to="/courses">Browse all skills →</Link></p>

  return <section id="programmes" aria-labelledby="programmes-title"><div className="portal-width">
    <p className="portal-label">02 / Programmes &amp; Events</p>
    <h2 id="programmes-title">Choose your <em>programme.</em></h2>
    <Tabs label="Programmes and events" items={categories} current={tab} onSelect={setTab}>
      {catalogue.status!=="ready" ? <Loading catalogue={catalogue}/> : tab===1 ?
        (sprints.length ? <div className="programme-sprints">
          {sprints.map(({item,href})=><article key={item.id}>
            <div className="programme-meta"><ProgrammeIcon name={item.slug}/>{item.category}</div>
            <h3>{item.title}</h3>
            <p>{item.capstone_project.description}</p>
            <div className="programme-schedule">{schedule(item,slot("builder"))} · <strong>{money(item.fee_inr)}</strong></div>
            <Link className="fl-text-link" to={href} aria-label={"Explore Sprint · "+item.title}>Explore Sprint →</Link>
          </article>)}
          {slot("builder")&&<Link className="fl-text-link" to="/sprint?track=deployment">Builder Sprint dates &amp; free waitlist →</Link>}
        </div> : empty) : feature ? <ProgrammeFeature item={feature}/> : empty}
    </Tabs>
    <Link className="programme-campus" to="/colleges">
      <strong><ProgrammeIcon name="campus"/>Looking for a campus bootcamp?</strong>
      <span>₹0 cost to college · {money(campus?.fee_inr ?? 499)}/student →</span>
    </Link>
  </div></section>
}

export function ModuleStudio({catalogue}:{catalogue:Catalogue}) {
  const [audience,setAudience] = useState(0)
  const [selected,setSelected] = useState("")
  const courses = catalogue.items.filter(item=>item.type==="skill_course")
  const filtered = courses.filter(item=>audience===0||item.audience.includes(audience===1?"Graduate":"Working Pro"))
  const current = filtered.find(item=>item.id===selected) ?? filtered[0]
  if(!courses.length) return null
  return <section id="modules" className="stone" aria-labelledby="studio-title">
    <div className="portal-width">
      <p className="portal-label">03 / Curriculum Studio</p>
      <h2 id="studio-title">Inside <em>each module.</em></h2>
      <Tabs label="Curriculum by audience" items={["All","Graduates","Working Pros"]} current={audience}
        onSelect={index=>{setAudience(index);setSelected("")}}>
        {current?<div className="portal-studio">
          <div role="group" aria-label="Select a skill">
            {filtered.map(item=><button key={item.id} type="button" aria-pressed={item.id===current.id}
              aria-controls="module-preview" onClick={()=>setSelected(item.id)}>
              <ProgrammeIcon name={item.slug}/>
              <span>{item.title}<small>{item.duration_label}</small></span>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2"><path d="m7 4 6 6-6 6"/></svg>
            </button>)}
          </div>
          <ModulePreview key={current.id+current.revision} item={current}/>
        </div>:<p role="status">No courses are published for this audience yet.</p>}
      </Tabs>
    </div>
  </section>
}

function ModulePreview({item}:{item:Programme}) {
  const workshop = item.tuition_slot==="workshop"
  const tools = [...new Set([...item.tools_stack,"SkyLab",...(workshop?["SkyAI"]:[])])]
  const track = trackHref(item.slug)
  return <article id="module-preview" aria-labelledby="module-title">
    <p className="portal-label">{item.category} · {item.duration_label}</p>
    <h3 id="module-title" aria-live="polite">{item.title}</h3>
    <div className="studio-tools" aria-label="Tools">{tools.map(tool=><span key={tool}>{tool}</span>)}</div>
    <ol>{item.curriculum_modules.map((module,index)=><li key={index}>
      <span className="portal-label">{module.period}</span><span>{module.title}</span>
    </li>)}</ol>
    <div className="studio-project">
      <span className="programme-meta"><ProgrammeIcon name="ship"/>What you ship</span>
      <strong>{item.capstone_project.title}</strong>
      <p>{item.capstone_project.description}</p>
    </div>
    <Link className="portal-button" to={workshop?"/sprint":track??"/courses/"+item.slug}>
      {workshop?<WorkshopLabel/>:track?"Explore Sprint":"Explore course"} →
    </Link>
  </article>
}
