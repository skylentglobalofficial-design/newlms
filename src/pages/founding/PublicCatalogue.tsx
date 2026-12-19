import { programmePublicSlugs } from "@/lib/learner-discovery"
import { publicProgramme } from "../../../server/src/lib/launch-programmes"
import {subscribePublicCatalogueChanges} from "@/lib/catalogue-updates"
import { programmeTools, weeklyTools } from "./programme-tools"
import { CourseOverview } from "./CourseOverview"
import { otherProgrammes } from "./course-detail-data"
import { withCatalogueFallbacks } from "@/lib/programme-fallbacks"
import { CoursePhoto, cover } from "./CourseMedia"
import { Callback, VisitorEnquiry } from "@/components/VisitorEnquiry"
import { WorkshopAvailability } from "@/components/WorkshopAvailability"

import { lazy, useEffect, useRef, useState, type ReactNode } from "react"
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom"
import { apiV1 } from "@/lib/api-base"
import { CareerFooter, PortalHeader, whatsappUrl } from "@/components/CareerPublicChrome"
import { fetchPublicOffer } from "@/hooks/usePublicOffer"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { fetchCatalogCourse, fetchCatalogProgram } from "@/lib/catalog-api"
import { programmeTruth } from "@/components/programme/programme-truth"
import { ProgrammeIcon } from "./ProgrammeIcon"
import { audienceLabels, recommendedAudiences } from "./programme-audiences"
import { Dialog } from "./PortalPreviews"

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
  const preview=slug==="power-bi"||slug==="python-programming"||programmePublicSlugs.has(slug ?? "")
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
        const fallback = slug && programmePublicSlugs.get(slug)
        const target = preview && fallback && !data.some((row:Programme) => row.slug === slug)
          ? fallback : slug
        const items:Programme[]=preview?data.filter((row:Programme)=>row.slug===target):slug?[data]:data
        if(!Array.isArray(items)||items.some(x=>x.status!=="published"||target&&x.slug!==target))throw Error()
        if(!signal.aborted)setState({path,items:items.map(row=>withCatalogueFallbacks(publicProgramme(row))),status:slug&&!items.length?"missing":"ready"})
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
  all:{label:"Programmes",route:"/programmes",intro:"Compare live and self-paced options."},
  career_track:{label:"Career Tracks",route:"/tracks",intro:"Build in SkyLab and get structured mentor reviews. The full career track includes three mock interviews."},
  advanced_cert:{label:"Advanced Certifications",route:"/certifications",intro:"Explore specialist skills, assessment requirements and the projects you’ll complete to earn a certificate."},
  campus_bootcamp:{label:"Campus Bootcamps",route:"/colleges/bootcamps",intro:"Hands-on projects and assessment for your department."},
}
export function programmeHref(item:Programme){
  return "/programmes/"+item.slug
}

const categoryGroups:Record<string,string> = {
  "Data":"Data & AI", "Business":"Product", "Project delivery":"Career Tracks",
  "Career preparation":"Career Tracks",
}
const publicProgrammeCategories = new Set(["Data & AI", "Full Stack", "Product", "Career Tracks"])
function categoryOf(item:Programme) {
  return item.type==="career_track" ? "Career Tracks" : categoryGroups[item.category] ?? item.category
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

const programmeScope = new Map([
  ["product-management", "Full track from research to product specs"],
  ["product-management-foundations", "Live sprint on product fundamentals"],
  ["data-analytics", "Full track across Excel, SQL and Power BI"],
  ["analytics-sql", "Live sprint on SQL and reporting"],
])

export function ProgrammeCard({item}:{item:Programme}){
  const {pathname,search}=useLocation()
  const {checkout, checking, retryOffer}=useEnrolmentState(item)
  const [request,setRequest]=useState(false)
  const requestTrigger=useRef<HTMLButtonElement>(null)
  const skills=skillsOf(item)
  const scope=pathname.replace(/\/$/,"")==="/programmes" && programmeScope.get(item.slug)
  const origin=pathname==="/"?undefined:{fromCatalogue:pathname+search+"#offer-"+item.slug}
  const href=programmeHref(item)
  const campus=item.type==="campus_bootcamp"
  const free=Boolean(item.course && item.fee_inr===0)
  const waitlist=!campus && !free && !checking && !retryOffer && !checkout
  const status=campus?"By arrangement":free?"Free course":checking?"Checking availability…"
    :retryOffer?"Availability unconfirmed":checkout?"Open for enrolment":"Enrolment closed"
  const primary=campus?"Campus enquiry":free?"Start free course":checking?"Checking availability…"
    :retryOffer?"Check availability":checkout?"Enrol Now":"Join Waitlist"
  const actionLabel=primary+" · "+item.title
  const actionClass="portal-button pc-primary"
  return <article className="pc-card" id={"offer-"+item.slug}>
    <CoursePhoto item={item} eager/>
    <div>
      <span className="programme-facts" data-programme={item.slug}>
        <span className="programme-mode">{modeOf(item)}</span> · {item.duration_label}
      </span>
      <h3>{item.title}</h3>
      {scope && <span className="pc-scope">{scope}</span>}
      <p className="pc-outcome"><strong>What you’ll build</strong>{item.capstone_project.title}</p>
      {skills.length>0 && <ul className="pc-skills" aria-label="Skills">{skills.map(skill=><li key={skill}>{skill}</li>)}</ul>}
      <footer className="pc-card-footer">
        <div className="pc-card-price">
          <span>Fee <strong>{item.fee_inr ? money(item.fee_inr) : "Free"}</strong></span>
          <span className="pc-availability" data-open={Boolean(checkout)}>{status}</span>
        </div>
        {campus || free || checkout
          ? <Link className={actionClass} to={campus?"/colleges/contact?intent=bootcamp":checkout??href} state={free?origin:undefined} aria-label={actionLabel}>{primary}</Link>
          : <button ref={requestTrigger} type="button" className={actionClass} disabled={checking} aria-label={actionLabel}
              aria-haspopup={waitlist?"dialog":undefined} onClick={retryOffer??(()=>setRequest(true))}>{primary}</button>}
        <Link className="pc-action" to={href} state={origin} aria-label={"See what you’ll build · "+item.title}>See what you’ll build →</Link>
      </footer>
    </div>
    {request && <Dialog enquiry title={"Join Waitlist · "+item.title} close={()=>{
      setRequest(false)
      requestAnimationFrame(()=>requestTrigger.current?.focus())
    }}>
      <VisitorEnquiry interest={item.title} intent={item.course && !/live/i.test(item.course.mode)?"access":"enrolment"}/>
    </Dialog>}
  </article>
}

export function Cards({items}:{items:Programme[]}) {
  const ordered=[...items].sort((a,b)=>Number(b.slug==="product-management")-Number(a.slug==="product-management"))
  const {hash}=useLocation()
  const index=ordered.findIndex(item=>hash==="#offer-"+item.slug)
  useEffect(()=>{
    const list=hash==="#courses"||hash==="#programmes"
    if(!list&&index<0)return
    document.getElementById(hash.slice(1))?.scrollIntoView({block:"start",behavior:"instant"})
  },[hash,index])
  return <div className="pc-cards" data-pair={items.length===2}>
    {ordered.map(item=><ProgrammeCard key={item.id} item={item}/>)}
  </div>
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

function FeeComparison({items}: {items: Programme[]}) {
  const groups = [
    ["Workshop", items.filter(item => item.tuition_slot === "workshop")],
    ["Live", items.filter(item => item.tuition_slot === "builder")],
    ["Self-paced", items.filter(item => modeOf(item) === "Self-paced")],
    ["Career Track", items.filter(item => item.tuition_slot === "full")],
  ] as const
  return <ul className="pc-fees" aria-label="Compare programme fees">
    {groups.map(([label, rows]) => {
      const fees = [...new Set(rows.map(item => item.fee_inr))].sort((a, b) => a - b)
      return fees.length ? <li key={label}>{label} <strong>{fees.map(money).join(" / ")}</strong></li> : null
    })}
  </ul>
}

function Listing({type}:{type:keyof typeof listings}){
  const catalogue=useProgrammes()
  const source=catalogue.items.filter(item=>type==="all"?item.type!=="campus_bootcamp":item.type===type)
  const [query,setQuery]=useSearchParams()
  const requestedCategory=query.get("category")??""
  const category=categoryGroups[requestedCategory]??requestedCategory
  const mode=query.get("mode")??""
  const audiences=[...new Set(source.flatMap(item=>item.audience))]
  const audience=audiences.find(value=>value===query.get("audience"))
  const term=query.get("q")??""
  const resetFilters=()=>{
    const next=new URLSearchParams(query)
    for(const key of ["category","mode","audience","q"]) next.delete(key)
    setQuery(next,{replace:true})
  }
  const filter=(name:string,value:string)=>{
    const next=new URLSearchParams(query)
    if(value)next.set(name,value);else next.delete(name)
    setQuery(next,{replace:true})
  }
  const needle=searchKey(term)
  const visible=source.filter(row=>(!category||categoryOf(row)===category)&&
    (!mode||modeOf(row)===mode)&&
    (!audience||recommendedAudiences(row).includes(audience))&&
    [row.title,row.slug,row.category,categoryOf(row),...skillsOf(row),...programmeTools(row),...(weeklyTools[row.slug] ?? []),...row.target_roles,
      row.short_summary,...row.key_outcomes,row.capstone_project.title,row.capstone_project.description,
      ...row.curriculum_modules.flatMap(module=>[module.title,...module.topics,module.deliverable]),
    ].some(value=>searchKey(value).includes(needle)))
  const listing=listings[type]
  const [expanded,setExpanded]=useState(false)
  const hasFilters=Boolean(category||mode||audience)
  const emptyCert=type==="advanced_cert"&&catalogue.status==="ready"&&!source.length
  const categories=[...new Set(source.map(categoryOf).filter(category=>publicProgrammeCategories.has(category)))]
  const campus=type==="all" && audience==="College Student" && catalogue.items.some(item=>item.type==="campus_bootcamp")
  return <PortalShell>
    <section id="programmes" className="pc-heading stone"><div className="portal-width pc-intro">
      <div>
        {type!=="all"&&<p className="portal-label">For Individuals / {listing.label}</p>}
        <h1>{listing.label}</h1><p>{emptyCert?"Registration hasn’t opened. Get notified when the first certification is available.":listing.intro}</p>
      </div>
      {type==="all"&&<Link className="pc-workspace" to="/skylab">
        <ProgrammeIcon name="workspace"/>
        <span><strong>Inside SkyLab</strong>Run SQL in your browser and see a project review.</span>
        <span aria-hidden="true">→</span>
      </Link>}
    </div></section>
    <section id="courses" className="pc-list"><div className="portal-width">
      {type==="all" && source.length>0 && <FeeComparison items={source}/>}
      {source.length>0&&(type!=="career_track"||source.length>2||hasFilters||term)&&<div className="pc-filters" data-expanded={expanded} data-modes={type==="all"}>
        <label>Find a programme<input type="search" value={term} onChange={e=>filter("q",e.target.value)} placeholder="Search by skill, tool or role"/></label>
        <button type="button" className="pc-filter-toggle" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
          {expanded?"Hide filters":hasFilters?"Edit filters":"Filters"}
        </button>
        <label>Category<select aria-label="Category" value={category} onChange={e=>filter("category",e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        {type==="all" && <label>Delivery Mode<select aria-label="Delivery Mode" value={mode} onChange={e=>filter("mode",e.target.value)}>
          <option value="">All</option><option>Live online</option><option>Self-paced</option>
        </select></label>}
        <label>Audience<select aria-label="Audience" value={audience??""} onChange={e=>filter("audience",e.target.value)}><option value="">All learners</option>{audiences.map(a=><option key={a}>{a}</option>)}</select></label>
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
        <div className="pc-results">
          <p role="status">{audience
            ? `Showing ${visible.length} recommended ${visible.length===1?"programme":"programmes"} for ${audienceLabels[audience]}`
            : `${visible.length} published ${visible.length===1?"programme":"programmes"}`}</p>
          {(hasFilters||term)&&visible.length>0&&<button type="button" className="pc-link" onClick={resetFilters}>
            {audience ? `Show all ${source.length} ${source.length===1?"programme":"programmes"}` : "Clear filters"}
          </button>}
        </div>
        {campus&&visible.length>0&&<Link className="pc-link pc-campus" to="/colleges/bootcamps">Looking for an on-campus bootcamp? →</Link>}
        {!visible.length&&source.length>0&&<div className="pc-empty">
          <h2>No programmes match your filters</h2>
          <p>Try a different skill or clear your search and filters.</p>
          <button type="button" className="portal-button" onClick={resetFilters}>Reset filters</button>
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

function Detail({item}:{item:Programme}){
  const enrolment = useEnrolmentState(item)
  const catalogue = useProgrammes()
  useEffect(()=>{
    document.title=item.title+" · Skylent"
    const image=new URL(cover(item),"https://skylent.live").href
    const fields:Record<string,string>={"og:title":document.title,"twitter:title":document.title,description:item.short_summary,"og:description":item.short_summary,"twitter:description":item.short_summary,"og:image":image,"og:image:alt":item.title,"twitter:image":image,"og:url":"https://skylent.live/programmes/"+item.slug}
    const restore=Object.entries(fields).map(([key,value])=>{
      const tag=document.querySelector<HTMLMetaElement>('meta[name="'+key+'"],meta[property="'+key+'"]')
      if(!tag)return ()=>{}
      const before=tag.content
      tag.content=value
      return ()=>{tag.content=before}
    })
    return ()=>restore.forEach(reset=>reset())
  },[item])
  return <CourseOverview item={item} {...enrolment} date={batchDate(item)} fee={money(item.fee_inr)} others={catalogue.status==="ready"?otherProgrammes(catalogue.items,item.slug):[]}/>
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
  if(catalogue.status==="missing" && slug==="data-analytics")return <Navigate replace to={{pathname:"/programmes/analytics-sql",search,hash}}/>
  if(catalogue.status==="missing")return <PreviousCourse slug={slug} catalogue={catalogue}/>
  const item=catalogue.items[0]
  if(item && item.slug!==slug)return <Navigate replace to={{pathname:"/programmes/"+item.slug,search,hash}}/>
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
export default function PublicCatalogue(){
  const {slug}=useParams()
  const {pathname,search,hash,state}=useLocation()
  if(pathname.replace(/\/$/,"")==="/programmes"){
    const alias=new URLSearchParams(search).get("track")??""
    if(!alias)return <Listing type="all"/>
    const selected=Object.prototype.hasOwnProperty.call(TRACK_SLUGS,alias)?TRACK_SLUGS[alias as keyof typeof TRACK_SLUGS]:null
    const query=new URLSearchParams(search)
    query.delete("track")
    return selected?<Navigate replace to={{pathname:"/programmes/"+selected,search:query.toString(),hash}}/>:<PortalShell><section className="pc-heading"><div className="portal-width"><h1>Specialization unavailable</h1><p>This track link is not recognized.</p></div></section></PortalShell>
  }
  const redirect = courseRedirectLocation(pathname)
  if (redirect) return <Navigate replace state={state} to={{pathname:redirect,search,hash}}/>
  if(slug)return <ProgrammeDetail slug={slug}/>
  const route=pathname.replace(/\/$/,"")
  return <Listing type={route==="/tracks"?"career_track":"advanced_cert"}/>
}
