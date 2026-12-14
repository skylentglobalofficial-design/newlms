import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { CareerHeader, CareerFooter, whatsappUrl, PortalHeader, CONTACT, CAMPUS_PROPOSAL, FOUNDER_WHATSAPP } from "@/components/CareerPublicChrome"
import { useSiteContent } from "@/hooks/useSiteContent"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { catalogueCardRows, orderCatalogueRows, type CatalogueCardRow } from "@/components/programme/catalogue-presentation"
import { WEEKEND_WORKSHOP, MODULES, type StudioModule, CAREER_TIERS, pathwayFor, matchesCareerTier, hasWeekendLiveFormat, type CareerPathway, type CareerTier } from "@/components/programme/career-marketing"
import CatalogueDetailPanel from "@/components/programme/CatalogueDetailPanel"
import type { CatalogueSelection } from "@/lib/learner-discovery"
import { apiV1 } from "@/lib/api-base"
import { Dialog, Tabs, Walkthrough, SkyLab, Report } from "./PortalPreviews"
import { useCatalogueOffers } from "@/hooks/usePublicOffer"
import { useAuth } from "@/context/AuthContext"
import { startPayuCheckout } from "@/lib/payu-checkout"
import { TermsConsent } from "@/components/legal/TermsConsent"
import { enquiryErrorMessage, sendEnquiry } from "@/lib/skylent-api"
import { FOUNDING_OFFERS, foundingOfferForKey, type FoundingOffer } from "../../../server/src/lib/founding-offers"
import { FOUNDING_QUESTIONS as questions, FOUNDING_DIAGNOSTIC_VERSION } from "../../../server/src/lib/founding-diagnostic"
import "./FoundingLaunch.css"

const money=(amount:number)=>"₹"+amount.toLocaleString("en-IN")
const workshopFee=money(WEEKEND_WORKSHOP.fee)
const arrow=<span aria-hidden="true">→</span>
function Action({to,children,secondary=false}:{to:string;children:ReactNode;secondary?:boolean}){return <Link className={"fl-button"+(secondary?" fl-secondary":"")} to={to}>{children}</Link>}
function WhatsApp({message,children="WhatsApp enquiry"}:{message:string;children?:ReactNode}){return <a className="fl-button fl-secondary" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">{children} {arrow}</a>}
function Shell({children}:{children:ReactNode}){const location=useLocation();useEffect(()=>{const id=location.hash.slice(1);const target=id?document.getElementById(id==="courses"?"programmes":id):null;const frame=requestAnimationFrame(()=>target?target.scrollIntoView({block:"start"}):window.scrollTo({top:0,behavior:"instant"}));return()=>cancelAnimationFrame(frame)},[location.pathname,location.hash]);return <div className="fl"><a href="#main-content" className="fl-skip">Skip to content</a><CareerHeader/><main id="main-content" tabIndex={-1}>{children}</main><CareerFooter/></div>}

function OfferIcon({ type }: { type:"diagnostic"|"applied"|"deployment" }) {
  return <svg viewBox="0 0 96 76" width="96" height="76" fill="none" aria-hidden="true">
    {type==="diagnostic"?<>
      <rect x="13" y="8" width="70" height="60" rx="7" fill="#fff" stroke="#b9a9d0"/><path d="M25 23h43M25 34h31M25 45h39" stroke="#b9a9d0" strokeWidth="3" strokeLinecap="round"/><circle cx="69" cy="52" r="13" fill="#665286"/><path d="m63 52 4 4 7-9" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    </>:type==="applied"?<>
      <rect x="12" y="11" width="72" height="54" rx="7" fill="#fff" stroke="#b9a9d0"/><path d="M12 24h72" stroke="#b9a9d0"/><circle cx="20" cy="17" r="2" fill="#665286"/><rect x="23" y="43" width="10" height="13" rx="2" fill="#c9bbdf"/><rect x="39" y="34" width="10" height="22" rx="2" fill="#a792c2"/><rect x="55" y="29" width="10" height="27" rx="2" fill="#665286"/>
    </>:<>
      <rect x="10" y="11" width="45" height="55" rx="6" fill="#fff" stroke="#b9a9d0"/><path d="M20 24h25M20 35h25M20 46h17" stroke="#b9a9d0" strokeWidth="3" strokeLinecap="round"/><path d="M56 39h13" stroke="#665286" strokeWidth="2"/><rect x="68" y="24" width="21" height="31" rx="5" fill="#665286"/><path d="m73 39 4 4 7-9" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </>}
  </svg>
}
type Audience="all"|"grad"|"working"
type CareerBatch={slug:string;status:string;eventType:string;hostName:string|null;startTime:string;endTime:string;isOnline:boolean;capacity:number|null;spotsRemaining:number|null;courseSlug:string|null;programSlug:string|null}
const checkoutPath=(row:CatalogueCardRow)=>"/checkout?"+new URLSearchParams({kind:row.selection.kind,slug:row.slug}).toString()
const enquirePath=(path:CareerPathway,tier:CareerTier)=>whatsappUrl("Hello Skylent, please notify me when "+path.title+" — "+tier.label+" ("+money(tier.price)+") is confirmed.")
function useCareerCatalogue(){
  const {content}=useSiteContent()
  const courses=useCatalogCourses(),programmes=useCatalogPrograms()
  const loading=courses.loading||programmes.loading
  const confirmed=!loading&&!courses.offline&&!programmes.offline
  const rows=orderCatalogueRows(catalogueCardRows(programmes.data??[],courses.data??[]),content.cataloguePresentation.featuredKeys).filter(row=>pathwayFor(row))
  const offers=useCatalogueOffers(rows,confirmed)
  const [schedule,setSchedule]=useState<CareerBatch[]>([])
  useEffect(()=>{const controller=new AbortController();async function load(){try{const res=await fetch(apiV1()+"/events?status=PUBLISHED&upcoming=true&limit=100",{signal:controller.signal,cache:"no-store"});if(!res.ok)throw Error("Schedule unavailable");const payload=await res.json();if(!controller.signal.aborted)setSchedule(Array.isArray(payload.data)?payload.data:[])}catch{if(!controller.signal.aborted)setSchedule([])}}void load();return()=>controller.abort()},[])
  function getPlan(path:CareerPathway,tier:CareerTier,audience:Audience){
    const candidates=confirmed?rows.filter(row=>pathwayFor(row)?.key===path.key):[]
    const matches=candidates.filter(row=>row.open&&matchesCareerTier(row,tier)&&(audience!=="working"||hasWeekendLiveFormat(row)))
    function batchFor(row:CatalogueCardRow){return schedule.filter(event=>event.status==="PUBLISHED"&&event.eventType==="WORKSHOP"&&event.isOnline&&typeof event.hostName==="string"&&event.hostName.trim()&&event.capacity!==null&&event.spotsRemaining!==null&&event.spotsRemaining>0&&Date.parse(event.startTime)>Date.now()&&Date.parse(event.endTime)>Date.parse(event.startTime)&&(row.selection.kind==="course"?event.courseSlug===row.slug:event.programSlug===row.slug)).sort((a,b)=>Date.parse(a.startTime)-Date.parse(b.startTime))[0]}
    const eligible=matches.find(row=>{const quote=offers.get(row);return quote.status==="open"&&quote.price===tier.price&&Boolean(batchFor(row))})
    const row=eligible??matches[0]??candidates.find(row=>row.open)??candidates[0]
    return {row,eligible,batch:eligible?batchFor(eligible):undefined}
  }
  return {loading,confirmed,getPlan,retry:()=>{void courses.reload();void programmes.reload();offers.retry()}}
}
type CareerCatalogue=ReturnType<typeof useCareerCatalogue>
function approvedVideo(value:unknown):string|null{
  if(typeof value!=="string"||!value.trim())return null
  const url=value.trim()
  try{const parsed=new URL(url,window.location.origin);if((parsed.protocol==="https:"||parsed.origin===window.location.origin)&&!parsed.username&&!parsed.password&&/\.(mp4|webm)$/i.test(parsed.pathname)&&!url.startsWith("//"))return parsed.href}catch{}
  return null
}
function PlanAction({path,tier,plan}:{path:CareerPathway;tier:CareerTier;plan:ReturnType<CareerCatalogue["getPlan"]>}){
  return plan.eligible?<Action to={checkoutPath(plan.eligible)}>Enrol {arrow}</Action>:<a className="fl-button fl-secondary" href={enquirePath(path,tier)} target="_blank" rel="noopener noreferrer">Notify me {arrow}</a>
}
const PROPOSED_WORKSHOP_DATES="26–27 Dec 2026"
const PROPOSED_DEPLOYMENT_START="3 Jan 2027"
function VideoTestimonials(){
  const {content,source,unavailable}=useSiteContent()
  const [failed,setFailed]=useState<string[]>([])
  if(import.meta.env.VITE_SKYLENT_VIDEO_TESTIMONIALS!=="1"||source!=="published"||unavailable)return null
  const entries=content.testimonials.entries.flatMap(entry=>{const video=approvedVideo(entry.sourceUrl);return entry.published&&entry.consentConfirmed&&video&&!failed.includes(entry.id)?[{entry,video}]:[]})
  if(!entries.length)return null
  return <div className="fl-video-stories" id="video-testimonials"><h3>Learner video stories</h3><div>{entries.map(({entry,video})=><article key={entry.id}><video src={video} controls playsInline preload="metadata" onError={()=>setFailed(previous=>[...previous,entry.id])}/><strong>{entry.name}</strong><p>{entry.course}</p></article>)}</div></div>
}
// Only explicitly published, named profiles are eligible for the trust section.
function linkedInProfile(href?:string) {
  try {
    const url=new URL(href??"")
    return url.protocol==="https:" && ["linkedin.com","www.linkedin.com"].includes(url.hostname) && /^\/in\/[^/]+\/?$/.test(url.pathname) && !url.username && !url.password ? url.href : null
  } catch { return null }
}
function TrustPortrait({image,name,className,monogram}:{image:{src:string;alt:string}|null|undefined;name:string;className:string;monogram?:string}) {
  const [failedSrc,setFailedSrc]=useState<string|null>(null)
  const parts=name.trim().split(/\s+/);const initials=((parts[0]?.[0]??"")+(parts.length>1?parts[parts.length-1][0]:"")).toUpperCase()
  return image && failedSrc!==image.src
    ? <img className={className} src={image.src} alt={image.alt} loading="lazy" decoding="async" width={88} height={88} onError={()=>setFailedSrc(image.src)}/>
    : <span className={className+" fl-person-initials"} aria-hidden="true">{monogram??initials}</span>
}
function Trust() {
  const {content,source,unavailable}=useSiteContent()
  const published=source==="published"&&!unavailable
  const cards=published?content.mentors.cards:[]
  const founder=cards.find(card=>card.id==="founder-tarini"&&card.name==="Tarini Prasad Tripathy")
  const founderLinkedIn=linkedInProfile(founder?.link?.href)
  const mentors=content.sections.mentors.visible?cards.filter(card=>card.id.startsWith("industry-mentor-")&&card.image&&card.role.trim()&&card.bio.trim()).slice(0,3):[]
  return <section id="trust" className="stone"><div className="portal-width portal-split">
    <div><p className="portal-label">06 / Founder’s note</p>
      <h2>Show how you <em>got there.</em></h2>
      <p>When you present a project, show the question you started with, the choices you made and what changed after review. That’s the habit we want you to build at Skylent.</p>
      <article className="fl-founder-card">
        <TrustPortrait image={founder?.image} name="Tarini Prasad Tripathy" className="fl-founder-photo" monogram="TP"/>
        <div><h3>Tarini Prasad Tripathy</h3>
          <p className="fl-founder-role">Founder &amp; MD · Skylent Global Private Limited</p><p>{CONTACT.address}</p>
          {founderLinkedIn&&<a className="fl-text-link fl-founder-link" href={founderLinkedIn} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}
        </div>
      </article>
      <Link id="campus-link" className="fl-text-link" to="/colleges">Explore the college bootcamp {arrow}</Link>
    </div><div className="fl-faq"><h3>Learner FAQs</h3>{([
    ["Can beginners join?","Yes. Try the two-minute check above or start with the workshop. The full diagnostic gives feedback across 12 practice questions."],
    ["When are the live sessions?","The workshop runs on Saturday and Sunday, 26–27 Dec 2026. Look for the confirmed session times in IST on the batch page before paying."],
    ["How can I reach learner support?",<a href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp +91 {CONTACT.phone} for help choosing a module or checking a batch.</a>],
    ["How do I request a refund?","All paid seats carry a 24-hour full refund guarantee. Email support@skylent.live within 24 hours of Session 1 with your payment reference."],
    ["What career support is included?","The 12-week track includes three mock interviews and a portfolio review. Employment and placement are not guaranteed."],
  ] satisfies [string,ReactNode][]).map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    <VideoTestimonials/>
    {mentors.length>=2&&<div className="fl-mentor-row" id="industry-mentors"><h3>Industry Mentors</h3><div className="fl-mentor-grid">{mentors.map(mentor=>{const profile=linkedInProfile(mentor.link?.href);return <article className="fl-mentor-card" key={mentor.id}><TrustPortrait image={mentor.image} name={mentor.name} className="fl-mentor-photo"/><div><h4>{mentor.name}</h4><p className="fl-mentor-role">{mentor.role}</p><p>{mentor.bio}</p>{profile&&<a className="fl-text-link" href={profile} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}</div></article>})}</div></div>}
  </div></section>
}
function PortalShell({children, campus=false, onSearch}:{children:ReactNode; campus?:boolean; onSearch?:()=>void}){
  const location=useLocation()
  useEffect(()=>{
    const oldLinks:Record<string,string>={courses:"modules",programmes:"modules",offerings:"modules",roadmap:"how-it-works","why-skylent":"how-it-works","start-small":"tuition",skyai:"skylab",partners:"campus-link"}
    const id=location.hash.slice(1)
    const frame=requestAnimationFrame(()=>{
      const section=id&&document.getElementById(oldLinks[id]??id)
      if(section)section.scrollIntoView({block:"start"})
      else window.scrollTo({top:0,behavior:"instant"})
    })
    return ()=>cancelAnimationFrame(frame)
  },[location.key])
  return <div className="fl portal">
    <a href="#main-content" className="fl-skip">Skip to content</a>
    <PortalHeader campus={campus} onSearch={onSearch}/>
    <main id="main-content" tabIndex={-1}>{children}</main>
    <CareerFooter/>
  </div>
}

function QuickCheck({close}:{close:()=>void}){
  // One practice question per domain. Keep hypothetical sales figures out of the tuition page.
  const sample=[questions[3],questions[1],questions[2]]
  const [answers,setAnswers]=useState<number[]>([])
  const question=sample[answers.length]
  return <Dialog title="2-Min Skill Check" close={close}>
    <div className="portal-check" aria-live="polite" aria-atomic="true">
      {question ? <>
        <p className="portal-label">{answers.length+1} / {sample.length} · {question.domain}</p>
        <h3>{question.prompt}</h3>
        {question.options.map((option,i)=><button type="button" key={i} onClick={()=>setAnswers([...answers,i])}>{option}</button>)}
      </> : <>
        <h3>{sample.filter((q,i)=>q.correct===answers[i]).length} of {sample.length} correct</h3>
        {sample.map((q,i)=><p key={q.domain}><strong>{q.domain} · {q.correct===answers[i]?"Correct":"Review"}</strong><br/>{q.explanation}</p>)}
        <Link className="portal-button" to="/diagnostic">Take the full 12-question diagnostic {arrow}</Link>
      </>}
    </div>
  </Dialog>
}

function Hero({campus=false}:{campus?:boolean}){
  const [dialog,setDialog]=useState<"tour"|"check"|null>(null)
  return <section id="hero"><div className="portal-width">
    <div className="portal-intro">
      <div className="portal-copy">
        {campus?<><p className="portal-label">For TPOs, deans &amp; department heads</p>
          <h1>2-Day On-Campus <em>Live AI &amp; Data Bootcamp</em></h1>
          <p>Host two days of hands-on training at ₹0 cost to the college. Students deploy a project and your TPO gets a department-wise skill report.</p>
          <div className="portal-actions">
            <a className="portal-button" href={CAMPUS_PROPOSAL} download>Request Campus Proposal <span aria-hidden="true">↓</span></a>
            <a className="portal-button secondary" href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp Founder (+91&nbsp;{CONTACT.phone})</a>
          </div>
        </>:<>
          <p className="portal-label cohort">{PROPOSED_WORKSHOP_DATES} · Sat–Sun Live</p>
          <h1>Build real production projects with <em>senior engineers.</em></h1>
          <p>For college graduates and working professionals. Write SQL, build with AI and get your code reviewed live in SkyLab.</p>
          <div className="portal-actions">
            <Link className="portal-button" to="/sprint">Reserve Weekend Seat · {workshopFee} {arrow}</Link>
            <button type="button" className="portal-button secondary" onClick={()=>setDialog("check")}>Take 2-Min Skill Check</button>
          </div>
        </>}
      </div>
      <div className="portal-frame">
        <img width={1600} height={900} fetchPriority="high" src={campus?"/images/campus-innovation-hall.jpg":"/images/hero-studio.jpg"}
          alt={campus?"Sunlit Indian university innovation hall with shared worktables":"Open notebook on a desk in a sunlit studio"}/>
        {campus?<dl className="portal-dock campus-dock">
          <div><dt>Cost to college</dt><dd>₹0</dd></div>
          <div><dt>Optional registration</dt><dd>₹499 <small>/ student</small></dd></div>
        </dl>:<div className="portal-dock">
          <button type="button" onClick={()=>setDialog("tour")}>
            <span className="portal-play" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 1v14l11-7Z"/></svg></span>
            <span><strong>Watch the 45-second SkyLab walkthrough</strong><small>Live SQL lab · PR review · Portfolio</small></span>
          </button>
        </div>}
      </div>
    </div>
    <div className="portal-proof">
      <p><strong>1,000+</strong> live student tech demos delivered across SSU &amp; JKU, Jan–Apr 2026</p>
      {campus?<span className="portal-label">Odisha campuses</span>:<Link to="#modules">Explore Modules ↓</Link>}
    </div>
    {dialog==="tour"&&<Walkthrough close={()=>setDialog(null)}/>}
    {dialog==="check"&&<QuickCheck close={()=>setDialog(null)}/>}
  </div></section>
}

function StudentGoals(){
  return <section id="goals" className="stone" aria-labelledby="goal-heading">
    <div className="portal-width">
      <h2 id="goal-heading">What’s <em>your goal?</em></h2>
      <div className="portal-goals">
        <article>
          <p className="portal-label">01 / Skills</p>
          <h3>Learn a Skill / Course</h3>
          <p>Try the {workshopFee} weekend workshop or build a project in a six-week skill sprint for {money(CAREER_TIERS[0].price)}.</p>
          <Link to="#modules">Explore modules {arrow}</Link>
        </article>
        <article>
          <p className="portal-label">02 / Career</p>
          <h3>Land a Job / Switch Career</h3>
          <p>Build a SkyLab portfolio and practise in three mock interviews on the {money(CAREER_TIERS[1].price)} full career track.</p>
          <Link to="#career-track">View the 12-week track {arrow}</Link>
        </article>
        <article>
          <p className="portal-label">03 / Campus</p>
          <h3>College / Degree Add-on</h3>
          <p>Work on a project alongside your B.Tech, BCA or MBA. Your college decides whether it counts for credit or an internship.</p>
          <div className="portal-actions">
            <Link to="/colleges">For colleges {arrow}</Link>
            <Link to="/sprint?track=deployment#internship-sprint">Internship Sprint {arrow}</Link>
          </div>
        </article>
      </div>
    </div>
  </section>
}

function Journey(){
  return <>
    <section id="how-it-works"><div className="portal-width">
      <p className="portal-label">01 / How it works</p>
      <h2>From a workshop to <em>your portfolio.</em></h2>
      <ol className="portal-steps">{[
        ["Join the 2-Day Live Workshop","Start with a retail dataset. Work out which orders count towards sales and why."],
        ["Build & Ship Inside SkyLab","Run the query, check the totals and publish a mini-app that explains the result."],
        ["Senior Engineer PR & SQL Reviews","Open a pull request. Fix the issues your reviewer flags and show the test that caught each one."],
        ["GitHub Portfolio + Mock Interviews","Document your decisions on GitHub. Practise explaining them in the full track’s three mock interviews."],
      ].map(([title,body],i)=><li key={title}><span className="portal-label">0{i+1}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
    </div></section>
    <section id="what-you-get" className="stone"><div className="portal-width">
      <p className="portal-label">02 / What you get</p>
      <h2>What you’ll <em>take away.</em></h2>
      <div className="portal-pair">{[
        ["College Graduates & Freshers","First-Job Track","GitHub commits that show how your solution changed","Deployed projects you can open in an interview","Résumé-ready case studies with the problem, method and result","Mock technical interviews on the full career track"],
        ["Working Professionals","Sat–Sun Only","Weekend live sessions keep weekdays free for work","Production SQL, GenAI and full-stack workflows","Senior code reviews with specific changes to make","Role-switch preparation using your project and work experience"],
      ].map(([title,label,...items])=><article key={title}><p className="portal-label">{label}</p><h3>{title}</h3>
        <ul>{items.map(text=><li key={text}>{text}</li>)}</ul>
      </article>)}</div>
    </div></section>
  </>
}

const moduleTools=(item:StudioModule)=>item.path?.tools??["SkyLab","SQL","Generative AI","GitHub"]

function ModuleSearch({close,select}:{close:()=>void;select:(item:StudioModule)=>void}){
  const [query,setQuery]=useState("")
  const matches=MODULES.filter(m=>[m.id,m.title,...m.roles,...m.lessons,m.capstone,...moduleTools(m)].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
  return <Dialog title="Search modules" close={close}>
    <input autoFocus type="search" placeholder="Search by module, tool or role" aria-label="Search by module, tool or role" value={query} onChange={e=>setQuery(e.target.value)}/>
    {matches.length?matches.map(item=><Link key={item.id} to="#modules" onClick={()=>{select(item);close()}}>
      <span className="portal-label">{item.id}</span>{item.title} {arrow}
    </Link>):<p role="status">No matches. Try SQL, React or product.</p>}
  </Dialog>
}

function Studio({search,close}:{search:boolean;close:()=>void}){
  const catalogue=useCareerCatalogue()
  const [params]=useSearchParams()
  const audienceParam=params.get("audience")
  const tierParam=params.get("tier")
  const [audience,setAudience]=useState<Audience>("all")
  const [tier,setTier]=useState<CareerTier>(CAREER_TIERS[0])
  const [selection,setSelection]=useState<CatalogueSelection|null>(null)
  const [item,setItem]=useState<StudioModule>(MODULES[0])
  const audiences=["all","grad","working"] as const
  function filter(a:Audience) {
    setAudience(a)
    setItem(a==="working"?MODULES[2]:a==="grad"?MODULES[1]:MODULES[0])
  }
  useEffect(()=>{
    filter(audienceParam==="grad"||audienceParam==="working"?audienceParam:"all")
    setTier(tierParam==="full"?CAREER_TIERS[1]:CAREER_TIERS[0])
  },[audienceParam,tierParam])
  const visible=MODULES.filter(m=>audience!=="working"||m.audience!=="grad")
  const plan=item.path?catalogue.getPlan(item.path,tier,audience):null
  return <section id="modules"><div className="portal-width">
    <p className="portal-label">03 / Module studio</p>
    <h2>Choose your <em>next project.</em></h2>
    <Tabs items={["All","Graduates","Working Pros"]} label="Filter modules" current={audiences.indexOf(audience)} onSelect={i=>filter(audiences[i])}>
      <div className="portal-studio">
        <div role="group" aria-label="Choose a module">
          {visible.map(m=><button type="button" key={m.id} aria-pressed={item.id===m.id} onClick={()=>setItem(m)}>
            <span className="portal-label">{m.id}</span>
            <span>{m.title}<small>{m.path?m.path.short:workshopFee+" · "+PROPOSED_WORKSHOP_DATES}</small></span>
            <span aria-hidden="true">↗︎</span>
          </button>)}
        </div>
        <article aria-live="polite" data-pathway={item.path?.key??"workshop"}>
          <img key={item.image} loading="lazy" src={"/images/"+item.image+".jpg"} alt="" width="1600" height="900"/>
          <h3>{item.title}</h3>
          {!item.path&&<p>{workshopFee} · {PROPOSED_WORKSHOP_DATES} · Sat–Sun · ₹500 sprint credit</p>}
          <p><strong>Tools</strong> · {moduleTools(item).join(" / ")}</p>
          <p><strong>Target job roles</strong> · {item.roles.join(" / ")}</p>
          <ol>{item.lessons.map((text,i)=><li key={text}><span className="portal-label">{item.path?"Week":"Day"} {i+1}</span>{text}</li>)}</ol>
          <p><strong>Capstone</strong> · {item.capstone}</p>
          {item.path&&plan?<div className="portal-plan">
            <p>Preview of the six-week syllabus. Check the published course for the full schedule.</p>
            <div role="group" aria-label="Choose programme duration" className="portal-actions">
              {CAREER_TIERS.map(t=><button type="button" key={t.key} aria-pressed={tier.key===t.key} onClick={()=>setTier(t)}>{t.label} · {money(t.price)}</button>)}
            </div>
            <p>{plan.batch?"Confirmed batch · "+new Date(plan.batch.startTime).toLocaleDateString("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}):audience==="working"?"Weekend-live schedule pending":"Batch confirmation pending"}</p>
            {catalogue.loading?<p role="status">Checking current catalogue…</p>:!catalogue.confirmed?<p role="status">Live catalogue unavailable. <button onClick={catalogue.retry}>Retry</button></p>:null}
            <div className="portal-actions">
              {plan.row?<button className="fl-button fl-secondary" onClick={()=>setSelection(plan.row!.selection)}>View Syllabus {arrow}</button>:<Action to="/programmes" secondary>View Syllabus {arrow}</Action>}
              <PlanAction path={item.path} tier={tier} plan={plan}/>
            </div>
          </div>:<Link to="/sprint" className="portal-button">Reserve · {workshopFee} {arrow}</Link>}
        </article>
      </div>
    </Tabs>
    {selection&&<CatalogueDetailPanel selection={selection} onClose={()=>setSelection(null)} comparison={null}/>}
    {search&&<ModuleSearch close={close} select={m=>{setAudience("all");setItem(m)}}/>}
  </div></section>
}

function Tuition(){
  return <section id="tuition"><div className="portal-width">
    <p className="portal-label">05 / Tuition</p><h2>Choose your <em>starting point.</em></h2>
    <p className="portal-refund"><strong>24-hour full refund guarantee</strong> on all paid seats. Email <a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a> within 24 hours of Session 1.</p>
    <div className="portal-prices">{[
      [workshopFee,WEEKEND_WORKSHOP.title,PROPOSED_WORKSHOP_DATES+" · Sat–Sun","Live AI & data mini-project","₹500 sprint credit towards the 6-week sprint","/sprint","Reserve · "+workshopFee],
      [money(CAREER_TIERS[0].price),CAREER_TIERS[0].title,"Starts "+PROPOSED_DEPLOYMENT_START,"Maximum 20 seats","Guided build and senior project review","/sprint?track=deployment","Explore the sprint"],
      [money(CAREER_TIERS[1].price),CAREER_TIERS[1].title,"Check published batches","3 mock interviews","SkyLab capstone and portfolio review","/programmes","View programmes"],
    ].map(([price,title,date,first,second,href,label])=><article key={price} id={href==="/programmes"?"career-track":undefined}>
      <h3>{title}</h3><strong>{price}</strong><p>{date}</p><ul><li>{first}</li><li>{second}</li></ul>
      <Link className={"portal-button"+(href==="/sprint"?"":" secondary")} to={href}>{label} {arrow}</Link>
      <a className="portal-enquiry" href={whatsappUrl("Hello Skylent, please confirm enrolment and dates for the "+title+" ("+price+").")} target="_blank" rel="noopener noreferrer">Enquire on WhatsApp ↗</a>
    </article>)}</div>
    <p className="portal-note">Payments open only after batch and fee confirmation. If a batch is pending, enquire on WhatsApp for free.</p>
  </div></section>
}

export function FoundingHome(){
  const [search,setSearch]=useState(false)
  useEffect(()=>{
    function shortcut(event:KeyboardEvent){
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"&&!document.querySelector("dialog[open]")){
        event.preventDefault()
        setSearch(true)
      }
    }
    document.addEventListener("keydown",shortcut)
    return ()=>document.removeEventListener("keydown",shortcut)
  },[])
  return <PortalShell onSearch={()=>setSearch(true)}>
    <Hero/><StudentGoals/><Journey/><Studio search={search} close={()=>setSearch(false)}/><SkyLab/><Tuition/><Trust/>
  </PortalShell>
}

function Diagnostic() {
  const [step,setStep]=useState(0),[answers,setAnswers]=useState<Record<number,number>>({}),[done,setDone]=useState(false)
  const [name,setName]=useState(""),[email,setEmail]=useState(""),[phone,setPhone]=useState(""),[role,setRole]=useState(""),[accepted,setAccepted]=useState(false),[started,setStarted]=useState(false),[capture,setCapture]=useState<"idle"|"sending"|"sent"|"failed">("idle")
  const [resultStatus,setResultStatus]=useState<"idle"|"saving"|"saved"|"failed">("idle"),[resultRef,setResultRef]=useState("")
  const attempt=useRef(""),saving=useRef(false)
  const q=questions[step]
  const count=questions.filter((item,index)=>answers[index]===item.correct).length
  const domainResults=["Data & analytics","Product & business","Applied AI & automation"].map(domain=>({domain,score:questions.filter((item,index)=>item.domain===domain&&answers[index]===item.correct).length})).sort((a,b)=>b.score-a.score)
  const suggested=domainResults[0].score>domainResults[1].score?(domainResults[0].domain==="Data & analytics"?"Data Analytics":domainResults[0].domain==="Product & business"?"Product Management":"Data Analytics with Gen AI"):null
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{heading.current?.focus()},[step,done])
  async function begin(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!accepted||capture==="sending")return;setCapture("sending");try{const saved=await sendEnquiry({kind:"enquiry",name,email,phone,acceptedTerms:true,message:"Free Skill Diagnostic registration. College / role: "+role.trim()});if(!saved?.id)throw Error("No confirmation");setCapture("sent")}catch{setCapture("failed")}setStarted(true)}
  async function complete(){
    if(saving.current||!accepted)return
    const selected=questions.map((_,i)=>answers[i]);if(selected.some(value=>value===undefined))return
    saving.current=true;setDone(true);setResultStatus("saving")
    try{if(!attempt.current)attempt.current=crypto.randomUUID();const saved=await sendEnquiry({kind:"enquiry",name,email,phone,acceptedTerms:true,diagnostic:{version:FOUNDING_DIAGNOSTIC_VERSION,attemptId:attempt.current,role:role.trim(),answers:selected}});if(!saved?.id)throw Error("No result reference");setResultRef(saved.id);setResultStatus("saved")}catch{setResultStatus("failed")}finally{saving.current=false}
  }
  return <Shell><section className="fl-subpage"><div className="fl-wrap fl-narrow">
    <p className="fl-kicker">Free · No account required</p><h1>Free Skill Assessment</h1><p className="fl-sublead">Twelve practical questions across data, product and applied AI. Allow about 15 minutes. Your contact details and completed practice responses are saved for feedback and follow-up. You can review your breakdown even if the connection fails. The breakdown reflects these practical questions, not a validated employability score.</p>
    {!started?<form className="fl-panel fl-lead" onSubmit={begin}><h2>Start your free diagnostic</h2><div className="fl-form-grid"><label>Full name<input required maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>Email<input required type="email" maxLength={200} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Mobile number<input required type="tel" minLength={10} maxLength={20} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)}/></label><label>College / role<input required maxLength={120} value={role} onChange={e=>setRole(e.target.value)}/></label></div><TermsConsent checked={accepted} onChange={setAccepted} action="starting the diagnostic"/><button className="fl-button" disabled={!accepted||capture==="sending"} type="submit">{capture==="sending"?"Starting…":"Start 15-minute diagnostic"} {arrow}</button></form>:!done?<div className="fl-panel"><div className="fl-question-top"><span>{q.domain}</span><strong>Question {step+1} of {questions.length}</strong></div><progress value={step+1} max={questions.length}/><h2 ref={heading} tabIndex={-1}>{q.prompt}</h2><div className="fl-question-options" role="group" aria-label="Choose an answer">{q.options.map((option,index)=><button type="button" key={option} aria-pressed={answers[step]===index} onClick={()=>setAnswers(old=>({...old,[step]:index}))}>{option}</button>)}</div><div className="fl-row fl-space"><button className="fl-button fl-secondary" type="button" disabled={step===0} onClick={()=>setStep(v=>v-1)}>Back</button><button type="button" className="fl-button" disabled={answers[step]===undefined} onClick={()=>step===questions.length-1?void complete():setStep(v=>v+1)}>{step===questions.length-1?"See my feedback":"Next question"} {arrow}</button></div></div>:<div className="fl-panel"><p className="fl-kicker">Your readiness breakdown</p>{resultStatus==="saving"&&<p role="status" className="fl-note">Saving your practice result…</p>}{resultStatus==="saved"&&<p role="status" className="fl-success">Practice result saved. Reference: <strong>{resultRef}</strong></p>}{resultStatus==="failed"&&<div role="alert" className="fl-batch"><p>Your result is shown below, but storage could not be confirmed.</p><button type="button" className="fl-button fl-secondary" onClick={()=>void complete()}>Retry saving result</button></div>}<h2 ref={heading} tabIndex={-1}>{count} of {questions.length} correct</h2><p>This reflects your responses to these twelve questions only. It is not a percentile, credential, portfolio credential or employment-readiness score.</p><div className="fl-result-domains">{["Data & analytics","Product & business","Applied AI & automation"].map(domain=>{const indices=questions.map((item,index)=>({item,index})).filter(({item})=>item.domain===domain);const n=indices.filter(({item,index})=>answers[index]===item.correct).length;return <div key={domain}><strong>{domain}</strong><span>{n}/{indices.length}</span><progress value={n} max={indices.length}/></div>})}</div><div className="fl-recommendation"><strong>Suggested next step</strong><p>{suggested?"Explore "+suggested+" based on your strongest practice domain.":"Explore all tracks and choose based on your goals."} This is a study suggestion, not an aptitude or hiring decision.</p><Link className="fl-text-link" to="/#programmes">Explore career tracks {arrow}</Link></div><h3>Review your answers</h3><div className="fl-review-list">{questions.map((item,index)=><details key={item.prompt}><summary>{answers[index]===item.correct?"Correct":"Review"} · {item.domain} · Q{index+1}</summary><p>{item.prompt}</p><p><strong>Correct answer:</strong> {item.options[item.correct]}</p><p>{item.explanation}</p></details>)}</div><div className="fl-row"><Action to="/sprint">Explore live workshop {arrow}</Action><WhatsApp message="Hello Skylent, I completed the skill diagnostic and would like guidance."/><Action to="/programmes" secondary>Explore education</Action><button type="button" className="fl-text-link" disabled={resultStatus==="saving"} onClick={()=>{attempt.current="";setResultRef("");setResultStatus("idle");setAnswers({});setStep(0);setDone(false)}}>Start again</button></div></div>}
  </div></section></Shell>
}

type LeadMode = "applied"|"deployment"|"college"
function LeadForm({ mode }: { mode:LeadMode }) {
  const institutional=mode==="college"
  const [name,setName]=useState(""),[email,setEmail]=useState(""),[phone,setPhone]=useState(""),[org,setOrg]=useState(""),[message,setMessage]=useState(""),[accepted,setAccepted]=useState(false)
  const [state,setState]=useState<{status:"idle"|"sending"|"sent"|"failed";message?:string}>({status:"idle"})
  const busy=useRef(false)
  const statusRef=useRef<HTMLParagraphElement>(null)
  useEffect(()=>{if(state.status==="sent"||state.status==="failed")statusRef.current?.focus()},[state.status])
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy.current||!accepted)return
    busy.current=true;setState({status:"sending"})
    try{
      const title=mode==="college"?"College pilot":foundingOfferForKey(mode).title
      const result=await sendEnquiry({kind:institutional?"institution":"enquiry",name,email,phone:phone.trim()||undefined,acceptedTerms:true,message:["Founding launch: "+title,institutional?"Organisation: "+org.trim():"",message.trim()].filter(Boolean).join("\n\n")})
      if(!result?.id)throw new Error("No enquiry reference came back. Please contact Skylent.")
      setState({status:"sent",message:result.id})
    }catch(error){setState({status:"failed",message:enquiryErrorMessage(error)})}
    finally{busy.current=false}
  }
  return <div className="fl-panel fl-lead"><p className="fl-kicker">{institutional?"Partnership enquiry":"Free expression of interest"}</p><h2>{institutional?"Tell us about your organisation.":"Request a place."}</h2>
    {state.status==="sent"?<><p ref={statusRef} tabIndex={-1} role="status" className="fl-success">Enquiry received. Reference: <strong>{state.message}</strong></p><p>Keep this reference for follow-up. {institutional?"The team can discuss the pilot scope with you.":"This is not a paid booking or a reserved seat."}</p><button className="fl-button fl-secondary" type="button" onClick={()=>{setName("");setEmail("");setPhone("");setOrg("");setMessage("");setAccepted(false);setState({status:"idle"})}}>Send another enquiry</button></>:<form onSubmit={submit} aria-busy={state.status==="sending"}>
      <div className="fl-form-grid"><label>Full name<input required maxLength={120} value={name} autoComplete="name" onChange={e=>setName(e.target.value)}/></label><label>Email<input required type="email" maxLength={200} value={email} autoComplete="email" onChange={e=>setEmail(e.target.value)}/></label><label>Phone (optional)<input type="tel" maxLength={20} value={phone} autoComplete="tel" onChange={e=>setPhone(e.target.value)}/></label>{institutional&&<label>College / institution<input required maxLength={120} value={org} autoComplete="organization" onChange={e=>setOrg(e.target.value)}/></label>}</div>
      <label>{mode==="college"?"Department, cohort size, preferred dates":"Your learning goal (optional)"}<textarea rows={4} maxLength={1200} required={institutional} value={message} onChange={e=>setMessage(e.target.value)}/></label>
      <TermsConsent checked={accepted} onChange={setAccepted} action="sending the enquiry"/>
      {state.status==="failed"&&<p ref={statusRef} tabIndex={-1} role="alert" className="fl-error">{state.message}</p>}
      <button className="fl-button" type="submit" disabled={state.status==="sending"||!accepted}>{state.status==="sending"?"Sending…":institutional?"Send partnership enquiry":"Send my request"} {arrow}</button>
      <p className="fl-note">No payment is collected through this form. You can also contact us directly.</p>
    </form>}
    <WhatsApp message={"Hello Skylent, I would like to discuss "+(mode==="college"?"a college pilot":workshopTitle(foundingOfferForKey(mode)))+"."}/>
  </div>
}
type ConfirmedBatch={title:string;startTime:string;endTime:string;hostName:string;description:string;isOnline:boolean;location:string|null}
function useConfirmedBatch(offer:FoundingOffer){
  const [attempt,setAttempt]=useState(0)
  const [state,setState]=useState<{slug:string;batch:ConfirmedBatch|null;loading:boolean}>({slug:"",batch:null,loading:true})
  useEffect(()=>{
    const controller=new AbortController()
    setState({slug:offer.slug,batch:null,loading:true})
    const check=async()=>{
      try{
        const params=new URLSearchParams({targetKind:"workshop",targetSlug:offer.slug})
        const quote=await fetch("/api/v1/payments/offer?"+params,{signal:controller.signal,cache:"no-store"})
        if(!quote.ok)throw new Error("Not open")
        const data=(await quote.json()).data
        if(data?.price!==offer.fee)throw new Error("Fee mismatch")
        const event=await fetch("/api/v1/events/"+encodeURIComponent(offer.slug),{signal:controller.signal,cache:"no-store"})
        if(!event.ok)throw new Error("No batch")
        const batch=(await event.json()).data
        if(batch?.foundingCheckoutOpen!==true||batch.status!=="PUBLISHED"||batch.foundingFee!==offer.fee||!batch.hostName||typeof batch.description!=="string"||!Number.isFinite(Date.parse(batch.startTime))||!Number.isFinite(Date.parse(batch.endTime))||Date.parse(batch.startTime)<=Date.now())throw new Error("No confirmed batch")
        if(!controller.signal.aborted)setState({slug:offer.slug,batch,loading:false})
      }catch{if(!controller.signal.aborted)setState({slug:offer.slug,batch:null,loading:false})}
    }
    void check()
    return ()=>controller.abort()
  },[offer,attempt])
  const current=state.slug===offer.slug?state:{slug:offer.slug,batch:null,loading:true}
  return {...current,retry:()=>{setState({slug:offer.slug,batch:null,loading:true});setAttempt(value=>value+1)}}
}
function SprintCheckout({offer}:{offer:FoundingOffer}){
  const {user,ready}=useAuth()
  const [name,setName]=useState(""),[email,setEmail]=useState(""),[phone,setPhone]=useState("")
  const [accepted,setAccepted]=useState(false),[submitting,setSubmitting]=useState(false),[error,setError]=useState("")
  const locked=useRef(false)
  async function pay(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(locked.current||!ready||!accepted)return
    const mobile=phone.replace(/\D/g,"").slice(-10)
    if(mobile.length!==10||(!user&&(!name.trim()||name.trim().length>120||!/^\S+@\S+\.\S+$/.test(email.trim())||email.length>200))){setError("Enter your name, valid email and 10-digit mobile number.");return}
    locked.current=true;setSubmitting(true);setError("")
    try{await startPayuCheckout({targetKind:"workshop",targetSlug:offer.slug,amount:offer.fee,phone:mobile,guest:!user,guestName:name.trim(),guestEmail:email.trim()})}
    catch(err){setError(err instanceof Error?err.message:"Unable to open PayU. Try again.");locked.current=false;setSubmitting(false)}
  }
  return <aside id="sprint-payment" className="fl-panel fl-lead fl-direct-pay"><p className="fl-kicker">Secure enrolment · PayU</p><h2>Reserve your seat.</h2><p className="fl-price">{money(offer.fee)} <small>total student fee</small></p><p>100% no-questions-asked refund within 24 hours of Session 1.</p>
    <form onSubmit={pay} aria-busy={submitting}>
      {user?<p>Enrolment will be linked to <strong>{user.email}</strong> after payment confirmation.</p>:<><label>Full name<input required autoComplete="name" maxLength={120} value={name} onChange={event=>setName(event.target.value)}/></label><label>Email<input required type="email" autoComplete="email" maxLength={200} value={email} onChange={event=>setEmail(event.target.value)}/></label></>}
      <label>Mobile number<input required type="tel" autoComplete="tel" minLength={10} maxLength={24} value={phone} onChange={event=>setPhone(event.target.value)}/></label>
      <TermsConsent checked={accepted} onChange={setAccepted} action="paying"/>
      {error&&<p role="alert" className="fl-error">{error}</p>}
      <button type="submit" className="fl-button" disabled={!ready||!accepted||submitting}>{submitting?"Opening PayU…":"Pay "+money(offer.fee)+" via PayU"} {arrow}</button>
    </form>
    <p className="fl-note">Payment is completed on PayU. Your seat is confirmed only after verified payment. New learners receive email-based account setup.</p>
    <Link className="fl-text-link" to={"/checkout?kind=workshop&slug="+offer.slug}>Open full checkout {arrow}</Link>
  </aside>
}
const workshopTitle=(offer:FoundingOffer)=>offer.key==="applied"?offer.title:CAREER_TIERS[0].title
function Sprint(){
  const [params]=useSearchParams()
  const offer=foundingOfferForKey(params.get("track"))
  const {batch,loading,retry}=useConfirmedBatch(offer)
  return <Shell><section className="fl-subpage"><div className="fl-wrap">
    <p className="fl-kicker">Practical learning · Live online</p><h1>Build a project. Practise your skills.</h1><p className="fl-sublead">For graduates and working professionals across India. Choose a short workshop or guided project programme and check the confirmed schedule before committing.</p>
    <div className="fl-track-tabs" aria-label="Workshop and project programme type">{FOUNDING_OFFERS.map(item=><Link key={item.key} to={"/sprint?track="+item.key} aria-current={item.key===offer.key?"page":undefined}>{workshopTitle(item)} <span>{money(item.fee)}</span></Link>)}</div>
    <div className="fl-two-col"><div className="fl-panel fl-offer-detail"><div className="fl-offer-art"><OfferIcon type={offer.key}/><span>{offer.duration}</span></div><p className="fl-kicker">{offer.key==="applied"?"Learn by practising":"Build a portfolio project"}</p><h2>{workshopTitle(offer)}</h2><p className="fl-price">{money(offer.fee)} <small>per student</small></p><p>{offer.description}</p>
      <h3>Learning & work plan</h3><ol className="fl-deliverables">{(offer.key==="applied"?["Frame a business problem and understand the relevant concepts.","Complete a guided practical task and submit an artifact.","Review the work and identify a next learning step."]:["Agree the scoped business brief, access permissions and acceptance criteria.","Develop, test and document the solution with a nominated mentor.","Review the output with the client before any deployment and handoff."]).map(text=><li key={text}>{text}</li>)}</ol>
      {loading?<p role="status">Checking batch availability…</p>:batch?<div className="fl-batch"><p className="fl-kicker">Published batch</p><h3>{batch.title}</h3><p>{new Date(batch.startTime).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST – {new Date(batch.endTime).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST</p><p>Mentor / host: {batch.hostName} · {batch.isOnline?"Online":batch.location}</p><p className="fl-preline">{batch.description}</p><Link className="fl-text-link" to="/terms#enrolment">Review payment & refund terms</Link><p className="fl-batch-open">Enrolment open · Pay securely</p></div>:<div className="fl-batch"><strong>This batch is not currently open for payment.</strong><p>{offer.key==="applied"?PROPOSED_WORKSHOP_DATES+" (Saturday–Sunday)": "Starts "+PROPOSED_DEPLOYMENT_START} · Proposed dates; schedule pending.</p><p>Check again for the next confirmed batch and live fee.</p><button type="button" className="fl-button fl-secondary" onClick={retry}>Check availability again</button></div>}
      {offer.key==="deployment"&&<section id="internship-sprint" aria-labelledby="internship-heading">
        <h3 id="internship-heading">Internship Sprint</h3>
        <p>Ask whether a Builder Sprint project fits your college’s internship requirements. Share your department, timetable and project brief before enrolling. Skylent does not award degrees or academic credit. Your college must approve any internship recognition.</p>
        <WhatsApp message="Hello Skylent, I’d like to discuss an Internship Sprint project with my college.">Ask about an Internship Sprint</WhatsApp>
      </section>}
      <h3>Review & refund standard</h3><p>Mentors review the problem definition, practical artifact, test evidence and explanation. Live deployment also requires client acceptance.</p><p>100% no-questions-asked refund within 24 hours of Session 1. Email support@skylent.live with your payment reference. {offer.key==="deployment"?"Maximum 20 seats per batch.":""}</p><p className="fl-note">No job guarantee. Live client work requires the client's scope and approval.</p>
    </div>{batch?<SprintCheckout key={offer.key} offer={offer}/>:loading?<div className="fl-panel" role="status">Checking secure payment availability…</div>:<LeadForm key={offer.key} mode={offer.key}/>}</div>
  </div></section></Shell>
}
function Colleges(){
  return <PortalShell campus>
    <Hero campus/>
    <section id="blueprint"><div className="portal-width">
      <p className="portal-label">01 / 2-Day Blueprint</p>
      <h2>12 hours of <em>hands-on work.</em></h2>
      <div className="portal-pair">
        {[
          ["Foundations & live data and AI build","Clean retail data in SkyLab and write SQL queries for sales and returns.","Build an AI summary and check its answers against the SQL results."],
          ["Deployed project & assessment","Test the data assistant, deploy the project and publish the code on GitHub.","Present the project and complete a practical assessment for the department report."],
        ].map(([title,am,pm],i)=><article key={title}>
          <p className="portal-label">Day {i+1} · 6 hours on campus</p><h3>{title}</h3>
          <p><strong>Morning · 3 hrs</strong>{am}</p><p><strong>Afternoon · 3 hrs</strong>{pm}</p>
        </article>)}
      </div>
      <h3>72-hour campus rollout</h3>
      <ol className="portal-steps">{[
        ["01 / 0–24 hrs","Confirm dates","Agree on dates, the participating departments and a faculty coordinator."],
        ["02 / 24–48 hrs","Open registration","Share the optional ₹499 registration link and collect student consent."],
        ["03 / 48–72 hrs","Start on campus","Test the projector, Wi-Fi and lab access with faculty, then begin the first live session."],
      ].map(([time,title,body])=><li key={time}><span className="portal-label">{time}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
    </div></section>
    <Report/>
    <section id="campus-faq" className="stone"><div className="portal-width portal-split">
      <div>
        <p className="portal-label">03 / Campus proposal desk</p>
        <h2>Plan your <em>campus visit.</em></h2>
        <p>Share your department, batch size and preferred dates with Tarini Prasad Tripathy, Founder &amp; MD.</p>
        <address>
          <a href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp Founder · +91 {CONTACT.phone}</a>
          <a href={"mailto:"+CONTACT.ceo}>{CONTACT.ceo}</a>
          <a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a>
        </address>
        <a href={CAMPUS_PROPOSAL} className="portal-button" download>Download college proposal ↓</a>
        <div className="fl-faq">
          <h3>FAQs for TPOs &amp; principals</h3>
          {[
            ["What does the college pay?","The college pays ₹0. Students can opt in for ₹499 each."],
            ["What should our department arrange?","Arrange a hall or lab with a projector, Wi-Fi and computers for students. Nominate a faculty coordinator."],
            ["How soon can we start?","Allow 72 hours from date confirmation to the first on-campus session for registration and setup."],
            ["What does the placement cell receive?","The report summarises participation, project evidence, skill gaps and suggested practice for the department."],
            ["Can the report support NAAC documentation?","Your team can include the attendance record, session plan and assessment evidence in its internal review. The report does not certify NAAC compliance."],
          ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
        <Link className="fl-text-link" to="/labs/sql-practice?task=returns&from=college">Try the student SQL lab {arrow}</Link>
      </div>
      <LeadForm mode="college"/>
    </div></section>
  </PortalShell>
}

export default function FoundingLaunchPage(){
  const location=useLocation()
  const pathname=location.pathname.replace(/\/$/,"")
  if(pathname==="/diagnostic")return <Diagnostic/>
  if(pathname==="/sprint")return <Sprint/>
  if(pathname==="/colleges")return <Colleges/>
  return <FoundingHome/>
}
