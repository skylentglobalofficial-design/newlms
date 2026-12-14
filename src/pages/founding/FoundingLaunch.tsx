import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { CareerHeader, CareerFooter, whatsappUrl } from "@/components/CareerPublicChrome"
import { useSiteContent } from "@/hooks/useSiteContent"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { catalogueCardRows, orderCatalogueRows, type CatalogueCardRow } from "@/components/programme/catalogue-presentation"
import { CAREER_PATHWAYS, CAREER_TIERS, pathwayFor, matchesCareerTier, hasWeekendLiveFormat, type CareerPathway, type CareerTier } from "@/components/programme/career-marketing"
import CatalogueDetailPanel from "@/components/programme/CatalogueDetailPanel"
import type { CatalogueSelection } from "@/lib/learner-discovery"
import { apiV1 } from "@/lib/api-base"
import campusPhoto from "@/assets/site/home/hero-classroom-960.webp"
import { useCatalogueOffers } from "@/hooks/usePublicOffer"
import { useAuth } from "@/context/AuthContext"
import { startPayuCheckout } from "@/lib/payu-checkout"
import { TermsConsent } from "@/components/legal/TermsConsent"
import { enquiryErrorMessage, sendEnquiry } from "@/lib/skylent-api"
import { FOUNDING_OFFERS, foundingOfferForKey, type FoundingOffer } from "../../../server/src/lib/founding-offers"
import { FOUNDING_QUESTIONS as questions, FOUNDING_DIAGNOSTIC_VERSION } from "../../../server/src/lib/founding-diagnostic"
import "./FoundingLaunch.css"

const money=(amount:number)=>"₹"+amount.toLocaleString("en-IN")
const arrow=<span aria-hidden="true">→</span>
function Action({to,children,secondary=false}:{to:string;children:ReactNode;secondary?:boolean}){return <Link className={"fl-button"+(secondary?" fl-secondary":"")} to={to}>{children}</Link>}
function WhatsApp({message,children="WhatsApp enquiry"}:{message:string;children?:ReactNode}){return <a className="fl-button fl-secondary" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">{children} {arrow}</a>}
function Shell({children}:{children:ReactNode}){const location=useLocation();useEffect(()=>{const id=location.hash.slice(1);const target=id?document.getElementById(id==="courses"?"programmes":id):null;const frame=requestAnimationFrame(()=>target?target.scrollIntoView({block:"start"}):window.scrollTo({top:0,behavior:"instant"}));return()=>cancelAnimationFrame(frame)},[location.pathname,location.hash]);return <div className="fl"><a href="#main-content" className="fl-skip">Skip to content</a><CareerHeader/><main id="main-content" tabIndex={-1}>{children}</main><CareerFooter/></div>}

function SectionHead({ label,title,description }: { label:string; title:string; description?:string }) {
  return <div className="fl-section-head"><p className="fl-kicker">{label}</p><h2>{title}</h2>{description&&<p>{description}</p>}</div>
}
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
function PathwayIcon({kind}:{kind:CareerPathway["key"]}){
  return <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    {kind==="analytics"?<><path d="M8 8v32h32"/><rect x="14" y="26" width="6" height="8" rx="1"/><rect x="24" y="19" width="6" height="15" rx="1"/><rect x="34" y="11" width="6" height="23" rx="1"/></>:kind==="genai"?<><rect x="4" y="17" width="12" height="14" rx="3"/><rect x="32" y="17" width="12" height="14" rx="3"/><circle cx="24" cy="24" r="5"/><path d="M16 24h3m10 0h3M24 9v5m0 20v5M20 11h8m-8 26h8"/></>:kind==="web"?<><rect x="5" y="9" width="38" height="30" rx="4"/><path d="M5 17h38m-23 7-5 5 5 5m8-10 5 5-5 5m-2-12-4 14"/></>:<><rect x="8" y="6" width="32" height="36" rx="4"/><path d="M15 15h18m-18 8h9m-9 8h9m5-8 2 2 4-4m-6 10 2 2 4-4"/></>}
  </svg>
}
type Audience="all"|"grad"|"working"
type CareerBatch={slug:string;status:string;eventType:string;hostName:string|null;startTime:string;endTime:string;isOnline:boolean;capacity:number|null;spotsRemaining:number|null;courseSlug:string|null;programSlug:string|null}
const trackNames=["Data Analytics","Gen AI & Data","Full Stack Dev","Product Mgmt"]
const trackLabel=(path:CareerPathway)=>trackNames[CAREER_PATHWAYS.findIndex(item=>item.key===path.key)]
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
function TrackSwitch({path,setPath,label}:{path:CareerPathway;setPath:(value:CareerPathway)=>void;label:string}){
  return <div className="fl-track-switch" role="group" aria-label={label}>{CAREER_PATHWAYS.map(item=><button key={item.key} type="button" aria-pressed={path.key===item.key} onClick={()=>setPath(item)}>{trackLabel(item)}</button>)}</div>
}
function approvedVideo(value:unknown):string|null{
  if(typeof value!=="string"||!value.trim())return null
  const url=value.trim()
  try{const parsed=new URL(url,window.location.origin);if((parsed.protocol==="https:"||parsed.origin===window.location.origin)&&!parsed.username&&!parsed.password&&/\.(mp4|webm)$/i.test(parsed.pathname)&&!url.startsWith("//"))return parsed.href}catch{}
  return null
}
function CareerOverview({path,setPath,catalogue,tier,audience}:{path:CareerPathway;setPath:(value:CareerPathway)=>void;catalogue:CareerCatalogue;tier:CareerTier;audience:Audience}){
  const video=approvedVideo(import.meta.env.VITE_SKYLAB_WALKTHROUGH_URL)
  const [playing,setPlaying]=useState(false),[failed,setFailed]=useState(false)
  const plan=catalogue.getPlan(path,tier,audience)
  return <aside className="fl-editorial-visual" aria-label="Preview Career Track">
    <figure className="fl-hero-photo"><img src="/images/home-workflow-study.jpg" width={1800} height={1200} alt="Notebook, laptop and study materials on a daylight workspace" fetchPriority="high"/>
      {video&&!failed&&(playing?<div className="fl-video-layer"><video src={video} controls autoPlay playsInline onError={()=>{setFailed(true);setPlaying(false)}}/><button type="button" className="fl-video-close" onClick={()=>setPlaying(false)}>Close walkthrough</button></div>:<button type="button" className="fl-video-play" onClick={()=>setPlaying(true)}><span aria-hidden="true">▶</span> SkyLab walkthrough · 30 sec</button>)}
      <figcaption>Study workspace · illustrative photograph</figcaption></figure>
    <div className="fl-preview-track"><p className="fl-kicker">Preview Career Track</p><TrackSwitch path={path} setPath={setPath} label="Preview career track"/>
      <div className="fl-preview-spec" aria-live="polite"><span className="fl-preview-icon"><PathwayIcon kind={path.key}/></span><div><strong>{path.title}</strong><p>{path.tools.join(" · ")}</p><p className="fl-preview-capstone">{path.capstone}</p></div><Link className="fl-text-link" to={plan.row?.href??"/programmes"}>View Syllabus {arrow}</Link></div></div>
  </aside>
}
function PlanAction({path,tier,plan}:{path:CareerPathway;tier:CareerTier;plan:ReturnType<CareerCatalogue["getPlan"]>}){
  return plan.eligible?<Action to={checkoutPath(plan.eligible)}>Enrol {arrow}</Action>:<a className="fl-button fl-secondary" href={enquirePath(path,tier)} target="_blank" rel="noopener noreferrer">Notify me {arrow}</a>
}
function Roadmap({path,setPath,audience,setAudience,catalogue,onSyllabus}:{path:CareerPathway;setPath:(value:CareerPathway)=>void;audience:Audience;setAudience:(value:Audience)=>void;catalogue:CareerCatalogue;onSyllabus:(selection:CatalogueSelection)=>void}){
  const tier=CAREER_TIERS[0],plan=catalogue.getPlan(path,tier,audience)
  const steps=[["Weeks 1–2","Foundation",path.tools.slice(0,3).join(" · ")],["Weeks 3–4","SkyLab Capstone",path.capstone],["Weeks 5–6","Mentor Audit & Mock Interviews",audience==="working"?"Project review and career transition practice":"Portfolio feedback and entry-level interview practice"]]
  return <section id="roadmap" className="fl-section fl-roadmap"><div className="fl-wrap"><div id="why-skylent"><SectionHead label="Your career roadmap" title="Six weeks. Three clear milestones."/></div>
    <div className="fl-roadmap-filters"><div className="fl-audience-filters" role="group" aria-label="Roadmap audience"><button type="button" aria-pressed={audience!=="working"} onClick={()=>setAudience("grad")}>Grad Student (For Job)</button><button type="button" aria-pressed={audience==="working"} onClick={()=>setAudience("working")}>Working Professional (Weekend Live)</button></div><TrackSwitch path={path} setPath={setPath} label="Roadmap career track"/></div>
    <div className="fl-roadmap-grid"><ol className="fl-timeline">{steps.map(([time,title,detail],index)=><li key={time}><span className="fl-step-no">0{index+1}</span><div><p className="fl-kicker">{time}</p><h3>{title}</h3><p>{detail}</p></div></li>)}</ol>
      <article className="fl-roadmap-outcome" aria-live="polite"><p className="fl-kicker">Pathway outcome</p><h3>{path.title}</h3><p>{path.roles.join(" · ")}</p><div className="fl-outcome-project"><strong>Project goal</strong><p>{path.capstone}</p></div><p className="fl-outcome-note">Proposed roadmap · {audience==="working"?"weekend-live schedule pending confirmation":"confirmed cohort details may vary"}</p><div className="fl-row">{plan.row?<button className="fl-button fl-secondary" type="button" onClick={()=>onSyllabus(plan.row!.selection)}>Full Syllabus {arrow}</button>:<Action to="/programmes" secondary>Full Syllabus {arrow}</Action>}<PlanAction path={path} tier={tier} plan={plan}/></div></article></div>
    <p className="fl-roadmap-note">Illustrative six-week plan. Actual curriculum, schedule and mentor review are confirmed in each published offering.</p></div></section>
}
function Offerings({catalogue,audience,setAudience,tier,setTier,onSyllabus}:{catalogue:CareerCatalogue;audience:Audience;setAudience:(value:Audience)=>void;tier:CareerTier;setTier:(value:CareerTier)=>void;onSyllabus:(selection:CatalogueSelection)=>void}){
  const audiences=[["all","All Programmes"],["grad","For Grad Students"],["working","For Working Professionals"]] as const
  return <section id="programmes" className="fl-section fl-offerings"><div className="fl-wrap"><div id="offerings"><SectionHead label="Career programmes" title="Choose your career track."/></div>
    <div className="fl-programme-controls"><div className="fl-audience-filters" role="group" aria-label="Filter programmes by audience">{audiences.map(([key,label])=><button key={key} type="button" aria-pressed={audience===key} onClick={()=>setAudience(key)}>{label}</button>)}</div><div className="fl-tier-switch" role="group" aria-label="Choose programme duration">{CAREER_TIERS.map(item=><button type="button" key={item.key} aria-pressed={tier.key===item.key} onClick={()=>setTier(item)}>{item.label} · {money(item.price)}</button>)}</div></div>
    <p className="fl-pathway-note">Planned cohort fees and project goals. Enrolment opens only for matching published durations, confirmed batches and live price quotes. Existing courses have their own current fees.</p>
    {catalogue.loading?<p className="fl-catalogue-state" role="status">Checking current catalogue…</p>:!catalogue.confirmed?<p className="fl-catalogue-state" role="status">Live catalogue unavailable. <button className="fl-text-link" type="button" onClick={catalogue.retry}>Retry</button></p>:null}
    <div className="fl-career-grid">{CAREER_PATHWAYS.map(path=>{const plan=catalogue.getPlan(path,tier,audience);return <article key={path.key} data-pathway={path.key} className="fl-career-card"><div className="fl-career-visual"><PathwayIcon kind={path.key}/><span>0{CAREER_PATHWAYS.findIndex(item=>item.key===path.key)+1} / {trackLabel(path)}</span></div>
      <div className="fl-career-copy"><p className="fl-audience-tag">{audience==="working"?"Working Pro · Weekend Live plan":audience==="grad"?"Grad · Job-ready plan":"Grad · Working Pro"}</p><h3>{path.title}</h3><p className="fl-track-desc">{path.description}</p><div className="fl-tools" aria-label="Pathway tools">{path.tools.map(tool=><span key={tool}>{tool}</span>)}</div>
      <div className="fl-career-target"><strong>Capstone project goal</strong><p>{path.capstone}</p></div><div className="fl-career-target"><strong>Target job roles</strong><p>{path.roles.join(" · ")}</p></div><dl className="fl-career-facts"><div><dt>Next batch</dt><dd>{plan.batch?new Date(plan.batch.startTime).toLocaleDateString("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}):"To be confirmed"}</dd></div>{plan.row&&!plan.eligible&&<div><dt>Existing syllabus</dt><dd>{plan.row.duration||"View details"}</dd></div>}</dl>
      <p className="fl-career-fee">{money(tier.price)} <small>{plan.eligible?"Confirmed fee":"Planned fee"}</small></p><div className="fl-card-actions">{plan.row?<button className="fl-button fl-secondary" type="button" onClick={()=>onSyllabus(plan.row!.selection)}>View Syllabus {arrow}</button>:<Action to="/programmes" secondary>View Syllabus {arrow}</Action>}<PlanAction path={path} tier={tier} plan={plan}/></div></div></article>})}</div>
    <div className="fl-catalogue-bottom"><Action to="/programmes" secondary>Browse currently published courses {arrow}</Action></div></div></section>
}
const PROPOSED_WORKSHOP_DATES="26–27 Dec 2026"
const PROPOSED_DEPLOYMENT_START="3 Jan 2027"
function StartSmall(){
  const {batch,loading}=useConfirmedBatch(FOUNDING_OFFERS[0])
  return <section id="start-small" className="fl-section"><div className="fl-wrap"><SectionHead label="Start small" title="Try Skylent before you commit."/><div className="fl-entry-grid">
      <article className="fl-offer fl-entry-feature"><div className="fl-offer-body"><p className="fl-kicker">Live online · 2 days</p><h3>2-Day Live AI &amp; Data Weekend Workshop</h3><p className="fl-price">₹499</p><p>{loading?"Checking batch dates…":batch?new Date(batch.startTime).toLocaleDateString("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"})+" · Confirmed batch":PROPOSED_WORKSHOP_DATES+" · Proposed dates; schedule pending"}</p><p>100% refund within 24 hours of Session 1.</p><Action to="/sprint?track=applied">{batch?"View workshop & pay":"Explore workshop"} {arrow}</Action></div></article>
      <article className="fl-offer"><div className="fl-offer-body"><p className="fl-kicker">12 questions · Self-paced</p><h3>Free Career Readiness Skill Check</h3><p className="fl-price">Free</p><p>Get an instant practice breakdown and a suggested next track.</p><Action to="/diagnostic" secondary>Take Free Skill Test {arrow}</Action></div></article></div>
    <div id="skylab" className="fl-skylab-strip"><img src="/content/product-management/harbor-desk-project.svg" alt="Illustrative product project preview" loading="lazy" decoding="async"/><div id="skyai"><p className="fl-kicker">SkyLab workspace</p><h3>Build, practise, review.</h3><p>Explore practical SQL, data and project workspaces.</p></div><Action to="/labs" secondary>Explore SkyLab Workspace {arrow}</Action></div></div></section>
}
function Partners(){
  return <section id="partners" className="fl-section fl-college-section"><div className="fl-wrap fl-campus-band"><figure className="fl-campus-photo"><img src={campusPhoto} width={960} height={640} alt="Students working in a university classroom" loading="lazy" decoding="async"/><figcaption>Illustrative classroom photograph</figcaption></figure><div><SectionHead label="For Colleges & TPOs" title="Zero-cost campus bootcamps built for real placement readiness." description="Hands-on AI & Data workshops, skill reports for TPOs and practical project outcomes."/><div className="fl-campus-metrics"><div><strong>₹0</strong><span>Cost to College</span></div><div><strong>₹499</strong><span>Per Student</span></div><div><strong>1 page</strong><span>Proposed clean MoU</span></div></div><p className="fl-campus-note">For the agreed introductory pilot. Dates and participation terms confirmed before launch.</p><div className="fl-row"><a className="fl-button" href="/skylent-college-pilot.pdf" download>Download Campus Proposal PDF {arrow}</a><a className="fl-button fl-secondary" href="https://wa.me/919114441122" target="_blank" rel="noopener noreferrer">Schedule on WhatsApp {arrow}</a></div><Link className="fl-text-link fl-campus-details" to="/colleges">Explore campus pilot {arrow}</Link></div></div></section>
}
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
  return <section id="trust" className="fl-section"><div className="fl-wrap fl-trust"><div><p className="fl-kicker">Our mission</p><h2>Make practical career education more accessible.</h2><p>We help graduates and working professionals learn relevant skills, practise on projects and prepare for their next career step.</p><Link className="fl-text-link" to="/about">About Skylent {arrow}</Link>
    <article className="fl-founder-card"><TrustPortrait image={founder?.image} name="Tarini Prasad Tripathy" className="fl-founder-photo" monogram="TP"/><div><p className="fl-kicker">Founder vision</p><h3>Tarini Prasad Tripathy</h3><p className="fl-founder-role">Founder &amp; Managing Director, Skylent Global Pvt. Ltd.</p><p className="fl-founder-bio">Practical education, accessible fees and honest career preparation.</p><p>Bhubaneswar · <a className="fl-text-link" href="mailto:ceo@skylent.in">ceo@skylent.in</a></p>{founderLinkedIn&&<a className="fl-text-link fl-founder-link" href={founderLinkedIn} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}</div></article>
    </div><div className="fl-faq"><h3>Before you begin</h3>{[
    ["Grad student or working professional?","Graduates can focus on entry-level skills; professionals can explore upskilling and confirmed weekend-live schedules. Check each published course."],
    ["How does the ₹499 workshop work?","A guided hands-on online workshop. Review the confirmed dates, mentor and scope, then enrol via PayU when the batch opens."],
    ["What is the 24-hour refund policy?","Request a 100% refund within 24 hours of Session 1 of the founding workshop. Email support@skylent.live with your payment reference."],
    ["What career support can I expect?","Published programme details describe included project review and interview preparation. We do not guarantee a job, salary or placement."],
    ["How do zero-cost college bootcamps work?","The agreed introductory pilot has no institutional fee. Optional workshop participation costs ₹499 per student. Discuss scope, dates and the proposal with our team."],
  ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    <VideoTestimonials/>
    {mentors.length>=2&&<div className="fl-mentor-row" id="industry-mentors"><h3>Industry Mentors</h3><div className="fl-mentor-grid">{mentors.map(mentor=>{const profile=linkedInProfile(mentor.link?.href);return <article className="fl-mentor-card" key={mentor.id}><TrustPortrait image={mentor.image} name={mentor.name} className="fl-mentor-photo"/><div><h4>{mentor.name}</h4><p className="fl-mentor-role">{mentor.role}</p><p>{mentor.bio}</p>{profile&&<a className="fl-text-link" href={profile} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}</div></article>})}</div></div>}
  </div></section>
}
export function FoundingHome(){
  const catalogue=useCareerCatalogue()
  const location=useLocation()
  const [path,setPath]=useState<CareerPathway>(CAREER_PATHWAYS[0])
  const [audience,setAudience]=useState<Audience>("all")
  const [tier,setTier]=useState<CareerTier>(CAREER_TIERS[0])
  const [selection,setSelection]=useState<CatalogueSelection|null>(null)
  useEffect(()=>{const params=new URLSearchParams(location.search);const a=params.get("audience"),t=params.get("tier");setAudience(a==="grad"||a==="working"?a:"all");setTier(t==="full"?CAREER_TIERS[1]:CAREER_TIERS[0])},[location.search])
  useEffect(()=>{setSelection(null)},[location.pathname])
  return <Shell><section id="hero" className="fl-hero"><div className="fl-wrap fl-hero-grid"><div className="fl-hero-copy"><p className="fl-kicker fl-hero-kicker">GRAD STUDENTS · WORKING PROFESSIONALS · COLLEGES</p><h1>Practical tech &amp; AI programmes built for real careers.</h1><p className="fl-hero-lead">Live-cohort plans, hands-on capstone projects in SkyLab and interview preparation — at accessible fees.</p><div className="fl-hero-actions"><Action to="/#programmes">Explore Career Programmes {arrow}</Action><Action to="/diagnostic" secondary>Take Free Skill Test</Action></div><div className="fl-price-strip"><Link to="/sprint?track=applied"><strong>₹499</strong><span>2-Day Weekend Workshop</span></Link>{CAREER_TIERS.map(item=><Link key={item.key} to={"/?tier="+item.key+"#programmes"}><strong>{money(item.price)}</strong><span>{item.key==="sprint"?"6-Week Live Sprint":"12-Week Full Track"}</span></Link>)}</div><p className="fl-hero-caveat">Planned cohorts · confirm dates and live enrolment before paying.</p></div><CareerOverview path={path} setPath={setPath} catalogue={catalogue} tier={tier} audience={audience}/></div></section>
    <Roadmap path={path} setPath={setPath} audience={audience} setAudience={setAudience} catalogue={catalogue} onSyllabus={setSelection}/><Offerings catalogue={catalogue} audience={audience} setAudience={setAudience} tier={tier} setTier={setTier} onSyllabus={setSelection}/><StartSmall/><Partners/><Trust/>{selection&&<CatalogueDetailPanel selection={selection} onClose={()=>setSelection(null)} comparison={null}/>}</Shell>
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

type LeadMode = "applied"|"deployment"|"college"|"business"
function LeadForm({ mode }: { mode:LeadMode }) {
  const institutional=mode==="college"||mode==="business"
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
      const title=mode==="college"?"College pilot":mode==="business"?"Business challenge":foundingOfferForKey(mode).title
      const result=await sendEnquiry({kind:institutional?"institution":"enquiry",name,email,phone:phone.trim()||undefined,acceptedTerms:true,message:["Founding launch: "+title,institutional?"Organisation: "+org.trim():"",message.trim()].filter(Boolean).join("\n\n")})
      if(!result?.id)throw new Error("No enquiry reference came back. Please contact Skylent.")
      setState({status:"sent",message:result.id})
    }catch(error){setState({status:"failed",message:enquiryErrorMessage(error)})}
    finally{busy.current=false}
  }
  return <div className="fl-panel fl-lead"><p className="fl-kicker">{institutional?"Partnership enquiry":"Free expression of interest"}</p><h2>{institutional?"Tell us about your organisation.":"Request a place."}</h2>
    {state.status==="sent"?<><p ref={statusRef} tabIndex={-1} role="status" className="fl-success">Enquiry received. Reference: <strong>{state.message}</strong></p><p>Keep this reference for follow-up. {institutional?"The team can discuss the pilot scope with you.":"This is not a paid booking or a reserved seat."}</p><button className="fl-button fl-secondary" type="button" onClick={()=>{setName("");setEmail("");setPhone("");setOrg("");setMessage("");setAccepted(false);setState({status:"idle"})}}>Send another enquiry</button></>:<form onSubmit={submit} aria-busy={state.status==="sending"}>
      <div className="fl-form-grid"><label>Full name<input required maxLength={120} value={name} autoComplete="name" onChange={e=>setName(e.target.value)}/></label><label>Email<input required type="email" maxLength={200} value={email} autoComplete="email" onChange={e=>setEmail(e.target.value)}/></label><label>Phone (optional)<input type="tel" maxLength={20} value={phone} autoComplete="tel" onChange={e=>setPhone(e.target.value)}/></label>{institutional&&<label>{mode==="college"?"College / institution":"Business name"}<input required maxLength={120} value={org} autoComplete="organization" onChange={e=>setOrg(e.target.value)}/></label>}</div>
      <label>{mode==="college"?"Department, cohort size, preferred dates":mode==="business"?"Problem to solve (no sensitive client data)":"Your learning goal (optional)"}<textarea rows={4} maxLength={1200} required={institutional} value={message} onChange={e=>setMessage(e.target.value)}/></label>
      <TermsConsent checked={accepted} onChange={setAccepted} action="sending the enquiry"/>
      {state.status==="failed"&&<p ref={statusRef} tabIndex={-1} role="alert" className="fl-error">{state.message}</p>}
      <button className="fl-button" type="submit" disabled={state.status==="sending"||!accepted}>{state.status==="sending"?"Sending…":institutional?"Send partnership enquiry":"Send my request"} {arrow}</button>
      <p className="fl-note">No payment is collected through this form. You can also contact us directly.</p>
    </form>}
    <WhatsApp message={"Hello Skylent, I would like to discuss "+(mode==="college"?"a college pilot":mode==="business"?"a business challenge":foundingOfferForKey(mode).title)+"."}/>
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
const workshopTitle=(offer:FoundingOffer)=>offer.key==="applied"?"2-Day Live Weekend Workshop":"6-Week Guided Project Programme"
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
      <h3>Review & refund standard</h3><p>Mentors review the problem definition, practical artifact, test evidence and explanation. Live deployment also requires client acceptance.</p><p>100% no-questions-asked refund within 24 hours of Session 1. Email support@skylent.live with your payment reference. {offer.key==="deployment"?"Maximum 20 seats per batch.":""}</p><p className="fl-note">No job guarantee. Live client work requires the client's scope and approval.</p>
    </div>{batch?<SprintCheckout key={offer.key} offer={offer}/>:loading?<div className="fl-panel" role="status">Checking secure payment availability…</div>:<LeadForm key={offer.key} mode={offer.key}/>}</div>
  </div></section></Shell>
}
function Colleges(){
  const [params]=useSearchParams()
  const business=useLocation().pathname==="/business"||params.get("for")==="business"
  return <Shell><section className="fl-subpage"><div className="fl-wrap">
    <p className="fl-kicker">{business?"For local businesses":"For colleges & placement cells"}</p><h1>{business?"Bring a business challenge.":"Connect education with applied work."}</h1><p className="fl-sublead">{business?"Bring scoped AI, Data & Automation challenges to senior-mentored Skylent teams. Agree access, delivery and acceptance terms before work starts.":"Start with an introductory campus pilot. Assess practical reasoning, give students a structured work task and agree how faculty and placement teams review the evidence."}</p>
    <div className="fl-row fl-partner-actions">{!business&&<a className="fl-button" href="/skylent-college-pilot.pdf" download>Download college proposal ↓</a>}<WhatsApp message={business?"Hello Skylent, I would like to discuss a business challenge.":"Hello Skylent, I would like to discuss a zero-cost introductory college pilot."}/>{business&&<Link className="fl-text-link" to="/colleges">For colleges {arrow}</Link>}</div>
    <div className="fl-two-col"><div className="fl-panel"><p className="fl-kicker">{business?"Pilot scope":"Introductory pilot"}</p><h2>{business?"Define the work before delivery.":"Zero cost to college."}</h2><p>{business?"Examples of suitable problems include a read-only reporting dashboard, a non-sensitive enquiry assistant and a customer follow-up workflow. No access to live production or personal data without permission.":"The agreed introductory college pilot has no institutional fee. The optional 2-day hands-on workshop is ₹499 per participating student; dates, supervision, participation and costs are confirmed before launch."}</p><ol className="fl-deliverables">{(business?["Share a non-sensitive description of the problem.","Agree data permissions, mentor, scope and acceptance criteria.","Review the test output and approve any production handoff."]:["Nominate a department coordinator and identify the student cohort.","Run a free skill check and agree a practical applied-work task.","Review submitted artifacts with an agreed rubric.","Discuss a cohort summary with appropriate consent and data safeguards."]).map(text=><li key={text}>{text}</li>)}</ol>{business?<div className="fl-pilot-examples">{[["Business Assistant","Answer approved enquiries and route exceptions to staff."],["Operations Dashboard","Summarise approved sales or attendance data."],["Customer CRM","Track consented leads and follow-up status."]].map(([title,description])=><div key={title}><strong>{title}</strong><p>{description}</p></div>)}</div>:<div className="fl-report-preview"><p className="fl-kicker">Sample employability readiness report</p><h3>Cohort evidence summary</h3><dl>{[["Participation","Attendance & submission records"],["Practical readiness","Domain question breakdown"],["Applied work","Rubric and artifact review"],["Next actions","Skills to strengthen"]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="fl-note">Illustrative report fields, not actual college results or accreditation evidence.</p></div>}<p className="fl-note">{business?"Delivery begins after signed scope and readiness review.":"The report supports internal review; it does not certify NAAC/NIRF compliance."}</p>{!business&&<Action to="/labs/sql-practice?task=returns&from=college" secondary>Try the student SQL lab {arrow}</Action>}</div><LeadForm key={business?"business":"college"} mode={business?"business":"college"}/></div>
  </div></section></Shell>
}
export default function FoundingLaunchPage(){
  const {pathname}=useLocation()
  if(pathname==="/diagnostic")return <Diagnostic/>
  if(pathname==="/sprint")return <Sprint/>
  if(pathname==="/colleges"||pathname==="/business")return <Colleges/>
  return <FoundingHome/>
}
