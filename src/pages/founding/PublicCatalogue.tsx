import { publicProgramme } from "../../../server/src/lib/launch-programmes"
import {subscribePublicCatalogueChanges} from "@/lib/catalogue-updates"
import { createPortal } from "react-dom"
import { Dialog } from "./PortalPreviews"
import { CourseOverview } from "./CourseOverview"
import { CoursePhoto, cover } from "./CourseMedia"
import { Callback, VisitorEnquiry } from "@/components/VisitorEnquiry"
import { WorkshopAvailability } from "@/components/WorkshopAvailability"

import { lazy, useCallback, useEffect, useState, type ReactNode } from "react"
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom"
import { apiV1 } from "@/lib/api-base"
import { CareerFooter, PortalHeader, whatsappUrl } from "@/components/CareerPublicChrome"
import { fetchPublicOffer } from "@/hooks/usePublicOffer"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { fetchCatalogCourse, fetchCatalogProgram } from "@/lib/catalog-api"
import { programmeTruth } from "@/components/programme/programme-truth"
import { ProgrammeIcon } from "./ProgrammeIcon"

import { courseRedirectLocation } from "../../../server/src/lib/portal-info"
import type { Programme } from "../../../server/src/lib/programme-schema"
import "./FoundingLaunch.css"
import "./PublicCatalogue.css"

export const money = (amount:number) => "₹"+amount.toLocaleString("en-IN")
export function batchDate(item:Programme) {
  if(item.type==="campus_bootcamp")return "Dates arranged with your college"
  if(item.checkoutBatch)return "Starts "+new Date(item.checkoutBatch.startTime).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"})
  const date=item.next_batch_date
  if (!date) return "Ask about dates"
  const start=new Date(date+"T00:00:00Z")
  const format=(value:Date)=>value.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})
  if (item.tuition_slot==="workshop") {
    const end=new Date(start.getTime()+86400000)
    return (start.getUTCMonth()===end.getUTCMonth()?start.getUTCDate():format(start))+"–"+format(end)
  }
  return "Starts "+format(start)
}

export function schedule(item:Programme) {
  return item.checkoutBatch ? batchDate(item) : item.course?.mode ?? batchDate(item)
}

export function Curriculum({item}:{item:Programme}){
  return <div className="fl-faq pc-modules">{item.curriculum_modules.map((m,i)=><details key={i} open={i===0}>
        <summary><span className="portal-label">{m.period}</span>{m.title}</summary>
        <ul>{m.topics.map((topic,j)=><li key={j}>{topic}</li>)}</ul>
        <p><strong>Deliverable</strong> · {m.deliverable}</p>
      </details>)}</div>
}

export function PortalShell({children,campus=false,focused=false}:{children:ReactNode;campus?:boolean;focused?:boolean}) {
  const {search,hash}=useLocation()
  useEffect(()=>{
    if(focused&&!hash)window.scrollTo({top:0,left:0,behavior:"instant"})
  },[focused,search,hash])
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
  const list=apiV1().replace(/\/v1$/,"")+"/public/programmes"
  // These older previews also live in the course library. Check publication without a failing slug read.
  const preview=slug==="power-bi"||slug==="python-programming"
  const path=list+(slug?"/"+encodeURIComponent(slug):"")
  const [retry,setRetry]=useState(0)
  const [state,setState]=useState<CatalogueState>({path,items:[],status:"loading"})
  useEffect(()=>{
    let controller:AbortController
    const refresh=async()=>{
      controller?.abort()
      controller=new AbortController()
      const {signal}=controller
      try {
        const response=await fetch(preview?list:path,{signal,cache:"no-store"})
        if(response.status===404&&slug){
          if(!signal.aborted)setState({path,items:[],status:"missing"})
          return
        }
        if(!response.ok)throw Error()
        const {data}=await response.json()
        const items:Programme[]=preview?data.filter((row:Programme)=>row.slug===slug):slug?[data]:data
        if(!Array.isArray(items)||items.some(x=>x.status!=="published"||slug&&x.slug!==slug))throw Error()
        if(!signal.aborted)setState({path,items:items.map(publicProgramme),status:slug&&!items.length?"missing":"ready"})
      }catch{
        if(!signal.aborted)setState({path,items:[],status:"offline"})
      }
    }
    void refresh()
    const unsubscribe=subscribePublicCatalogueChanges(["courses"],refresh)
    const channel=typeof BroadcastChannel==="undefined"?null:new BroadcastChannel("skylent-catalogue")
    channel?.addEventListener("message",refresh)
    const timer=window.setInterval(()=>{if(!document.hidden)void refresh()},60000)
    return ()=>{unsubscribe();controller.abort();channel?.close();window.clearInterval(timer)}
  },[path,retry,slug,preview,list])
  const current=state.path===path?state:{items:[],status:"loading" as const}
  return {...current,reload:()=>setRetry(n=>n+1)}
}
export function CatalogueSkeleton({label="Loading programmes"}:{label?:string}) {
  return <div className="pc-skeleton" role="status" aria-label={label} aria-busy="true">
    <span/><span/><span/>
  </div>
}
export function Loading({catalogue}:{catalogue:ReturnType<typeof useProgrammes>}) {
  if(catalogue.status==="ready")return null
  if(catalogue.status==="missing")return (
    <section className="pc-heading">
      <div className="portal-width">
        <h1>Course not found</h1>
        <p>This course may have moved or may no longer be available.</p>
        <Link className="pc-link" to="/programmes">Browse all courses →</Link>
      </div>
    </section>
  )
  return <div className="portal-width pc-state" role="status">
    {catalogue.status==="loading"?<CatalogueSkeleton/>:
      <p>The catalogue is unavailable. <button onClick={catalogue.reload}>Try again</button></p>}
  </div>
}

const listings = {
  all:{label:"Programmes",route:"/programmes",intro:"Compare live and self-paced options. Only “Start now” offers go straight to checkout."},
  career_track:{label:"Career Tracks",route:"/tracks",intro:"Build in SkyLab and get senior pull request reviews. The full career track includes three mock interviews."},
  advanced_cert:{label:"Advanced Certifications",route:"/certifications",intro:"Explore specialist skills, assessment requirements and the projects you’ll complete to earn a certificate."},
  campus_bootcamp:{label:"Campus Bootcamps",route:"/colleges/bootcamps",intro:"Hands-on projects and assessment for your department."},
}
// Both storefronts display the published price and check the same eligibility as the detail page.
export function ProgrammeFacts({item,offer}:{item:Programme;offer:ReturnType<typeof useEnrolmentState>}){
  const {checking,retryOffer,checkout}=offer
  const campus=item.type==="campus_bootcamp"
  const format=modeOf(item)
  const state=campus?"College enquiry":item.course&&item.fee_inr===0?"Free access":
    checking?"Checking availability…":retryOffer?"Availability unconfirmed":checkout?"Start now":requestLabel(item)
  return <span className="programme-facts" data-programme={item.slug}>
    <span className="programme-mode">{format}</span> {item.duration_label} · {state}
  </span>
}

export function programmeHref(item:Programme){
  if(item.type==="campus_bootcamp")return "/colleges/bootcamps"
  return "/courses/"+item.slug
}

const categoryGroups:Record<string,string> = {
  "Data":"Data & AI", "Business":"Product", "Project delivery":"Career Tracks",
  "Career preparation":"Career Tracks",
}
function categoryOf(item:Programme) {
  return item.type==="career_track" ? "Career Tracks" : categoryGroups[item.category] ?? item.category
}
function requestLabel(item:Programme) {
  return modeOf(item)==="Self-paced" ? "Request access" : "Request a batch"
}
function modeOf(item:Programme) {
  return item.course?.mode ?? (item.type==="campus_bootcamp" ? "On campus" : "Live online")
}
function skillsOf(item:Programme) {
  if (item.tools_stack.length) return [...new Set(item.tools_stack)].slice(0,3)
  if (item.slug==="product-management") return ["User research","Prioritisation","Roadmaps"]
  if (item.slug==="data-analytics") return ["SQL","Excel","Power BI"]
  return item.curriculum_modules.slice(0,3).map(module=>module.title)
}

type OnAvailability=(id:string, open:boolean)=>void
export function ProgrammeCard({item,onAvailability}:{item:Programme;onAvailability?:OnAvailability}){
  const {pathname,search}=useLocation()
  const offer=useEnrolmentState(item)
  useEffect(()=>{
    if(!offer.checking)onAvailability?.(item.id,Boolean(offer.checkout))
  },[onAvailability,item,offer.checking,offer.checkout])
  const skills=skillsOf(item)
  return <article className="pc-card" id={"offer-"+item.slug} data-ready={Boolean(offer.checkout)}>
    <div>
      <div className="pc-offer">
        <span className="programme-meta"><ProgrammeIcon name={item.slug}/>{categoryOf(item)}{offer.checkout&&<strong>Start now</strong>}</span>
        <h3><Link to={programmeHref(item)} state={{fromCatalogue:pathname+search+"#offer-"+item.slug}}>{item.title}</Link></h3>
        <span className="programme-facts" data-programme={item.slug}>
          <span className="programme-mode">{modeOf(item)}</span> {item.duration_label}
        </span>
        <footer>
          {item.type==="campus_bootcamp"||item.fee_inr===0 ?
            <Link className="pc-action" to={programmeHref(item)}>{item.fee_inr?"College enquiry":"Free access"} →</Link> :
            <EnrolAction item={item} offer={offer} compact/>}
        </footer>
      </div>
      <CoursePhoto item={item} eager/>
      {skills.length>0 && <ul className="pc-skills" aria-label="Skills">{skills.map(skill=><li key={skill}>{skill}</li>)}</ul>}
      <p>{item.short_summary}</p>
    </div>
  </article>
}
export function Cards({items}:{items:Programme[]}) {
  // Wait for the first round of quotes before revealing cards. Never move an
  // actionable card under a pointer while a slower offer is still resolving.
  const [quotes,setQuotes]=useState(new Map<string,boolean>())
  const onAvailability=useCallback<OnAvailability>((id,open)=>{
    setQuotes(previous=>previous.get(id)===open?previous:new Map(previous).set(id,open))
  },[])
  const pending=items.some(item=>!quotes.has(item.id))
  const open=(item:Programme)=>Number(quotes.get(item.id)===true)
  const ordered=[...items].sort((a,b)=>open(b)-open(a))
  const {hash}=useLocation()
  const index=ordered.findIndex(item=>hash==="#offer-"+item.slug)
  useEffect(()=>{
    if(pending||index<0)return
    document.getElementById(hash.slice(1))?.scrollIntoView({block:"start",behavior:"instant"})
  },[hash,index,pending])
  return <>
    {pending&&<CatalogueSkeleton label="Checking programme availability"/>}
    <div className="pc-cards" hidden={pending} data-pair={items.length===2}>
      {ordered.map(item=><ProgrammeCard key={item.id} item={item} onAvailability={onAvailability}/>)}
    </div>
  </>
}

const upcomingTracks = [
  { title: "AI Growth & Digital Marketing", skills: "Performance Marketing · GA4 · Funnel Analytics · SkyAI", icon: "analytics-sql" },
  { title: "UI/UX & Product Design", skills: "Figma · Design Systems · Interactive Prototyping", icon: "product-management-foundations" },
  { title: "Cloud & DevOps Fundamentals", skills: "Linux · Docker · CI/CD · Production Deploy", icon: "ship" },
]

function UpcomingTracks({needle}:{needle:string}) {
  const matches=(track:typeof upcomingTracks[number])=>Number(searchKey(track.title+" "+track.skills).includes(needle))
  const sorted=[...upcomingTracks].sort((a,b)=>matches(b)-matches(a))
  return <section className="pc-waitlist" aria-labelledby="upcoming-tracks">
    <h2 id="upcoming-tracks">Upcoming Tracks · <em>Register Enrolment Interest</em></h2>
    <div className="pc-waitlist-grid">
      {sorted.map(({ title, skills, icon }) => (
        <article key={title}>
          <h3><ProgrammeIcon name={icon}/>{title}</h3>
          <p className="pc-waitlist-skills">{skills}</p>
          <a className="portal-button" target="_blank" rel="noopener noreferrer"
            href={whatsappUrl(`Hi Skylent, please register my enrolment interest for ${title}`)}
            aria-label={`Register Enrolment Interest for ${title} on WhatsApp`}>
            Register interest on WhatsApp ↗
          </a>
          <Callback interest={"Enrolment interest · "+title}/>
        </article>
      ))}
    </div>
  </section>
}

function searchKey(text:string){
  return text.normalize("NFKC").toLowerCase().replace(/[\s\p{Dash_Punctuation}]+/gu,"").replace(/generativeai/g,"genai")
}

function Listing({type}:{type:keyof typeof listings}){
  const catalogue=useProgrammes()
  const source=catalogue.items.filter(item=>type==="all"?item.type!=="campus_bootcamp":item.type===type)
  const [query,setQuery]=useSearchParams()
  const requestedCategory=query.get("category")??""
  const category=categoryGroups[requestedCategory]??requestedCategory
  const mode=query.get("mode")??""
  const audience=query.get("audience")??"",term=query.get("q")??""
  const filter=(name:string,value:string)=>{
    const next=new URLSearchParams(query)
    if(value)next.set(name,value);else next.delete(name)
    setQuery(next,{replace:true})
  }
  const needle=searchKey(term)
  const visible=source.filter(row=>(!category||categoryOf(row)===category)&&
    (!mode||modeOf(row)===mode)&&
    (!audience||row.audience.some(a=>a===audience))&&
    [row.title,row.slug,row.category,categoryOf(row),...skillsOf(row),...row.tools_stack,...row.target_roles].some(value=>searchKey(value).includes(needle)))
  const listing=listings[type]
  const [expanded,setExpanded]=useState(false)
  const hasFilters=Boolean(category||mode||audience)
  const emptyCert=type==="advanced_cert"&&catalogue.status==="ready"&&!source.length
  const categories=[...new Set(source.map(categoryOf))]
  const audiences=[...new Set(source.flatMap(p=>p.audience))]
  return <PortalShell>
    <section className="pc-heading stone"><div className="portal-width">
      <p className="portal-label">For Individuals / {listing.label}</p>
      <h1>{listing.label}</h1><p>{emptyCert?"Registration hasn’t opened. Get notified when the first certification is available.":listing.intro}</p>
    </div></section>
    <section className="pc-list"><div className="portal-width">
      {source.length>0&&(type!=="career_track"||source.length>2||hasFilters||term)&&<div className="pc-filters" data-expanded={expanded} data-modes={type==="all"}>
        <label>Find a programme<input type="search" value={term} onChange={e=>filter("q",e.target.value)} placeholder="Search by skill, tool or role"/></label>
        <button type="button" className="pc-filter-toggle" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
          {expanded?"Hide filters":hasFilters?"Edit filters":"Filters"}
        </button>
        <label>Category<select aria-label="Category" value={category} onChange={e=>filter("category",e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        {type==="all" && <label>Delivery Mode<select aria-label="Delivery Mode" value={mode} onChange={e=>filter("mode",e.target.value)}>
          <option value="">All</option><option>Live online</option><option>Self-paced</option>
        </select></label>}
        <label>Audience<select aria-label="Audience" value={audience} onChange={e=>filter("audience",e.target.value)}><option value="">All learners</option>{audiences.map(a=><option key={a}>{a}</option>)}</select></label>
      </div>}
      <Loading catalogue={catalogue}/>
      {catalogue.status==="ready"&&(type==="advanced_cert"&&!source.length?
        <div className="pc-cert-empty">
          <div>
            <p className="portal-label">Certification updates</p>
            <h2>No certifications are open yet.</h2>
            <p>Ask us to let you know when the next certification opens, or explore our current courses.</p>
          </div>
          <div className="pc-cert-actions">
            <a className="portal-button" target="_blank" rel="noopener noreferrer"
              href={whatsappUrl("Hi Skylent, please notify me when Advanced Certifications open.")}>Get updates on WhatsApp ↗</a>
            <Link className="pc-link" to="/programmes">Explore courses →</Link>
          </div>
        </div>:<>
        <p role="status">{visible.length} published {visible.length===1?"programme":"programmes"}</p>
        {audience&&visible.length>0&&<p className="pc-audience">
          {visible.length===source.length?"All listed programmes welcome this audience. ":""}
          {audience==="Working Pro"?"Compare live session times with self-paced options that fit around work.":audience==="Graduate"?"Compare the projects you can show in interviews.":"Check the tools and prerequisites before choosing a course."}
        </p>}
        {!visible.length&&source.length>0&&<button type="button" className="pc-link" onClick={()=>setQuery({})}>Clear filters</button>}
        {!visible.length&&type==="all"&&<UpcomingTracks needle={needle}/>}
        {!visible.length&&<div className="pc-request">
          <h3>Can’t find your topic? Request a callback.</h3>
          <VisitorEnquiry key={term} interest={term.trim()||listing.label} campus={type==="campus_bootcamp"}/>
        </div>}
        {visible.length?<Cards items={visible}/>:source.length?null:
          <p>No published {listing.label.toLowerCase()} yet. <a className="pc-link" href={whatsappUrl("Please let me know when "+listing.label+" open.")}>Ask about availability →</a></p>}
        {type==="all"&&visible.length>0&&<UpcomingTracks needle={needle}/>}
      </>)}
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
  async function read(path:string) {
    const response=await fetch(apiV1()+path,{signal,cache:"no-store"})
    if(!response.ok)throw Error("Enrolment unavailable")
    return (await response.json()).data
  }
  if(item.checkoutBatch){
    const {batchId,courseId,courseSlug,startTime,endTime}=item.checkoutBatch
    if(courseSlug!==item.slug||courseId!==item.id)return false
    const q=await read("/payments/offer?"+new URLSearchParams({targetKind:"batch",targetSlug:courseSlug,courseId,batchId,availability:"1"}))
    return q?.price===fee && q.batch?.courseSlug===courseSlug && q.batch.courseId===courseId &&
      q.batch.batchId===batchId && q.batch.startTime===startTime && q.batch.endTime===endTime
  }
  if (!kind || !slug) return false
  if (item.course && !/live/i.test(item.course.mode)) {
    if (kind !== "course" || slug !== item.slug) return false
    const quote = await fetchPublicOffer(kind, slug, signal)
    if (quote.status === "unavailable") throw Error("Course offer unavailable")
    return quote.status === "open" && quote.price === fee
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

// Keep pending quotes separate from closed offers. Bind results
// to the exact catalogue response so a stale offer cannot enable another course.
export function useEnrolmentState(item: Programme) {
  const { checkout_kind: kind, checkout_slug: slug, checkoutBatch: batch } = item
  const [result, setResult] = useState<{ item: Programme; state: "open" | "closed" | "failed" }>()
  const [attempt, setAttempt] = useState(0)
  const enabled = Boolean(batch || (kind && slug))
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
    confirmedTarget(item, signal).then(
      open => {
        if (!controller.signal.aborted) setResult({ item, state: open ? "open" : "closed" })
      },
      () => {
        if (!controller.signal.aborted) setResult({ item, state: "failed" })
      },
    )
    return () => controller.abort()
  }, [item, enabled, attempt])

  // useProgrammes refreshes the item on focus, publication changes and polling.
  const state = !enabled ? "closed" : result?.item === item ? result.state : "checking"
  let checkout: string | null = null
  if (state === "open") {
    if (batch) checkout = "/checkout?" + new URLSearchParams({ kind: "batch", slug: item.slug, courseId: item.id, batchId: batch.batchId })
    else if (kind && slug) checkout = "/checkout?" + new URLSearchParams({ kind, slug })
  }
  function retry() {
    setResult(undefined)
    setAttempt(value => value + 1)
  }
  return { checkout, checking: state === "checking", retryOffer: state === "failed" ? retry : undefined }
}

// Use the same checked offer for the availability badge and the action.
export function EnrolAction({item,offer,compact=false}:{
  item:Programme; offer:ReturnType<typeof useEnrolmentState>; compact?:boolean
}){
  const [request,setRequest]=useState(false)
  const {checkout,checking,retryOffer}=offer
  const style=compact?"pc-action":"portal-button"
  return <>
    {compact&&<strong>{money(item.fee_inr)}</strong>}
    {checkout ? <Link className={style} data-track-enrol to={checkout}>
      <span className="pc-availability" data-open="true">Enrol Now</span>{!compact&&" · "+money(item.fee_inr)} →
    </Link> : checking ? <button className={style} disabled>Checking availability…</button> :
      retryOffer ? <button className={style} onClick={retryOffer}>Check availability again</button> :
      <button type="button" className={style} data-track-enrol onClick={()=>setRequest(true)}>
        <span className="pc-availability">{requestLabel(item)}</span> →
      </button>}
    {request&&createPortal(<div className="fl portal">
      <Dialog enquiry title={item.title} close={()=>setRequest(false)}>
        <p>{money(item.fee_inr)} · {schedule(item)} · {item.duration_label}</p>
        <VisitorEnquiry intent={modeOf(item)==="Self-paced"?"access":"enrolment"} interest={item.title}/>
      </Dialog>
    </div>,document.body)}
  </>
}

function Detail({item}:{item:Programme}){
  const enrolment = useEnrolmentState(item)
  useEffect(()=>{
    document.title=item.title+" · Skylent"
    const image=new URL(cover(item),"https://skylent.live").href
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
  return <CourseOverview item={item} {...enrolment} date={batchDate(item)} fee={money(item.fee_inr)}/>
}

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
  const {search,hash}=useLocation()
  // Prefer the published self-paced programme. Keep the historical sprint fallback if withdrawn.
  if(catalogue.status==="missing" && slug==="data-analytics")return <Navigate replace to={{pathname:"/courses/analytics-sql",search,hash}}/>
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
function FocusedTrack({slug}:{slug:string}){
  const catalogue=useProgrammes(slug)
  const item=catalogue.items[0]
  useEffect(()=>{if(item)document.title=item.title+" · Skylent"},[item])
  return <PortalShell>{catalogue.status==="missing"?<section className="pc-heading"><div className="portal-width"><h1>Course unavailable</h1><p>This specialization is not currently published.</p></div></section>:<Loading catalogue={catalogue}/>}
    {item?.type==="skill_course"&&<Detail key={item.id+item.revision} item={item}/>}
  </PortalShell>
}

export default function PublicCatalogue(){
  const {slug}=useParams()
  const {pathname,search,hash,state}=useLocation()
  if(pathname.replace(/\/$/,"")==="/programmes"){
    const alias=new URLSearchParams(search).get("track")??""
    if(!alias)return <Listing type="all"/>
    const selected=Object.prototype.hasOwnProperty.call(TRACK_SLUGS,alias)?TRACK_SLUGS[alias as keyof typeof TRACK_SLUGS]:null
    return selected?<FocusedTrack key={selected} slug={selected}/>:<PortalShell><section className="pc-heading"><div className="portal-width"><h1>Specialization unavailable</h1><p>This track link is not recognized.</p></div></section></PortalShell>
  }
  const redirect = courseRedirectLocation(pathname)
  if (redirect) return <Navigate replace state={state} to={{pathname:redirect,search,hash}}/>
  if(slug==="weekend-workshop" || slug==="builder-sprint"){
    const query=new URLSearchParams(search)
    if(slug==="builder-sprint")query.set("track","deployment")
    else query.delete("track")
    return <Navigate replace state={state} to={{pathname:"/sprint",search:query.toString(),hash}}/>
  }
  if(slug)return <ProgrammeDetail slug={slug}/>
  const route=pathname.replace(/\/$/,"")
  return <Listing type={route==="/tracks"?"career_track":"advanced_cert"}/>
}
