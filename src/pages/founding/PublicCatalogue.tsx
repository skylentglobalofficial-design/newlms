import { WorkshopAvailability } from "@/components/WorkshopAvailability"
import { Callback, VisitorEnquiry } from "@/components/VisitorEnquiry"
import { lazy, useEffect, useState, type ReactNode } from "react"
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom"
import { apiV1 } from "@/lib/api-base"
import { CareerFooter, PortalHeader, whatsappUrl } from "@/components/CareerPublicChrome"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { fetchCatalogCourse, fetchCatalogProgram } from "@/lib/catalog-api"
import { programmeTruth } from "@/components/programme/programme-truth"
import { ProgrammeIcon } from "./ProgrammeIcon"
import { SkyLab } from "./PortalPreviews"
import type { Programme } from "../../../server/src/lib/programme-schema"
import "./FoundingLaunch.css"
import "./PublicCatalogue.css"

export const money = (amount:number) => "₹"+amount.toLocaleString("en-IN")
// The four specialisations share the Builder cohort. These display defaults
// never become a checkout date, capacity or permission.
export function batchDate(item:Programme,builder?:Programme) {
  const date=item.next_batch_date ?? (trackHref(item.slug) ? builder?.next_batch_date ?? "2027-01-03" : null)
  if (!date) return "Ask about dates"
  const start=new Date(date+"T00:00:00Z")
  const format=(value:Date)=>value.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})
  if (item.tuition_slot==="workshop"||item.tuition_slot==="campus") {
    const end=new Date(start.getTime()+86400000)
    return (start.getUTCMonth()===end.getUTCMonth()?start.getUTCDate():format(start))+"–"+format(end)
  }
  return "Starts "+format(start)
}

export function schedule(item:Programme,builder?:Programme) {
  const seats=item.seat_limit ?? (trackHref(item.slug) ? builder?.seat_limit ?? 20 : null)
  return batchDate(item,builder)+(seats?" · Max "+seats+" seats":"")
}

export function Curriculum({item}:{item:Programme}){
  return <div className="fl-faq pc-modules">{item.curriculum_modules.map((m,i)=><details key={i} open={i===0}>
        <summary><span className="portal-label">{m.period}</span>{m.title}</summary>
        <ul>{m.topics.map((topic,j)=><li key={j}>{topic}</li>)}</ul>
        <p><strong>Deliverable</strong> · {m.deliverable}</p>
      </details>)}</div>
}

export function PortalShell({children,campus=false,focused=false}:{children:ReactNode;campus?:boolean;focused?:boolean}) {
  const {pathname,search}=useLocation()
  useEffect(()=>{window.scrollTo({top:0,behavior:"instant"})},[pathname,focused?search:""])
  const body=<div className="fl portal">
    <a href="#main-content" className="fl-skip">Skip to content</a>
    <PortalHeader campus={campus} focused={focused}/>
    <main id="main-content" tabIndex={-1}>{children}</main>
    <CareerFooter focused={focused}/>
  </div>
  return campus||focused?body:<WorkshopAvailability>{body}</WorkshopAvailability>
}

type CatalogueState={path:string;items:Programme[];status:"loading"|"ready"|"missing"|"offline"}
export function useProgrammes(slug?:string){
  const path=apiV1().replace(/\/v1$/,"")+"/public/programmes"+(slug?"/"+encodeURIComponent(slug):"")
  const [retry,setRetry]=useState(0)
  const [state,setState]=useState<CatalogueState>({path,items:[],status:"loading"})
  useEffect(()=>{
    let controller:AbortController
    const refresh=async()=>{
      controller?.abort()
      controller=new AbortController()
      const {signal}=controller
      try {
        const response=await fetch(path,{signal,cache:"no-store"})
        if(response.status===404&&slug){
          if(!signal.aborted)setState({path,items:[],status:"missing"})
          return
        }
        if(!response.ok)throw Error()
        const {data}=await response.json()
        const items:Programme[]=slug?[data]:data
        if(!Array.isArray(items)||items.some(x=>x.status!=="published"||slug&&x.slug!==slug))throw Error()
        if(!signal.aborted)setState({path,items,status:"ready"})
      }catch{
        if(!signal.aborted)setState({path,items:[],status:"offline"})
      }
    }
    void refresh()
    const channel=typeof BroadcastChannel==="undefined"?null:new BroadcastChannel("skylent-catalogue")
    channel?.addEventListener("message",refresh)
    window.addEventListener("focus",refresh)
    const timer=window.setInterval(()=>{if(!document.hidden)void refresh()},60000)
    return ()=>{controller.abort();channel?.close();window.clearInterval(timer);window.removeEventListener("focus",refresh)}
  },[path,retry,slug])
  const current=state.path===path?state:{items:[],status:"loading" as const}
  return {...current,reload:()=>setRetry(n=>n+1)}
}
export function Loading({catalogue}:{catalogue:ReturnType<typeof useProgrammes>}) {
  if(catalogue.status==="ready")return null
  return <div className="portal-width pc-state" role="status">
    {catalogue.status==="loading"?"Loading published programmes…":catalogue.status==="missing"?
      <p>This programme is not published. <Link to="/courses">Browse skills →</Link></p>:
      <p>The catalogue is unavailable. <button onClick={catalogue.reload}>Try again</button></p>}
  </div>
}

const listings = {
  skill_course:{label:"All Skills",route:"/courses",intro:"Choose a subject, explore the curriculum and see what you’ll build."},
  career_track:{label:"Career Tracks",route:"/tracks",intro:"Build in SkyLab and get senior pull request reviews. The full career track includes three mock interviews."},
  advanced_cert:{label:"Advanced Certifications",route:"/certifications",intro:"Industry projects alongside your B.Tech, BCA or MBA. Skylent does not award university degrees. Your college decides credit and internship recognition."},
  campus_bootcamp:{label:"Campus Bootcamps",route:"/colleges/bootcamps",intro:"Hands-on projects and assessment for your department."},
}
export function ProgrammeCard({item}:{item:Programme}){
  return <article className="pc-card">
    <div>
      <span className="programme-meta"><ProgrammeIcon name={item.slug}/>{item.category} · {item.duration_label}</span>
      <h3><Link to={"/courses/"+item.slug}>{item.title}</Link></h3>
      <p>{item.short_summary}</p>
      <footer><span>{schedule(item)}</span><strong>{money(item.fee_inr)} ↗</strong></footer>
    </div>
  </article>
}
export function Cards({items}:{items:Programme[]}) {
  return <div className="pc-cards">{items.map(item=><ProgrammeCard key={item.id} item={item}/>)}</div>
}

const upcomingTracks = [
  { title: "AI Growth & Digital Marketing", skills: "Performance Marketing · GA4 · Funnel Analytics · SkyAI", icon: "analytics-sql" },
  { title: "UI/UX & Product Design", skills: "Figma · Design Systems · Interactive Prototyping", icon: "product-management-foundations" },
  { title: "Cloud & DevOps Fundamentals", skills: "Linux · Docker · CI/CD · Production Deploy", icon: "ship" },
]

function PriorityWaitlist() {
  return <section className="pc-waitlist" aria-labelledby="upcoming-tracks">
    <h2 id="upcoming-tracks">Upcoming Tracks · <em>Join Priority Waitlist</em></h2>
    <div className="pc-waitlist-grid">
      {upcomingTracks.map(({ title, skills, icon }) => (
        <article key={title}>
          <h3><ProgrammeIcon name={icon}/>{title}</h3>
          <p className="pc-waitlist-skills">{skills}</p>
          <a className="portal-button" target="_blank" rel="noopener noreferrer"
            href={whatsappUrl(`Hi Skylent, please add me to the priority waitlist for ${title}`)}
            aria-label={`Join Priority Waitlist for ${title} on WhatsApp`}>
            Join Priority Waitlist →
          </a>
          <Callback interest={"Priority waitlist · "+title}/>
        </article>
      ))}
    </div>
  </section>
}

function searchKey(text:string){
  return text.normalize("NFKC").toLowerCase().replace(/[\s\p{Dash_Punctuation}]+/gu,"").replace(/generativeai/g,"genai")
}

function Listing({type}:{type:Programme["type"]}){
  const catalogue=useProgrammes()
  const source=catalogue.items.filter(item=>item.type===type)
  const [query,setQuery]=useSearchParams()
  const category=query.get("category")??"",audience=query.get("audience")??"",term=query.get("q")??""
  const filter=(name:string,value:string)=>{
    const next=new URLSearchParams(query)
    if(value)next.set(name,value);else next.delete(name)
    setQuery(next,{replace:true})
  }
  const needle=searchKey(term)
  const visible=source.filter(row=>(!category||row.category===category)&&
    (!audience||row.audience.some(a=>a===audience))&&
    [row.title,row.slug,row.category,...row.tools_stack,...row.target_roles].some(value=>searchKey(value).includes(needle)))
  const listing=listings[type]
  const categories=[...new Set(source.map(p=>p.category))]
  const audiences=[...new Set(source.flatMap(p=>p.audience))]
  return <PortalShell>
    <section className="pc-heading stone"><div className="portal-width">
      <p className="portal-label">For Individuals / {listing.label}</p>
      <h1>{listing.label}</h1><p>{listing.intro}</p>
      {type==="advanced_cert"&&<div className="pc-browse"><Link to="/sprint?track=deployment#internship-sprint">Ask about an internship project →</Link><Link to="/colleges">Campus partnerships →</Link></div>}
    </div></section>
    <section className="pc-list"><div className="portal-width">
      <div className="pc-filters">
        <label>Find a programme<input type="search" value={term} onChange={e=>filter("q",e.target.value)} placeholder="Search by skill, tool or role"/></label>
        <label>Category<select aria-label="Category" value={category} onChange={e=>filter("category",e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Audience<select aria-label="Audience" value={audience} onChange={e=>filter("audience",e.target.value)}><option value="">All learners</option>{audiences.map(a=><option key={a}>{a}</option>)}</select></label>
      </div>
      <Loading catalogue={catalogue}/>
      {catalogue.status==="ready"&&<>
        <p role="status">{visible.length} published {visible.length===1?"programme":"programmes"}</p>
        {!visible.length&&<div className="pc-request">
          <h3>Can’t find your topic? Request a callback.</h3>
          <VisitorEnquiry key={term} interest={term.trim()||listing.label} campus={type==="campus_bootcamp"}/>
        </div>}
        {visible.length?<Cards items={visible}/>:source.length?<>
          <button className="portal-button secondary" onClick={()=>setQuery({})}>Clear filters</button>
          {type==="skill_course" && <a className="pc-link pc-waitlist-jump" href="#upcoming-tracks">Priority waitlist ↓</a>}
        </>:
          <p>No published {listing.label.toLowerCase()} yet. <a className="pc-link" href={whatsappUrl("Please let me know when "+listing.label+" open.")}>Ask about availability →</a></p>}
        {type==="skill_course" && <PriorityWaitlist/>}
      </>}
    </div></section>
  </PortalShell>
}

type Batch = {
  startTime:string; endTime:string; hostName:string|null; status:string; eventType:string
  isOnline:boolean; capacity:number|null; spotsRemaining:number|null; courseSlug:string|null
  programSlug:string|null; foundingCheckoutOpen:boolean; foundingFee:number; slug:string
}
function matchesBatch(batch:Batch, date:string|null) {
  const start = Date.parse(batch.startTime)
  return batch.status==="PUBLISHED" && Boolean(batch.hostName?.trim()) && start>Date.now()
    && Date.parse(batch.endTime)>start
    && (!date || new Date(start).toLocaleDateString("sv-SE",{timeZone:"Asia/Kolkata"})===date)
}
async function confirmedTarget(item:Programme, signal:AbortSignal) {
  const {checkout_kind:kind,checkout_slug:slug,fee_inr:fee,next_batch_date:date}=item
  if (!kind || !slug) return false
  async function read(path:string) {
    const response=await fetch(apiV1()+path,{signal,cache:"no-store"})
    if(!response.ok)throw Error("Enrolment unavailable")
    return (await response.json()).data
  }
  const quote=await read("/payments/offer?"+new URLSearchParams({targetKind:kind,targetSlug:slug,availability:"1"}))
  if (quote?.price!==fee) return false
  if (kind==="workshop") {
    const event:Batch=await read("/events/"+encodeURIComponent(slug))
    return event.slug===slug && event.foundingCheckoutOpen===true && event.foundingFee===fee && matchesBatch(event,date)
  }
  const target=kind==="course"?await fetchCatalogCourse(slug):await fetchCatalogProgram(slug)
  if (!target || target.slug!==slug || signal.aborted) return false
  const open="mode" in target ? target.authoredInApp && target.enrollable : programmeTruth(target).state==="live"
  const format="mode" in target ? target.mode : target.format
  const duration=(value:string)=>value.toLowerCase().replace(/[- ]+/g," ").replace(/\bwks?\b/,"weeks").trim()
  if (!open || duration(target.duration)!==duration(item.duration_label) ||
    !/\blive\b/i.test(format) || /\b(no live|not live|recorded only)\b/i.test(format)) return false
  const events:Batch[]=await read("/events?status=PUBLISHED&upcoming=true&limit=100")
  return events.some(event=>matchesBatch(event,date) && event.eventType==="WORKSHOP"
    && event.isOnline && event.capacity!==null && event.spotsRemaining!==null && event.spotsRemaining>0
    && (kind==="course"?event.courseSlug===slug:event.programSlug===slug))
}

// Publishing a programme never authorises payments. Recheck both the quote and the live batch.
function useEnrolment(item:Programme){
  const {checkout_kind:kind,checkout_slug:slug}=item
  const [verified,setVerified]=useState(false)
  useEffect(()=>{
    if(!kind||!slug)return
    let pending:AbortController
    async function check(){
      pending?.abort()
      pending=new AbortController()
      const {signal}=pending
      const open=await confirmedTarget(item,signal).catch(()=>false)
      if(!signal.aborted)setVerified(open)
    }
    void check()
    window.addEventListener("focus",check)
    return ()=>{pending.abort();window.removeEventListener("focus",check)}
  },[kind,slug,item])
  return verified&&kind&&slug?"/checkout?"+new URLSearchParams({kind,slug}):null
}
function Detail({item}:{item:Programme}){
  const checkout=useEnrolment(item)
  const listing=listings[item.type]
  const {capstone_project:project}=item
  const contact=whatsappUrl("Please confirm the batch, syllabus and fee for "+item.title+" ("+money(item.fee_inr)+").")
  const batchPage=item.tuition_slot==="workshop"?"/sprint":item.tuition_slot==="builder"?"/sprint?track=deployment":null
  const actions=<><div className="portal-actions">
    {checkout?<Link className="portal-button" to={checkout}>Enrol via PayU · {money(item.fee_inr)}</Link>:
      batchPage?<Link className="portal-button" to={batchPage}>Join free waitlist →</Link>:
      <a className="portal-button" href={contact}>Check enrolment on WhatsApp ↗</a>}
    {checkout||batchPage?<a className="portal-button secondary" href={contact}>WhatsApp ↗</a>:
      <button className="portal-button secondary" onClick={()=>window.print()}>Print brochure</button>}
  </div><Callback interest={item.title} campus={item.type==="campus_bootcamp"}/></>
  useEffect(()=>{
    document.title=item.title+" · Skylent"
    const image=new URL(item.hero_image_url,"https://skylent.live").href
    const fields:Record<string,string>={"og:title":document.title,"twitter:title":document.title,description:item.short_summary,"og:description":item.short_summary,"twitter:description":item.short_summary,"og:image":image,"og:image:alt":item.title,"twitter:image":image,"og:url":"https://skylent.live/courses/"+item.slug}
    const restore=Object.entries(fields).map(([key,value])=>{
      const tag=document.querySelector<HTMLMetaElement>('meta[name="'+key+'"],meta[property="'+key+'"]')
      if(!tag)return ()=>{}
      const before=tag.content
      tag.content=value
      return ()=>{tag.content=before}
    })
    return ()=>restore.forEach(reset=>reset())
  },[item])
  return <>
    <section className="pc-detail"><div className="portal-width portal-intro">
      <div className="portal-copy">
        <Link className="portal-label" to={listing.route}>{listing.label} / {item.category}</Link>
        <h1>{item.title}</h1><p>{item.short_summary}</p>
        <div className="pc-spec"><strong>{money(item.fee_inr)}</strong><span>{item.duration_label}</span><span>{schedule(item)}</span></div>
        {actions}
      </div>
      <div className="portal-frame"><img src={item.hero_image_url} alt="" fetchPriority="high"/></div>
    </div></section>
    <section className="stone"><div className="portal-width portal-split">
      <div><p className="portal-label">01 / Learning outcomes</p><h2>What you’ll <em>be able to do.</em></h2>
        {item.target_roles.length>0&&<p>Roles to explore · {item.target_roles.join(" / ")}</p>}
        {item.type==="advanced_cert"&&<p>This is an industry add-on alongside your degree. Only your institution can grant academic credit.</p>}
      </div>
      <ul className="pc-outcomes">{item.key_outcomes.map((outcome,i)=><li key={i}>{outcome}</li>)}</ul>
    </div></section>
    <SkyLab/>
    <section><div className="portal-width portal-split">
      <div><p className="portal-label">02 / Curriculum</p><h2>Module by <em>module.</em></h2></div>
      <Curriculum item={item}/>
    </div></section>
    <section className="stone"><div className="portal-width portal-split">
      <div><p className="portal-label">03 / Tools and technology</p><h2>Your project <em>toolkit.</em></h2>
        <ul className="pc-tools">{item.tools_stack.map((tool,i)=><li key={i}>{tool}</li>)}</ul>
      </div>
      <figure className="pc-project"><img src={project.preview_image_url} alt="" loading="lazy"/>
        <figcaption><span className="portal-label">Capstone project</span><h3>{project.title}</h3><p>{project.description}</p></figcaption>
      </figure>
    </div></section>
    <section><div className="portal-width portal-split">
      <div><p className="portal-label">04 / Tuition & schedule</p>
        <h2>{money(item.fee_inr)}</h2>
        <p>{batchDate(item)} · {item.duration_label}{item.seat_limit?" · Maximum "+item.seat_limit+" seats":""}</p>
        <p>24-hour full refund guarantee from Session 1. <Link className="pc-link" to="/terms#enrolment">Read the terms</Link></p>
        {actions}<p>No job guarantee. Employment and placement are not guaranteed.</p>
      </div>
      <div className="fl-faq pc-faq"><h3>Questions before you join</h3>
        {item.faqs.map((faq,i)=><details key={i}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}
      </div>
    </div></section>
  </>
}

// Preserve pre-existing public LMS links only when the current LMS catalogue still lists them.
const CoursePage=lazy(()=>import("../CourseDetailPage"))
const ProgramPage=lazy(()=>import("../ProgramPage"))
function PreviousCourse({slug,catalogue}:{slug:string;catalogue:ReturnType<typeof useProgrammes>}){
  const courses=useCatalogCourses()
  const programs=useCatalogPrograms()
  if(programs.data?.some(p=>p.slug===slug))return <ProgramPage/>
  if(courses.data?.some(c=>c.slug===slug))return <CoursePage/>
  return <PortalShell>{courses.loading||programs.loading?<p role="status">Checking the catalogue…</p>:<Loading catalogue={catalogue}/>}</PortalShell>
}

export function ProgrammeDetail({slug}:{slug:string}){
  const catalogue=useProgrammes(slug)
  if(catalogue.status==="missing")return <PreviousCourse slug={slug} catalogue={catalogue}/>
  const item=catalogue.items[0]
  return <PortalShell campus={item?.type==="campus_bootcamp"}>
    <Loading catalogue={catalogue}/>
    {item&&<Detail key={item.id+item.revision} item={item}/>}
  </PortalShell>
}

// Public aliases resolve only to the existing published CMS programme, never a guessed payment target.
export const TRACK_SLUGS = {
  "data-analytics":"analytics-sql",
  "data-analytics-genai":"analytics-generative-ai",
  "full-stack":"full-stack-engineering",
  "product-management":"product-management-foundations",
} as const
export function trackHref(slug:string){
  const entry=Object.entries(TRACK_SLUGS).find(([,value])=>value===slug)
  return entry?"/programmes?track="+entry[0]:null
}
function FocusedTrackDetail({item}:{item:Programme}){
  const checkout=useEnrolment(item)
  const project=item.capstone_project
  const enquiry=whatsappUrl("I would like to enrol in "+item.title+". Please confirm this course's batch, schedule and fee ("+money(item.fee_inr)+").")
  return <>
    <section className="pc-detail"><div className="portal-width portal-split">
      <div className="portal-copy"><p className="portal-label">Single-course enrolment / {item.category}</p><h1>{item.title}</h1><p>{item.short_summary}</p><Link className="fl-text-link" to="/sprint?track=deployment">See Builder Sprint dates &amp; updates →</Link><div className="pc-spec"><strong>{money(item.fee_inr)}</strong><span>{item.duration_label}</span><span>{schedule(item)}</span></div></div>
      <figure className="pc-project"><img src={project.preview_image_url} alt="" loading="lazy"/><figcaption><span className="portal-label">Capstone project</span><h3>{project.title}</h3><p>{project.description}</p></figcaption></figure>
    </div></section>
    <section className="stone"><div className="portal-width portal-split">
      <div><p className="portal-label">01 / Curriculum</p><h2>Your learning <em>plan.</em></h2><p>{item.tools_stack.join(" · ")}</p><ul className="pc-outcomes">{item.key_outcomes.map((outcome,i)=><li key={i}>{outcome}</li>)}</ul></div>
      <Curriculum item={item}/>
    </div></section>
    <section><div className="portal-width portal-split">
      <div><p className="portal-label">02 / Schedule &amp; enrolment</p><h2>Plan your <em>sessions.</em></h2><p>{schedule(item)} · {item.duration_label}</p>
        <p>Working professionals: Sat–Sun. College add-on and graduate batches: weekday evenings and/or weekends, coordinated with your college. Check the session times before enrolling.</p>
        <p>College recognition is subject to institutional approval. No university degree or job guarantee.</p>
      </div><div><h3>{money(item.fee_inr)} · {item.title}</h3>
        {checkout?<Link className="portal-button" data-track-enrol to={checkout}>Enrol · {money(item.fee_inr)}</Link>:<a className="portal-button" data-track-enrol href={enquiry} target="_blank" rel="noopener noreferrer">Ask on WhatsApp ↗</a>}
        <Callback interest={item.title}/>
        <p>{checkout?"Review the confirmed fee and batch before paying.":"Payment for this course is not open. Request its confirmed batch and fee; no payment is collected here."}</p>
        <Link className="pc-link" to="/terms#enrolment">Payment and refund terms</Link>
      </div>
    </div></section>
  </>
}
function FocusedTrack({slug}:{slug:string}){
  const catalogue=useProgrammes(slug)
  const item=catalogue.items[0]
  useEffect(()=>{if(item)document.title=item.title+" · Skylent"},[item])
  return <PortalShell focused>{catalogue.status==="missing"?<section className="pc-heading"><div className="portal-width"><h1>Course unavailable</h1><p>This specialization is not currently published.</p></div></section>:<Loading catalogue={catalogue}/>}
    {item?.type==="skill_course"&&<FocusedTrackDetail key={item.id+item.revision} item={item}/>}
  </PortalShell>
}

export default function PublicCatalogue(){
  const {slug}=useParams()
  const {pathname,search}=useLocation()
  if(pathname.replace(/\/$/,"")==="/programmes"){
    const alias=new URLSearchParams(search).get("track")??""
    const selected=Object.prototype.hasOwnProperty.call(TRACK_SLUGS,alias)?TRACK_SLUGS[alias as keyof typeof TRACK_SLUGS]:null
    return selected?<FocusedTrack key={selected} slug={selected}/>:<PortalShell focused><section className="pc-heading"><div className="portal-width"><h1>Specialization unavailable</h1><p>This track link is not recognized.</p></div></section></PortalShell>
  }
  if(slug)return <ProgrammeDetail slug={slug}/>
  const route=pathname.replace(/\/$/,"")
  return <Listing type={route==="/tracks"?"career_track":route==="/certifications"?"advanced_cert":"skill_course"}/>
}
