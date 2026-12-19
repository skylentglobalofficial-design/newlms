import { builderSprint } from "../../../server/src/lib/launch-programmes"
import { Syllabus } from "./PrintSheet"
import { CoursePhoto, Photo, cover } from "./CourseMedia"
import { siteMedia } from "@/config/site-media"
import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import type { Programme } from "../../../server/src/lib/programme-schema"
import { batchDate, Loading, ProgrammeCard, programmeHref, TRACK_SLUGS, type useProgrammes } from "./PublicCatalogue"
import { recommendedAudiences } from "./programme-audiences"
import { ProgrammeIcon } from "./ProgrammeIcon"
import { Tabs } from "./PortalPreviews"

type Catalogue = ReturnType<typeof useProgrammes>
const categories = ["Live Workshops & Events", builderSprint.title, "12-Week Career Track","Degree Pathways"]

function Outcomes({items}:{items:string[]}) {
  return <ul className="programme-outcomes">{items.map(text=><li key={text}>{text}</li>)}</ul>
}

function ProgrammeFeature({item}:{item:Programme}) {
  const workshop = item.tuition_slot==="workshop"
  const outcomes = workshop ? item.curriculum_modules.map(m=>m.deliverable) : [
    "Build a production capstone and publish it as a shareable project portfolio.",
    "Revise your work after structured mentor review and document your decisions.",
    "Practise explaining the project in 3 mock interviews and get a portfolio review.",
  ]
  return <div className="pathway-feature">
    <ProgrammeCard item={item}/>
    <div className="pathway-outcomes">
      <div className="programme-meta"><ProgrammeIcon name={item.slug}/>
        {workshop ? batchDate(item)+(item.next_batch_date?" · Sat–Sun":"") : "Portfolio review · 3 mock interviews"}
      </div>
      <h3>What you’ll build</h3>
      <Outcomes items={outcomes}/>
      {workshop && <span className="programme-badge">100% refund within 24 hours of Session 1</span>}
      <Syllabus item={item}/>
    </div>
  </div>
}

export function Programmes({catalogue}:{catalogue:Catalogue}) {
  const {search}=useLocation()
  const navigate=useNavigate()
  const requested=Number(new URLSearchParams(search).get("pathway"))
  const tab=categories[requested]?requested:0
  // Warm the bundled covers before the visitor changes tabs. Do not prefetch remote uploads.
  useEffect(()=>{
    const photos = new Set([siteMedia.degrees, ...catalogue.items.filter(item=>!item.course).map(cover)])
    for (const src of photos) {
      const photo = new Image()
      photo.fetchPriority = "low"
      photo.src = src
      void photo.decode().catch(()=>{})
    }
  },[catalogue.items])
  function changeTab(index:number){
    const query=new URLSearchParams(search)
    if(index)query.set("pathway",String(index))
    else query.delete("pathway")
    navigate({search:query.toString(),hash:"#programmes"},{replace:true,preventScrollReset:true})
  }
  const slot = (name:Programme["tuition_slot"])=>catalogue.items.find(item=>item.tuition_slot===name)
  const feature = slot(tab===0?"workshop":"full")
  const builder = slot("builder")
  const tracks:readonly string[]=Object.values(TRACK_SLUGS)
  const sprints = catalogue.items.filter(item=>item===builder ||
    (!item.course && item.type==="skill_course" && tracks.includes(item.slug)))
  const campus = slot("campus")
  const empty = <p role="status">No programmes are available in this category. <Link className="fl-text-link" to="/programmes">Browse all skills →</Link></p>

  return <section id="programmes" aria-labelledby="programmes-title"><div className="portal-width">
    <p className="portal-label">02 / Programmes &amp; Events</p>
    <h2 id="programmes-title">Choose your <em>programme.</em></h2>
    <Tabs label="Programmes and events" items={categories} current={tab} onSelect={changeTab}>
      {catalogue.status!=="ready" ? <Loading catalogue={catalogue}/> : tab===3 ?
        <article className="programme-feature degree-feature"><Photo src={siteMedia.degrees} eager/>
          <div><span className="programme-badge">Planned / Admissions Opening Soon</span>
            <h3>Degree pathways</h3><p>Explore entry requirements and a sample semester plan. Partner institutions and dates are still to be confirmed.</p>
            <Link className="portal-button" to="/education">Explore degrees →</Link></div>
        </article> : tab===1 ?
        (sprints.length ? <div className="pc-cards">
          {sprints.map(item=><ProgrammeCard key={item.id} item={item}/>)}
        </div> : empty) : feature ? <ProgrammeFeature item={feature}/> : empty}
    </Tabs>
    <Link className="portal-button secondary all-programmes" to="/programmes">View all courses &amp; programmes →</Link>
    {campus&&<Link className="programme-campus" to="/colleges">
      <strong><ProgrammeIcon name="campus"/>Looking for a campus bootcamp?</strong>
      <span>Explore campus partnerships →</span>
    </Link>}
  </div></section>
}

export function ModuleStudio({catalogue}:{catalogue:Catalogue}) {
  const [audience,setAudience] = useState(0)
  const [selected,setSelected] = useState("")
  const courses = ["analytics-sql","analytics-generative-ai","full-stack-engineering","product-management-foundations"]
    .flatMap(slug=>catalogue.items.filter(item=>item.slug===slug).slice(0,1))
  const filtered = courses.filter(item=>audience===0||recommendedAudiences(item).includes(audience===1?"Graduate":"Working Pro"))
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
            <div className="studio-summary">
              <span className="portal-label">Your project · {current.duration_label}</span>
              <strong>{current.capstone_project.title}</strong>
              <Link className="portal-button" to={programmeHref(current)}>View {current.title} →</Link>
            </div>
          </div>
          <ModulePreview key={current.id+current.revision} item={current}/>
        </div>:<p role="status">No courses are published for this audience yet.</p>}
      </Tabs>
    </div>
  </section>
}

function ModulePreview({item}:{item:Programme}) {
  const tools = [...new Set([...item.tools_stack,"SkyLab"])]
  return <article id="module-preview" aria-labelledby="module-title">
    <CoursePhoto item={item} eager/>
    <p className="portal-label">{item.category} · {item.duration_label}</p>
    <h3 id="module-title" aria-live="polite">{item.title}</h3>
    <div className="studio-tools" aria-label="Tools">{tools.map(tool=><span key={tool}>{tool}</span>)}</div>
    <ol>{item.curriculum_modules.map((module,index)=><li key={index}>
      <span className="portal-label">{module.period}</span><span>{module.title}</span>
    </li>)}</ol>
    <div className="studio-project">
      <span className="programme-meta"><ProgrammeIcon name="ship"/>How we help &amp; what you ship</span>
      <p>{item.course?item.short_summary:"Work through the brief in SkyLab and use your mentor’s review to improve the final version."}</p>
      <strong>{item.capstone_project.title}</strong>
      <p>{item.capstone_project.description}</p>
    </div>
    <div className="module-actions">
      <Link className="portal-button" to={programmeHref(item)}>View Programme →</Link>
    </div>
  </article>
}
