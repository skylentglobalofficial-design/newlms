import { CampusPlan } from "./CampusPlan"
import { ToolStrip, BuildShowcase, PublishedProof } from "./Showcase"
import { Syllabus } from "./PrintSheet"
import { CourseSkyLab } from "@/components/labs/CourseSkyLab"
import { siteMedia } from "@/config/site-media"
import { Photo, CoursePhoto } from "./CourseMedia"
import "./CourseStudio.css"
import { useWorkshopCheckout, useConfirmedBatch } from "@/components/WorkshopAvailability"
import { VisitorEnquiry, Callback } from "@/components/VisitorEnquiry"
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { CareerHeader, CareerFooter, whatsappUrl, CONTACT, CAMPUS_PROPOSAL, FOUNDER_WHATSAPP } from "@/components/CareerPublicChrome"
import { useSiteContent } from "@/hooks/useSiteContent"
import { Dialog, SkyLab, Report } from "./PortalPreviews"
import { useAuth } from "@/context/AuthContext"
import { startPayuCheckout } from "@/lib/payu-checkout"
import { TermsConsent } from "@/components/legal/TermsConsent"
import { enquiryErrorMessage, sendEnquiry } from "@/lib/skylent-api"
import { foundingOfferForKey, type FoundingOffer } from "../../../server/src/lib/founding-offers"
import { FOUNDING_QUESTIONS as questions, FOUNDING_DIAGNOSTIC_VERSION } from "../../../server/src/lib/founding-diagnostic"
import "./FoundingLaunch.css"
import { SkyLabPreview } from "./SkyLabPreview"
import campusPhoto from "../../../public/images/campus-innovation-hall.jpg?url"
import { ProgrammeIcon } from "./ProgrammeIcon"
import { useExperiment } from "@/lib/experiments"
import { ModuleStudio, Programmes } from "./HomeProgrammes"
import { MentorRoster } from "./MentorRoster"
import { CampusValueBlock } from "./CampusValueBlock"

import { catalogueOrigin } from "@/lib/catalogue-origin"
import { batchDate, CatalogueSkeleton, Loading, money, PortalShell, useEnrolmentState, useProgrammes } from "./PublicCatalogue"
import type { Programme } from "../../../server/src/lib/programme-schema"
const arrow=<span aria-hidden="true">→</span>
function Action({to,children,secondary=false}:{to:string;children:ReactNode;secondary?:boolean}){return <Link className={"fl-button"+(secondary?" fl-secondary":"")} to={to}>{children}</Link>}
function WhatsApp({message,children="WhatsApp enquiry"}:{message:string;children?:ReactNode}){return <a className="fl-button fl-secondary" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">{children} {arrow}</a>}
function Shell({children}:{children:ReactNode}){const location=useLocation();useEffect(()=>{const id=location.hash.slice(1);const target=id?document.getElementById(id==="courses"?"programmes":id):null;const frame=requestAnimationFrame(()=>target?target.scrollIntoView({block:"start"}):window.scrollTo({top:0,behavior:"instant"}));return()=>cancelAnimationFrame(frame)},[location.pathname,location.hash]);return <div className="fl"><CareerHeader/><main id="main-content" tabIndex={-1}>{children}</main><CareerFooter/></div>}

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
function approvedVideo(value:unknown):string|null{
  if(typeof value!=="string"||!value.trim())return null
  const url=value.trim()
  try{const parsed=new URL(url,window.location.origin);if((parsed.protocol==="https:"||parsed.origin===window.location.origin)&&!parsed.username&&!parsed.password&&/\.(mp4|webm)$/i.test(parsed.pathname)&&!url.startsWith("//"))return parsed.href}catch{}
  return null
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
function LearnerFAQs() {
  const {content,source,unavailable}=useSiteContent()
  const published=source==="published"&&!unavailable
  const cards=published?content.mentors.cards:[]
  const mentors=content.sections.mentors.visible?cards.filter(card=>card.id.startsWith("industry-mentor-")&&card.name.trim()&&card.role.trim()&&card.bio.trim()).slice(0,3):[]
  return <section id="faqs" className="stone"><div className="portal-width portal-split">
    <div>
      <p className="portal-label">06 / Learner FAQs</p>
      <h2>Before you <em>join.</em></h2>
      <Link to="/about" className="fl-text-link team-link">Meet Our Team →</Link>
      <Photo src={siteMedia.support} alt="Two colleagues reviewing code together at a desktop monitor"/>
    </div>
    <div className="fl-faq">{([
    ["Can beginners join?","Yes. Start with the weekend workshop or try a query in the free SkyLab SQL exercise. You can practise in your browser without installing a database."],
    ["When are the live sessions?","The workshop runs Saturday and Sunday. Graduates can join weekday evenings and weekends. Working professionals attend on weekends only. Check the confirmed times in IST before paying."],
    ["How can I reach learner support?",<><p><a href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp +91 {CONTACT.phone} for help choosing a module or checking a batch.</a></p><Callback interest="Choosing a module or batch"/></>],
    ["How do I request a refund?",<p>For eligible live seats, email support@skylent.live with your payment reference within 24 hours of Session 1 for a full refund. For self-paced courses, request a refund within 7 calendar days of purchase, before completing 20% of lessons or claiming a certificate. See our <Link to="/terms#enrolment">payment and refund terms</Link> for eligibility.</p>],
    ["What career support is included?","The 12-week track includes three mock interviews and a portfolio review. Employment and placement are not guaranteed."],
  ] satisfies [string,ReactNode][]).map(([q,a])=><details key={q}><summary>{q}</summary>{typeof a==="string"?<p>{a}</p>:a}</details>)}</div>
    <VideoTestimonials/>
    {mentors.length>0&&<div className="fl-mentor-row" id="industry-mentors"><h3>Industry Mentors</h3><div className="fl-mentor-grid">{mentors.map(mentor=>{const profile=linkedInProfile(mentor.link?.href);return <article className="fl-mentor-card" key={mentor.id}><TrustPortrait image={mentor.image} name={mentor.name} className="fl-mentor-photo"/><div><h4>{mentor.name}</h4><p className="fl-mentor-role">{mentor.role}</p><p>{mentor.bio}</p>{profile&&<a className="fl-text-link" href={profile} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}</div></article>})}</div></div>}
  </div></section>
}
function Recommendation({correct,total,catalogue}:{correct:number;total:number;catalogue:ReturnType<typeof useProgrammes>}) {
  const slot=correct===total?"full":correct*2>=total?"builder":"workshop"
  const tier=catalogue.items.find(item=>item.tuition_slot===slot)
  if (!tier) return <div className="check-tier" role="status">
    {catalogue.status === "loading" ? <p>Finding your suggested track…</p> : <>
      <p>Explore the programmes available for your goals.</p>
      <Link className="portal-button" to="/tracks">Compare available tracks →</Link>
      {catalogue.status === "offline" && <button type="button" onClick={catalogue.reload}>Reload programmes</button>}
    </>}
  </div>
  return <RecommendedOffer tier={tier}/>
}
function RecommendedOffer({tier}:{tier:Programme}){
  const slot=tier.tuition_slot
  const {checking,retryOffer,checkout}=useEnrolmentState(tier)
  return <div className="check-tier">
    <p className="portal-label">Suggested starting point</p>
    <h3>{tier.title}</h3>
    <strong className="suggested-fee">{money(tier.fee_inr)}</strong>
    <p>{checking?"Checking availability…":retryOffer?"Availability unconfirmed":checkout?"Open for enrolment":"Request only · No payment or seat reservation. Try the free lab now."}</p>
    <p>{slot==="full"?"Practise technical interviews with a project you can demonstrate.":slot==="builder"?"Work through a supervised build and revise your code after review.":"Practise reading a dataset and checking your first SQL query."}</p>
    <Link className="portal-button" to={"/programmes/"+tier.slug}>
      {slot==="full"?"Explore the full career track":"Explore this programme"} {arrow}
    </Link>
  </div>
}

// Keep each result with its history entry. Restoring the answers also restores
// the recommendation, without putting a score or personal data in shared URLs.
function useSkillResult(){
  const location=useLocation()
  const key="skill-check:"+FOUNDING_DIAGNOSTIC_VERSION+":"+location.pathname+":"+location.key
  function read():number[]{
    try{
      const saved=JSON.parse(sessionStorage.getItem(key)??"null")
      if(Array.isArray(saved)&&saved.length===3&&saved.every(i=>Number.isInteger(i)&&i>=0&&i<3))return saved
    }catch{ /* Private browsing can disable storage. */ }
    return []
  }
  function save(answers:number[]){
    try{
      if(answers.length===3)sessionStorage.setItem(key,JSON.stringify(answers))
      else sessionStorage.removeItem(key)
    }catch{ /* The current attempt remains usable without storage. */ }
  }
  return {read,save}
}

function QuickCheck(){
  // One practice question per domain. Keep hypothetical sales figures out of the tuition page.
  const sample=[questions[3],questions[1],questions[2]]
  const catalogue=useProgrammes()
  const result=useSkillResult()
  const [answers,setAnswers]=useState<number[]>(result.read)
  function answer(next:number[]){setAnswers(next);result.save(next)}
  const question=sample[answers.length]
  const correct=sample.filter((q,i)=>q.correct===answers[i]).length
  const card=<div className="portal-check" aria-live="polite" aria-atomic="true">
      <progress aria-label="Skill check progress" value={answers.length} max={sample.length}/>
      {question ? <>
        <p className="portal-label">{answers.length+1} / {sample.length} · {question.domain}</p>
        <h3>{question.prompt}</h3>
        {question.options.map((option,i)=><button type="button" key={i} onClick={()=>answer([...answers,i])}>{option}</button>)}
      </> : <>
        <h3 className="quick-score" tabIndex={-1}>{correct} of {sample.length} correct</h3>
        <Recommendation catalogue={catalogue} correct={correct} total={sample.length}/>
        <Link className="fl-text-link challenge-link" to="/labs/sql-practice">Try a Live SQL Challenge in SkyLab →</Link>
        <details className="skill-answers"><summary>Review your answers</summary>
        {sample.map((q,i)=><p key={q.domain}><strong>{q.domain} · {q.correct===answers[i]?"Correct":"Review"}</strong><br/>{q.explanation}</p>)}
        </details>
        <button type="button" className="check-reset" onClick={()=>answer([])}>Try again</button>
      </>}
      {answers.length>0&&<button type="button" className="check-back" onClick={()=>answer(answers.slice(0,-1))}>Back</button>}
    </div>
  const full=<Link className="fl-text-link" to="/diagnostic?mode=full">Take the full 12-question diagnostic {arrow}</Link>
  return <PortalShell>
    <section className="stone skill-page">
      <div className="portal-width assessment-frame"><div>
        <p className="portal-label">Free · Three questions · No sign-in</p>
        <h1>2-Min <em>Skill Check</em></h1>
        <p>Make three decisions about data, product design and AI. Get an explanation and a suggested starting point.</p>
        </div><div><div className="check-card">{card}</div>
        <div className="pc-browse">{full}</div></div>
      </div>
    </section>
  </PortalShell>
}

// Show the approved pilot price while the catalogue loads. Published fees take precedence.
const campusRegistration = (programme?:Programme) => money(programme?.fee_inr ?? 499)

// A versioned build asset and the original public URL have separate CDN cache entries.
function retryPhoto(image:HTMLImageElement, fallback:string){
  if(image.getAttribute("src")!==fallback)image.src=fallback
}

const proofItems = [
  ["4 Industry Tracks", "M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z"],
  ["In-Browser SkyLab (SQL + Code)", "M3 4h18v16H3zM3 8h18M7 12l2 2-2 2M12 16h4"],
  ["Senior Engineer PR Reviews", "M7 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 8v8M7 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M13 3l-3 3 3 3M10 6h5a4 4 0 0 1 4 4v6M21 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0"],
  ["24-hr refund · eligible live seats", "M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8.5 11.5l2.5 2.5 5-5", "/terms#enrolment"],
] as const

function LearnerProof() {
  return <ul className="portal-proof learner-proof" aria-label="Programme benefits" data-clear-launcher>
    {proofItems.map(([label,path,href]) => <li key={label}>
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>
      {href ? <Link to={href} title="Live cohorts · within 24 hours of Session 1">{label}</Link> : <span>{label}</span>}
    </li>)}
  </ul>
}

function Hero({campus=false,offer,loading=false}:{campus?:boolean;offer?:Programme;loading?:boolean}){
  const {user}=useAuth()
  const checkout=useWorkshopCheckout()
  const {variant,track}=useExperiment("hero_copy")
  return <section id="hero" className={campus?"campus-hero":"individual-hero"}><div className="portal-width">
    <div className="portal-intro">
      <div className="portal-copy">
        {campus?<><p className="portal-label">For TPOs, deans &amp; department heads</p>
          <h1 className="campus-title">Campus partnerships <span>for <em><b className="keep-together">hands-on</b> learning.</em></span></h1>
          <p>Live AI and data projects with a skills report for each department.</p>
          <div className="portal-actions">
            <Link className="portal-button" to="/colleges/bootcamps">Explore bootcamps {arrow}</Link>
            <a className="portal-button secondary" href="#campus-request">Schedule a call</a>
          </div>
        </>:<>
          {variant==="b"?<>
          <p className="portal-label identity"><span>LIVE COHORTS · SKYLAB WORKSPACE ·</span> STRUCTURED MENTOR REVIEW</p>
          <h1>Build real projects <span>and <em>show verified proof.</em></span></h1>
          <p>Practise in SkyLab, get structured mentor feedback on every project, and finish with a shareable portfolio and a credential anyone can verify.</p>
          </>:<>
          <p className="portal-label identity"><span>LIVE COHORTS · SKYLAB WORKSPACE ·</span> SENIOR ENGINEER PR REVIEWS</p>
          <h1>Learn Tech, Data &amp; AI <span>by <em>shipping real work.</em></span></h1>
          <p>Skip passive video lectures. Write real SQL, Python, and full-stack code inside SkyLab, get line-by-line PR reviews from senior engineers, and graduate with verifiable GitHub proof.</p>
          </>}
          <div className="portal-actions">
            <Link className="portal-button" to="/#programmes" onClick={()=>track("primary_click")}><span>Explore Programmes →</span></Link>
          </div>
          {offer && !loading && <Link className="workshop-pill" to={checkout ?? "/sprint"}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18m-11 4h2"/>
            </svg>
            {batchDate(offer)} · {money(offer.fee_inr)} Workshop
            <span aria-hidden="true">→</span>
          </Link>}
        </>}
      </div>
      <div className={"portal-frame"+(campus?"":" portal-frame--studio")}>
        {campus?<img width={1600} height={900} loading="eager" fetchPriority="high" src={campusPhoto}
          onError={event=>retryPhoto(event.currentTarget,"/images/campus-innovation-hall.jpg")}
          alt="Sunlit Indian university innovation hall with shared worktables"/>:<SkyLabPreview/>}
        {campus?<dl className="portal-dock campus-dock">
          <div><dt>Cost to College</dt><dd>₹0</dd></div>
          <div><dt>Optional registration</dt><dd>{campusRegistration(offer)} <small>per student</small></dd></div>
        </dl>:<div className="portal-dock">
          <Link to={user ? "/os/labs/data-analytics/northwind?mode=sql" : "/labs/sql-practice"} onClick={()=>track("secondary_click")}>
            <span className="lab-open-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m4 5 7 7-7 7m9-1h8"/></svg></span>
            <span><strong>{user ? "Open full SkyLab workspace →" : "Try SQL free →"}</strong><small>Run the retail sales query in SkyLab</small></span>
          </Link>
        </div>}
      </div>
      {campus&&<><CampusEnquiry inline/><Link className="portal-button campus-more" to="/colleges/bootcamps">Explore bootcamps {arrow}</Link></>}
      {campus ? <div className="portal-proof">
        <p>₹0 cost to college · 72-hour campus rollout · Department-wise TPO &amp; NAAC Skill Report</p>
      </div> : <LearnerProof/>}
    </div>
  </div></section>
}

function Journey(){
  return <section id="how-it-works" className="stone"><div className="portal-width">
      <p className="portal-label">01 / How It Works</p>
      <h2>From a workshop to <em>your portfolio.</em></h2>
      <ol className="portal-steps">{[
        ["Join the 2-Day Live Workshop","Start with a retail dataset. Work out which orders count towards sales and why."],
        ["Build & Ship Inside SkyLab","Run the query, check the totals and publish a mini-app that explains the result."],
        ["Senior Engineer PR & SQL Reviews","Open a pull request. Fix the issues your reviewer flags and show the test that caught each one."],
        ["GitHub Portfolio + Mock Interviews","Document your decisions on GitHub. Practise explaining them in the full track’s three mock interviews."],
      ].map(([title,body],i)=><li key={title}><Photo src={siteMedia.steps[i]}/><span className="portal-label">0{i+1}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
  </div></section>
}

function AudiencePaths(){
  return <section id="what-you-get"><div className="portal-width">
    <p className="portal-label">05 / Built for Graduates &amp; Working Pros</p>
    <h2>What <em>you receive.</em></h2>
    <div className="portal-pair">
      <article>
        <Photo src={siteMedia.graduates} alt="Learner studying code at a laptop"/>
        <span className="programme-badge">Weekday evenings + Sat–Sun</span>
        <h3>Graduates &amp; Freshers</h3>
        <ul>
          <li>Shareable project portfolio</li>
          <li>Apply what you learn to a project in your chosen field.</li>
          <li>Earn a verifiable Skylent credential on completion.</li>
          <li>Prepare for placements by explaining your work in interviews.</li>
        </ul>
        <div className="programme-delivery"><ProgrammeIcon name="credential"/>Verifiable credential</div>
        <Link to="/programmes?audience=Graduate" className="portal-button">Explore graduate courses →</Link>
      </article>
      <article>
        <Photo src={siteMedia.professionals} alt="Professional working on a laptop at home"/>
        <span className="programme-badge">Sat–Sun only · No weekday sessions</span>
        <h3>Working Professionals</h3>
        <ul>
          <li>Industry-grade capstone with structured mentor feedback</li>
          <li>Refine your work and explain the decisions behind it.</li>
          <li>Turn a project decision into a case study for your next role.</li>
          <li>Practise a role switch in 3 mock interviews on the full career track.</li>
        </ul>
        <div className="programme-delivery"><ProgrammeIcon name="review"/>Structured mentor review</div>
        <Link to="/programmes?audience=Working+Pro" className="portal-button">Explore professional courses →</Link>
      </article>
    </div>
  </div></section>
}

export function FoundingHome(){
  const catalogue=useProgrammes()
  const {hash,key,search}=useLocation()
  useEffect(()=>{
    const pathway=new URLSearchParams(search).get("pathway")
    if((!hash&&!/^[0-3]$/.test(pathway??""))||catalogue.status==="loading")return
    const aliases:Record<string,string> = {tuition:"programmes",featured:"programmes",goals:"programmes",trust:"faqs",courses:"programmes"}
    const id=hash.slice(1)||"programmes"
    const target=document.getElementById(aliases[id]??id)
    if(!target)return
    let cancelled=false
    void document.fonts.ready.then(()=>{
      if(!cancelled)target.scrollIntoView({block:"start",behavior:"instant"})
    })
    return ()=>{cancelled=true}
  },[hash,key,search,catalogue.status])
  return <PortalShell>
    <Hero loading={catalogue.status==="loading"} offer={catalogue.items.find(item=>item.tuition_slot==="workshop")}/>
    <Journey/>
    <Programmes catalogue={catalogue}/>
    <div className="portal-width"><ToolStrip/></div>
    <ModuleStudio catalogue={catalogue}/>
    <SkyLab/>
    <PublishedProof/>
    <PublishedProof campus/>
    <AudiencePaths/>
    <LearnerFAQs/>
  </PortalShell>
}
function Diagnostic() {
  const catalogue=useProgrammes()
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
    {!started?<form className="fl-panel fl-lead" onSubmit={begin}><h2>Start your free diagnostic</h2><div className="fl-form-grid"><label>Full name<input required maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>Email<input required type="email" maxLength={200} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Mobile number<input required type="tel" minLength={10} maxLength={20} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)}/></label><label>College / role<input required maxLength={120} value={role} onChange={e=>setRole(e.target.value)}/></label></div><TermsConsent checked={accepted} onChange={setAccepted} action="starting the diagnostic"/><button className="fl-button" disabled={!accepted||capture==="sending"} type="submit">{capture==="sending"?"Starting…":"Start 15-minute diagnostic"} {arrow}</button></form>:!done?<div className="fl-panel"><div className="fl-question-top"><span>{q.domain}</span><strong>Question {step+1} of {questions.length}</strong></div><progress value={step+1} max={questions.length}/><h2 ref={heading} tabIndex={-1}>{q.prompt}</h2><div className="fl-question-options" role="group" aria-label="Choose an answer">{q.options.map((option,index)=><button type="button" key={option} aria-pressed={answers[step]===index} onClick={()=>setAnswers(old=>({...old,[step]:index}))}>{option}</button>)}</div><div className="fl-row fl-space"><button className="fl-button fl-secondary" type="button" disabled={step===0} onClick={()=>setStep(v=>v-1)}>Back</button><button type="button" className="fl-button" disabled={answers[step]===undefined} onClick={()=>step===questions.length-1?void complete():setStep(v=>v+1)}>{step===questions.length-1?"See my feedback":"Next question"} {arrow}</button></div></div>:<div className="fl-panel"><p className="fl-kicker">Your readiness breakdown</p>{resultStatus==="saving"&&<p role="status" className="fl-note">Saving your practice result…</p>}{resultStatus==="saved"&&<p role="status" className="fl-success">Practice result saved. Reference: <strong>{resultRef}</strong></p>}{resultStatus==="failed"&&<div role="alert" className="fl-batch"><p>Your result is shown below, but storage could not be confirmed.</p><button type="button" className="fl-button fl-secondary" onClick={()=>void complete()}>Retry saving result</button></div>}<h2 ref={heading} tabIndex={-1}>{count} of {questions.length} correct</h2><p>This reflects your responses to these twelve questions only. It is not a percentile, credential, portfolio credential or employment-readiness score.</p><div className="fl-result-domains">{["Data & analytics","Product & business","Applied AI & automation"].map(domain=>{const indices=questions.map((item,index)=>({item,index})).filter(({item})=>item.domain===domain);const n=indices.filter(({item,index})=>answers[index]===item.correct).length;return <div key={domain}><strong>{domain}</strong><span>{n}/{indices.length}</span><progress value={n} max={indices.length}/></div>})}</div><div className="fl-recommendation"><strong>Suggested next step</strong><p>{suggested?"Explore "+suggested+" based on your strongest practice domain.":"Explore all tracks and choose based on your goals."} This is a study suggestion, not an aptitude or hiring decision.</p><Recommendation catalogue={catalogue} correct={count} total={questions.length}/></div><h3>Review your answers</h3><div className="fl-review-list">{questions.map((item,index)=><details key={item.prompt}><summary>{answers[index]===item.correct?"Correct":"Review"} · {item.domain} · Q{index+1}</summary><p>{item.prompt}</p><p><strong>Correct answer:</strong> {item.options[item.correct]}</p><p>{item.explanation}</p></details>)}</div><div className="fl-row"><Action to="/sprint">Explore live workshop {arrow}</Action><WhatsApp message="Hello Skylent, I completed the skill diagnostic and would like guidance."/><Action to="/programmes" secondary>Explore skills</Action><button type="button" className="fl-text-link" disabled={resultStatus==="saving"} onClick={()=>{attempt.current="";setResultRef("");setResultStatus("idle");setAnswers({});setStep(0);setDone(false)}}>Start again</button></div></div>}
  </div></section></Shell>
}

function CampusEnquiry({inline=false}:{inline?:boolean}) {
  const [designation,setDesignation]=useState("")
  const [size,setSize]=useState("")
  const [query]=useSearchParams()
  const bootcamp=query.get("intent")==="bootcamp"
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
      const title=inline?"Request 1-Page MoU / Book Campus Demo":bootcamp?"Schedule on-campus AI & Data Bootcamp":"Schedule campus call"
      const result=await sendEnquiry({kind:"institution",name,email,phone:phone.trim()||undefined,acceptedTerms:true,message:["Founding launch: "+title,"Organisation: "+org.trim(),inline?"Designation: "+designation+" · Batch size: "+size:message.trim()].filter(Boolean).join("\n\n")})
      if(!result?.id)throw new Error("No enquiry reference came back. Please contact Skylent.")
      setState({status:"sent",message:result.id})
    }catch(error){setState({status:"failed",message:enquiryErrorMessage(error)})}
    finally{busy.current=false}
  }
  return <div id="campus-request" className="fl-panel fl-lead"><p className="fl-kicker">Partnership enquiry</p><h2>{inline?<>Request 1-Page MoU <br/>/ Book Campus Demo</>:bootcamp?"Plan the AI & Data Bootcamp":"Schedule a campus call"}</h2>
    {state.status==="sent"?<><p ref={statusRef} tabIndex={-1} role="status" className="fl-success">Enquiry received. Reference: <strong>{state.message}</strong></p><p>Keep this reference for follow-up. The team can discuss the pilot scope with you.</p><button className="fl-button fl-secondary" type="button" onClick={()=>{setName("");setEmail("");setPhone("");setOrg("");setMessage("");setDesignation("");setSize("");setAccepted(false);setState({status:"idle"})}}>Send another enquiry</button></>:<form onSubmit={submit} aria-busy={state.status==="sending"}>
      <div className="fl-form-grid">
        {inline && <>
          <label>Designation<select required value={designation} onChange={e=>setDesignation(e.target.value)}>
            <option disabled value="">Choose role</option>{["TPO","Dean","HOD","Principal"].map(role=><option key={role}>{role}</option>)}
          </select></label>
          <label>Student batch size<input type="number" min={1} max={100000} required inputMode="numeric" value={size} onChange={e=>setSize(e.target.value)}/></label>
        </>}
        <label>Full name<input required maxLength={120} value={name} autoComplete="name" onChange={e=>setName(e.target.value)}/></label><label>Email<input required type="email" maxLength={200} value={email} autoComplete="email" onChange={e=>setEmail(e.target.value)}/></label><label>Phone (optional)<input type="tel" maxLength={20} value={phone} autoComplete="tel" onChange={e=>setPhone(e.target.value)}/></label><label>College / institution<input required maxLength={120} value={org} autoComplete="organization" onChange={e=>setOrg(e.target.value)}/></label></div>
      {!inline&&<label>Department, cohort size and preferred call times (IST)<textarea rows={4} maxLength={1200} required value={message} onChange={e=>setMessage(e.target.value)}/></label>}
      <TermsConsent checked={accepted} onChange={setAccepted} action="sending the enquiry"/>
      {state.status==="failed"&&<p ref={statusRef} tabIndex={-1} role="alert" className="fl-error">{state.message}</p>}
      <button className="fl-button" type="submit" disabled={state.status==="sending"||!accepted}>{state.status==="sending"?"Sending…":inline?"Request MoU & demo":"Request campus call"} {arrow}</button>
      {!inline&&<p className="fl-note">No payment is collected through this form. You can also contact us directly.</p>}
    </form>}
    {inline&&<p className="fl-note">We’ll reply with the proposal and arrange a demo time.</p>}
  </div>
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

function Sprint(){
  const origin=catalogueOrigin(useLocation().state)
  const [params]=useSearchParams()
  const offer=foundingOfferForKey(params.get("track"))
  const catalogue=useProgrammes()
  const programmes=catalogue.items.filter(p=>p.tuition_slot==="workshop"||p.tuition_slot==="builder")
  const item=programmes.find(p=>p.checkout_slug===offer.slug&&p.fee_inr===offer.fee)
  const availability=useConfirmedBatch(offer)
  const {loading}=availability
  return <Shell><section className="fl-subpage batch-page"><div className="fl-wrap">
    {catalogue.status==="loading" || (catalogue.status==="ready" && loading)
      ? <CatalogueSkeleton label="Checking batch availability"/> : <Loading catalogue={catalogue}/>}
    {origin&&<Link className="pc-link" to={origin}>← Back to results</Link>}
    {!loading&&<nav className="fl-track-tabs" aria-label="Workshop and project programme type">{programmes.map(p=>
      <Link key={p.id} to={p.tuition_slot==="workshop"?"/sprint":"/sprint?track=deployment"} aria-current={item?.id===p.id?"page":undefined}>
        {p.tuition_slot==="workshop"?"2-Day Weekend Workshop":"6-Week Builder Sprint"}
      </Link>)}</nav>}
    {catalogue.status==="ready"&&!loading&&!item&&<p role="status">This batch is unavailable. <Link to="/programmes">Explore programmes →</Link></p>}
    {item&&!loading&&<SprintOffer key={item.id+item.revision} item={item} offer={offer} availability={availability}/>}
  </div></section></Shell>
}

function SprintQuestions({title, workshop}:{title:string;workshop:boolean}){
  const questions=[
    ["Will I get a recording?", "Recording access is unconfirmed. Plan to attend live and check the batch details before paying."],
    ["What should I know beforehand?", workshop ? "It helps to know how to read rows and columns. You can practise a first query in the free SQL lab." : "Practise using GitHub and bring a small project you can test and explain."],
    ["How do I set up my laptop?", "Use a current browser and a stable connection. Open the SQL practice lab to test SkyLab before the session. You don’t need a local database for this exercise."],
    ["How do I request a refund?", "Email support@skylent.live with your payment reference within 24 hours of Session 1 to request a full refund."],
    ["Will I receive a certificate?", "Check the confirmed batch terms for eligibility and completion requirements. This sample shows the layout only."],
  ]
  return <section className="sprint-questions" aria-labelledby="workshop-faq">
    <div><h2 id="workshop-faq">Before you join</h2>
      <div className="fl-faq">{questions.map(([question,answer])=><details key={question}>
        <summary>{question}</summary><p>{answer}</p>
      </details>)}</div>
    </div>
    <figure>
      <figcaption>Sample Certificate Preview</figcaption>
      <div className="sprint-sample">
        <div className="certificate-header">
          <div className="certificate-brand"><img src="/skylent-purple-mark.svg" width="26" height="26" alt=""/>SKYLENT</div>
          <span>Sample preview</span>
        </div>
        <h3>Certificate of Completion</h3>
        <p>Presented to</p>
        <strong className="certificate-name">Learner Name</strong>
        <p>for completing <strong>{title}</strong></p>
        <p className="certificate-skills">{workshop
          ? "SQL · Data Reconciliation · GitHub Portfolio"
          : "Project Planning · Code Review · Deployment"}</p>
        <div className="certificate-issuer">
          <div><strong>{CONTACT.company}</strong><small>Authorised signatory</small></div>
          <ProgrammeIcon name="credential"/>
        </div>
      </div>
      <p className="certificate-note">Sample only · No credential issued</p>
      <Link className="fl-text-link" to="/verify">Verify an issued certificate →</Link>
    </figure>
  </section>
}

function SprintOffer({item,offer,availability}:{item:Programme;offer:FoundingOffer;availability:ReturnType<typeof useConfirmedBatch>}){
  const {batch,loading}=availability
  const location=useLocation()
  useEffect(()=>{
    if(!loading&&location.hash==="#internship-sprint")document.getElementById("internship-sprint")?.scrollIntoView()
  },[loading,location.hash])
  const workshop=offer.key==="applied"
  const interest=item.title+" · "+batchDate(item)
  const [updates,setUpdates]=useState(false)
  return <>
    <div className="closed-batch sprint-hero">
      <div>
        <p className="fl-kicker">{batch?"Enrol Now":"Admissions Open Soon"}</p>
        {workshop && <p className="sprint-name">{item.title}</p>}
        <h1>{workshop ? "Build a retail data mini-app with SQL" : item.title}</h1>
        <p className="batch-timing">{batchDate(item)} · {batch?"Fee":"Expected fee"} {money(item.fee_inr)}</p>
        {batch?<p>{batch.hostName} · {new Date(batch.startTime).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",timeStyle:"short"})} IST · Live online</p>:<p>Sales not open yet — no seat reserved</p>}
        {batch?<Link data-track-enrol className="fl-button sprint-direct" to={"/checkout?kind=workshop&slug="+offer.slug}>Enrol Now · {money(offer.fee)} →</Link>:
          <button type="button" className="fl-button jump-update" data-track-enrol onClick={()=>setUpdates(true)}>Request a batch →</button>}
        <Syllabus item={item}/>
        <h3>What you’ll build &amp; walk away with</h3>
        <ul className="programme-outcomes">{[...new Set([...item.key_outcomes,item.capstone_project.title])].slice(0,3).map(t=><li key={t}>{t}</li>)}</ul>
      </div>
      <div id="updates">{batch?<SprintCheckout key={offer.key} offer={offer}/>:
        <div className="fl-panel fl-lead">
          <h2>Ask about the next batch</h2>
          <p>Send a free request. We’ll confirm the dates and availability before you pay.</p>
          <div className="sprint-options">
          <button type="button" className="fl-button" data-track-enrol onClick={()=>setUpdates(true)}>Request a batch →</button>
          {updates&&<Dialog enquiry title={item.title} close={()=>setUpdates(false)}>
            <p>{batchDate(item)} · {money(item.fee_inr)}</p>
            <VisitorEnquiry interest={interest} intent="enrolment"/>
          </Dialog>}
          <a className="fl-text-link" target="_blank" rel="noopener noreferrer" href={whatsappUrl("Please send me updates about "+interest)}>WhatsApp enquiry ↗</a>
          </div>
        </div>}
        <CoursePhoto item={item} eager/>
      </div>
    </div>
    <div className="sprint-plan">
      <div>
        <p className="fl-kicker">Hands-on plan</p>
        <h2>{workshop?"Your workshop weekend":"Your six-week sprint"}</h2>
        {item.curriculum_modules.map(m=><article key={m.period}>
          <p className="fl-kicker">{m.period}</p><h3>{m.title}</h3><ul className="programme-outcomes">{m.topics.map(topic=><li key={topic}>{topic}</li>)}</ul>
        </article>)}
      </div>
      <aside>
        <p className="fl-kicker">Before you start</p>
        <h3>Session timings</h3>
        <p>{batch ? "First session · "+new Date(batch.startTime).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"})+" IST"
          : batchDate(item)+" · Session times in IST to be confirmed."}</p>
        <h3>Prerequisites</h3>
        <p>{workshop?"Bring a laptop with an up-to-date browser. We’ll start with a table of sales and returns.":"Bring a project idea or brief, a laptop and a GitHub account. Be ready to share a change for review."}</p>
        <h2>100% refund within 24 hours</h2>
        <p>Email <a href="mailto:support@skylent.live">support@skylent.live</a> with your payment reference within 24 hours of Session 1 for a full refund, no questions asked.</p>
        <h3>What your mentor reviews</h3>
        <p>{workshop?"Your mentor checks the sales query, how you handle refunds and whether your mini-app explains the totals.":"A senior engineer checks your project plan, test results and changes after review. Any client work needs the client’s approval."}</p>
        <Link className="fl-text-link" to="/terms#enrolment">Payment and refund terms →</Link>
      </aside>
    </div>
    <BuildShowcase item={item}/>
    <div className="lesson-screen fl portal"><SkyLab standalone/></div>
    <PublishedProof/>
    <MentorRoster workshop/>
    <SprintQuestions title={item.title} workshop={workshop}/>
      {offer.key==="deployment"&&<section id="internship-sprint" aria-labelledby="internship-heading">
        <h3 id="internship-heading">Internship Sprint</h3>
        <p>Ask whether a Builder Sprint project fits your college’s internship requirements. Share your department, timetable and project brief before enrolling. Skylent does not award degrees or academic credit. Your college must approve any internship recognition.</p>
        <WhatsApp message="Hello Skylent, I’d like to discuss an Internship Sprint project with my college.">Ask about an Internship Sprint</WhatsApp>
        <Callback interest="Internship Sprint" campus/>
      </section>}
  </>
}

function CampusOverview(){
  const catalogue=useProgrammes()
  return <PortalShell campus>
    <Hero campus offer={catalogue.items.find(p=>p.tuition_slot==="campus")}/>
    <PublishedProof campus/>
    <CampusPlan fee={campusRegistration(catalogue.items.find(p=>p.tuition_slot==="campus"))}/>
    <CampusValueBlock/>
    <section id="campus-questions"><div className="portal-width">
      <h2>Planning a visit?</h2>
      <CampusFAQs/>
      <Link className="portal-button" to="/colleges/contact">Speak with the founder →</Link>
    </div></section>
  </PortalShell>
}
// Suggested teaching sequence, distinct from the published timetable and programme fees.
const practiceHours = [
  ["Inspect sales and returns records", "Clean duplicates and document missing values",
   "Query net sales in SQL", "Draft an AI summary of the results",
   "Check each figure against the query", "Submit the corrected summary and notebook"],
  ["Test the assistant on returns", "Fix errors and add a regression case",
   "Deploy the project and share its URL", "Document the method in the repository",
   "Demonstrate a decision using the results", "Complete the practical assessment"],
]

function Bootcamps(){
  const catalogue=useProgrammes()
  const rows=catalogue.items.filter(p=>p.type==="campus_bootcamp")
  const campus=rows.find(item=>item.tuition_slot==="campus")
  return <PortalShell campus>
    <section className="pc-heading stone"><div className="portal-width">
      <p className="portal-label">Campus partnerships / Bootcamps</p>
      <h1>AI &amp; data <em>on campus.</em></h1>
      <p>₹0 cost to college · {campusRegistration(campus)} per student for optional certificate and project registration.</p>
    </div></section>
    <Loading catalogue={catalogue}/>
    {rows.map(item=><section key={item.id} className="pc-bootcamp"><div className="portal-width">
      <p className="portal-label">{item.duration_label} · On campus</p>
      <h2>{item.title}</h2><p>{item.short_summary}</p>
      {item.tuition_slot==="campus"&&<p className="campus-date">Your college chooses the workshop dates with Skylent.</p>}
      <div className="portal-pair">{item.curriculum_modules.map((m,i)=><article key={i}>
        <p className="portal-label">{m.period}</p><h3>{m.title}</h3>
        {m.topics.map((text,j)=><p key={j}>{text}</p>)}
        {item.tuition_slot==="campus"&&practiceHours[i]&&<>
          <h4>Suggested hour-by-hour plan</h4>
          <ol className="campus-hours">{practiceHours[i].map((task,j)=><li key={task}>
            <span className="portal-label">Hr {String(i*6+j+1).padStart(2,"0")}</span>{task}
          </li>)}</ol>
        </>}
        <p><strong>Output</strong> · {m.deliverable}</p>
      </article>)}</div>
      <div className="pc-browse"><Link to={"/programmes/"+item.slug}>Project details →</Link><Link to="/colleges/contact">Schedule a campus call →</Link></div>
    </div></section>)}
    <section className="stone"><div className="portal-width"><Link className="portal-button" to="/colleges/tpo-report">View the batch report →</Link></div></section>
  </PortalShell>
}

function Rollout(){
  return <PortalShell campus>
    <section className="pc-heading stone"><div className="portal-width">
      <p className="portal-label">Campus partnerships / Rollout</p><h1>72 hours to <em>campus delivery.</em></h1>
      <p>The rollout starts once the college and Skylent confirm dates and a faculty coordinator.</p>
    </div></section>
    <section><div className="portal-width">
      <h2>From confirmation to <em>the first session.</em></h2>
      <ol className="portal-steps">
        <li><span className="portal-label">01 / 0–24 hrs</span><h3>Agree the scope</h3><p>Confirm departments, cohort size, venue and the responsibilities of the college and Skylent.</p></li>
        <li><span className="portal-label">02 / 24–48 hrs</span><h3>Open registration</h3><p>Share the optional registration link, collect consent and arrange project access.</p></li>
        <li><span className="portal-label">03 / 48–60 hrs</span><h3>Run a lab check</h3><p>Test Wi-Fi, projector and browser access with faculty. Run the practice dataset on a student computer.</p></li>
        <li><span className="portal-label">04 / 60–72 hrs</span><h3>Start the bootcamp</h3><p>Start the first session and share initial attendance. The final TPO report follows both workshop days and project review.</p></li>
      </ol>
    </div></section>
    <section className="stone"><div className="portal-width portal-pair">
      <article><h2>Lab checklist</h2><ul><li>Hall or computer lab with a projector</li><li>Computers with a modern browser and reliable internet</li><li>A faculty coordinator and confirmed timetable</li></ul></article>
      <article><h2>MoU process</h2><p>Request the proposal, review the timetable, registration terms and reporting scope together, then route the agreed MoU to both authorised signatories before delivery.</p>
      <div className="pc-browse"><Link to="/colleges/contact">Request a call →</Link></div></article>
    </div></section>
    <section><div className="portal-width portal-split"><div><p className="portal-label">Before the visit</p><h2>Planning <em>with faculty.</em></h2></div><CampusFAQs/></div></section>
  </PortalShell>
}
function CampusFAQs(){
  return <div className="fl-faq">
          <h3>FAQs for TPOs &amp; principals</h3>
          {[
            ["What does the college pay?","The college pays ₹0. See the bootcamp page for the current optional registration fee."],
            ["What should our department arrange?","Arrange a hall or lab with a projector, Wi-Fi and computers for students. Nominate a faculty coordinator."],
            ["How soon can we start?","Allow 72 hours from date confirmation to the first on-campus session for registration and setup."],
            ["What does the placement cell receive?","The report summarises participation, project evidence, skill gaps and suggested practice for the department."],
            ["Can the report support NAAC documentation?","Your team can include the attendance record, session plan and assessment evidence in its internal review. The report does not certify NAAC compliance."],
          ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
}

function CampusContact(){
  return <PortalShell campus>
    <section className="pc-heading"><div className="portal-width"><p className="portal-label">Campus partnerships / Contact</p><h1>Speak with <em>the founder.</em></h1></div></section>

    <section id="campus-faq" className="stone"><div className="portal-width portal-split">
      <div>
        <p className="portal-label">Campus proposal desk</p>
        <h2>Plan your <em>campus visit.</em></h2>
        <p>Share your department, batch size and preferred dates with Tarini Prasad Tripathy, Founder &amp; MD.</p>
        <address>
          <a href={whatsappUrl("Hi Skylent, I’d like to arrange a campus visit.")} className="portal-button campus-whatsapp" target="_blank" rel="noopener noreferrer">WhatsApp Founder · +91 {CONTACT.phone}</a>
          <a href={"mailto:"+CONTACT.ceo}>{CONTACT.ceo}</a>
          <a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a>
        </address>
        <a href={CAMPUS_PROPOSAL} className="portal-button" download>Download college proposal ↓</a>
        <CampusFAQs/>
        <Link className="fl-text-link" to="/labs/sql-practice?task=returns&from=college">Try the student SQL lab {arrow}</Link>
      </div>
      <CampusEnquiry/>
    </div></section>
  </PortalShell>
}

export default function FoundingLaunchPage(){
  const location=useLocation()
  const pathname=location.pathname.replace(/\/$/,"")
  if(pathname==="/diagnostic")return new URLSearchParams(location.search).get("mode")==="full"?<Diagnostic/>:<QuickCheck/>
  if(pathname==="/sprint")return <Sprint/>
  if(pathname==="/colleges")return <CampusOverview/>
  if(pathname==="/colleges/bootcamps")return <Bootcamps/>
  if(pathname==="/colleges/rollout")return <Rollout/>
  if(pathname==="/colleges/contact")return <CampusContact/>
  if(pathname==="/colleges/tpo-report")return <PortalShell campus>
    <section className="pc-heading"><div className="portal-width"><p className="portal-label">Placement cell / Documentation</p>
      <h1>Department <em>readiness reports.</em></h1><p>Review an illustrative report for each department. The campus team receives attendance, assessment evidence and project links for its records.</p></div></section>
    <Report/>
  </PortalShell>
  if(pathname==="/skylab")return <PortalShell><CourseSkyLab>
    <section className="pc-heading"><div className="portal-width"><p className="portal-label">For Individuals / SkyLab</p>
      <h1>Practise in <em>your browser.</em></h1><p>Run SQL against sample data, then see how a senior engineer reviews a pull request.</p>
      </div></section>
    <SkyLab standalone/>
  </CourseSkyLab></PortalShell>
  return <FoundingHome/>
}
