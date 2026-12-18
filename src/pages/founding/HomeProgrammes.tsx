import { builderSprint } from "../../../server/src/lib/launch-programmes"
import { Syllabus } from "./PrintSheet"
import { CoursePhoto, Photo, Tools, cover } from "./CourseMedia"
import { siteMedia } from "@/config/site-media"
import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import type { Programme } from "../../../server/src/lib/programme-schema"
import { batchDate, Loading, money, ProgrammeFacts, programmeHref, EnrolAction, useEnrolmentState, schedule, trackHref, type useProgrammes } from "./PublicCatalogue"
import { ProgrammeIcon } from "./ProgrammeIcon"
import { Tabs } from "./PortalPreviews"

type Catalogue = ReturnType<typeof useProgrammes>
const categories = ["Live Workshops & Events", builderSprint.title, "12-Week Career Track","Degree Pathways"]

function Outcomes({items}:{items:string[]}) {
  return <ul className="programme-outcomes">{items.map(text=><li key={text}>{text}</li>)}</ul>
}

function ProgrammeFeature({item}:{item:Programme}) {
  const offer = useEnrolmentState(item)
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
      <ProgrammeFacts item={item} offer={offer}/>
      <p className="programme-fee">{money(item.fee_inr)}</p>
      {workshop && <span className="programme-badge">100% refund within 24 hours of Session 1</span>}
      <EnrolAction item={item} offer={offer}/>
      <Link className="fl-text-link" to={workshop?"/sprint":programmeHref(item)}>
        {workshop?"Workshop details":"Explore Career Track"} →
      </Link>
      <Syllabus item={item}/>
      <div className="programme-delivery"><ProgrammeIcon name="ship"/>{item.capstone_project.title}</div>
    </div>
    <div>
      <CoursePhoto item={item} eager/>
      <div className="learning-help"><h4>How Skylent helps you</h4>
        <p>{workshop?"A mentor works through a retail dataset with you, then reviews your query and checks your app against the original figures.":"Work through your project with a senior engineer and rehearse a walkthrough in three mock interviews."}</p></div>
      <h4>What you build &amp; walk away with</h4>
      <Outcomes items={outcomes}/>
    </div>
  </article>
}

function HomeCard({item,href}:{item:Programme;href:string}){
  const offer = useEnrolmentState(item)
  return <article>
    <ProgrammeFacts item={item} offer={offer}/>
    <h3>{item.title}</h3>
    <div className="programme-schedule"><span>{schedule(item)}</span><strong>{money(item.fee_inr)}</strong></div>
    <EnrolAction item={item} offer={offer}/>
    <CoursePhoto item={item} eager/>
    <Tools items={item.tools_stack}/>
    <div className="ship-summary"><strong>{item.capstone_project.title}</strong><p>{item.capstone_project.description}</p></div>
    <Link className="fl-text-link" to={href} aria-label={"Explore Sprint · "+item.title}>Explore Sprint →</Link>
    <Syllabus item={item}/>
  </article>
}

export function Programmes({catalogue}:{catalogue:Catalogue}) {
  const {search,hash}=useLocation()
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
    navigate({search:query.toString(),hash},{replace:true,preventScrollReset:true})
  }
  const slot = (name:Programme["tuition_slot"])=>catalogue.items.find(item=>item.tuition_slot===name)
  const feature = slot(tab===0?"workshop":"full")
  const builder = slot("builder")
  const sprints = catalogue.items.flatMap(item=>{
    if (item===builder) return [{item,href:"/sprint?track=deployment"}]
    const href = trackHref(item.slug)
    return href && !item.course && item.type==="skill_course" ? [{item,href}] : []
  })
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
        (sprints.length ? <div className="programme-sprints">
          {sprints.map(({item,href})=><HomeCard key={item.id} item={item} href={href}/>)}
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
  const offer = useEnrolmentState(item)
  const tools = [...new Set([...item.tools_stack,"SkyLab"])]
  const track = trackHref(item.slug)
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
      <EnrolAction item={item} offer={offer}/>
      <Link className="fl-text-link" to={track??programmeHref(item)}>{track?"Explore Sprint":"Explore course"} →</Link>
    </div>
  </article>
}
