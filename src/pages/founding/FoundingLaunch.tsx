import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { CareerHeader, CareerFooter, whatsappUrl } from "@/components/CareerPublicChrome"
import { useSiteContent } from "@/hooks/useSiteContent"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { catalogueCardRows, orderCatalogueRows } from "@/components/programme/catalogue-presentation"
import { CAREER_PATHWAYS, featuredCareerRows, hasWeekendLiveFormat, type CareerPathway } from "@/components/programme/career-marketing"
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
function CareerOverview(){
  return <aside className="fl-pathway-overview" aria-label="Career Pathways Overview">
    <div className="fl-pathway-head"><div><p className="fl-kicker">Find your direction</p><h2>Career Pathways Overview</h2></div><span>04 tracks</span></div>
    <ul className="fl-pathway-list">{CAREER_PATHWAYS.map(path=><li key={path.key}><span className="fl-pathway-icon"><PathwayIcon kind={path.key}/></span><div><strong>{path.title}</strong><p>{path.short}</p></div><Link to={"/#programmes"} aria-label={"Explore "+path.title}>{arrow}</Link></li>)}</ul>
    <div className="fl-pathway-foot"><div><strong>Live mentor review</strong><span>On confirmed mentor-led batches</span></div><div><strong>Weekend / weekday options</strong><span>Check published schedules</span></div></div>
  </aside>
}
function Offerings(){
  const {content}=useSiteContent()
  const courses=useCatalogCourses(),programmes=useCatalogPrograms()
  const location=useLocation()
  const [audience,setAudience]=useState<"all"|"grad"|"working">("all")
  useEffect(()=>{const value=new URLSearchParams(location.search).get("audience");setAudience(value==="grad"||value==="working"?value:"all")},[location.search])
  const loading=courses.loading||programmes.loading
  const confirmed=!loading&&!courses.offline&&!programmes.offline
  const featured=featuredCareerRows(orderCatalogueRows(catalogueCardRows(programmes.data??[],courses.data??[]),content.cataloguePresentation.featuredKeys))
  const offers=useCatalogueOffers(featured.map(item=>item.row),confirmed)
  const rows=featured.filter(({row})=>audience!=="working"||hasWeekendLiveFormat(row))
  const audiences=[["all","All Programmes"],["grad","For Grad Students (Job-Ready)"],["working","For Working Professionals (Weekend Live)"]] as const
  return <section id="programmes" className="fl-section fl-offerings"><div className="fl-wrap">
    <div id="offerings"><SectionHead label="Career programmes" title="Choose the career you want to build." description="Explore published courses and programmes, compare current fees and choose the right learning path for your goals."/></div>
    <div className="fl-audience-filters" role="group" aria-label="Filter programmes by audience">{audiences.map(([key,label])=><button key={key} type="button" aria-pressed={audience===key} onClick={()=>setAudience(key)}>{label}</button>)}</div>
    <p className="fl-pathway-note">Tools, roles and capstones below describe pathway goals, not guaranteed course coverage or hiring outcomes. Check each published curriculum, teaching mode and confirmed schedule before enrolling.</p>
    {loading?<p className="fl-catalogue-state" role="status">Loading published programmes…</p>:!confirmed?<div className="fl-catalogue-state" role="status">Current programme availability could not be confirmed. <button type="button" className="fl-text-link" onClick={()=>{void courses.reload();void programmes.reload()}}>Try again</button></div>:rows.length?<div className="fl-career-grid">{rows.map(({row,path})=>{const quote=offers.get(row);const weekend=hasWeekendLiveFormat(row);return <article key={row.key} data-pathway={path.key} className="fl-career-card">
      <div className={"fl-career-visual fl-visual-"+path.key}><PathwayIcon kind={path.key}/><span>{path.short}</span></div>
      <div className="fl-career-copy"><p className="fl-audience-tag">{weekend?"Grad · Working Pro · Weekend Live":"Grad · Working Pro"}</p><h3>{path.title}</h3>{row.title!==path.title&&<p className="fl-actual-listing">Published as: {row.title}</p>}<p>{path.description}</p>
      <div className="fl-tools" aria-label="Pathway tools">{path.tools.map(tool=><span key={tool}>{tool}</span>)}</div>
      <div className="fl-career-target"><strong>Target roles</strong><p>{path.roles.join(" · ")}</p></div>
      <div className="fl-career-target"><strong>Capstone goal</strong><p>{path.capstone}</p></div>
      <dl className="fl-career-facts"><div><dt>Duration</dt><dd>{row.duration.trim()||"See curriculum"}</dd></div><div><dt>Mode</dt><dd>{row.format.trim()||"Confirm schedule"}</dd></div></dl>
      <p className="fl-career-fee" role="status">{quote.status==="open"?money(quote.price):quote.status==="loading"?"Checking current fee…":quote.status==="closed"?"Enrolment not open":"Fee unavailable"}</p>
      {quote.status==="unavailable"&&<button type="button" className="fl-text-link" onClick={offers.retry}>Retry fee</button>}
      <div className="fl-card-actions"><Action to={row.href} secondary>View Curriculum {arrow}</Action>{quote.status==="open"&&<Action to={"/checkout?"+new URLSearchParams({kind:row.selection.kind,slug:row.slug}).toString()}>Enroll {arrow}</Action>}</div></div></article>})}</div>:<div className="fl-catalogue-state" role="status">{audience==="working"?"No weekend-live career programmes are confirmed in the current catalogue. Check the workshop schedule or explore all available formats.":"No matching published career programmes are available right now. Explore the catalogue or ask us about upcoming tracks."}{audience==="working"&&<div className="fl-row"><button type="button" className="fl-text-link" onClick={()=>setAudience("all")}>Show all programmes</button><Link className="fl-text-link" to="/sprint">View workshop schedule {arrow}</Link></div>}</div>}
    <div className="fl-catalogue-bottom"><Action to="/programmes" secondary>Explore all programmes {arrow}</Action></div>
  </div></section>
}
function StartSmall(){
  return <section id="start-small" className="fl-section"><div className="fl-wrap"><SectionHead label="Start small" title="Find your fit before you commit." description="A free assessment and a practical short workshop make it easier to choose your next step."/>
    <div className="fl-entry-grid">
      <article className="fl-offer"><div className="fl-offer-art"><OfferIcon type="diagnostic"/><span>12 questions<br/>Self-paced</span></div><div className="fl-offer-body"><h3>Free Skill Assessment</h3><p className="fl-price">Free</p><p>Check your current readiness across data, AI and product reasoning. Get practical feedback, not an employment score.</p><Action to="/diagnostic">Start Free Assessment {arrow}</Action></div></article>
      <article className="fl-offer"><div className="fl-offer-art"><OfferIcon type="applied"/><span>2 days<br/>Live online</span></div><div className="fl-offer-body"><h3>2-Day Live Weekend Workshop</h3><p className="fl-price">₹499</p><p>Build a guided hands-on project with mentor review in a confirmed live batch. Check the next available dates before paying.</p><Action to="/sprint">Explore Weekend Workshop {arrow}</Action></div></article>
    </div>
  </div></section>
}
function WhySkylent(){
  const steps=[
    ["01","Live Industry-Led Sessions","Structured concepts and live Q&A on confirmed mentor-led programmes."],
    ["02","Hands-On Projects in SkyLab","Practise with datasets, code and product specifications in supported workspaces."],
    ["03","Senior Mentor Review","Receive actionable feedback on your actual work when review is included."],
    ["04","Portfolio & Interview Readiness","Prepare work samples, your resume, GitHub/portfolio and interview practice."],
  ]
  return <section id="why-skylent" className="fl-section fl-why"><div className="fl-wrap">
    <div id="how-it-works"><SectionHead label="How Skylent prepares you" title="From learning to career readiness." description="Build practical skills, practise consistently and prepare to demonstrate your work."/></div>
    <div id="experience" className="fl-career-steps">{steps.map(([n,title,description])=><article key={n}><span>{n}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
    <div id="skylab" className="fl-why-bottom"><div><h3>Practise in SkyLab.</h3><p id="skyai">Explore supported projects and programme-linked SkyAI guidance.</p></div><Action to="/labs" secondary>Explore SkyLab Workspace {arrow}</Action></div>
  </div></section>
}
function Partners(){
  return <section id="partners" className="fl-section fl-institutional"><div className="fl-wrap fl-campus-band"><div><SectionHead label="For Colleges & TPOs" title="Zero-Cost Campus Bootcamps & Placement Readiness" description="Partner with Skylent for 2-day hands-on AI & Data campus workshops (₹499 per participating student, zero cost to the college), student skill diagnostic reports for TPOs and practical project outcomes. Agree dates, supervision and participation terms before launch."/><div className="fl-row"><a className="fl-button" href="/skylent-college-pilot.pdf" download>Download Campus Proposal PDF {arrow}</a><a className="fl-button fl-secondary" href="https://wa.me/919114441122" target="_blank" rel="noopener noreferrer">Discuss Campus Pilot on WhatsApp {arrow}</a></div><Link className="fl-text-link fl-campus-details" to="/colleges">Explore the campus pilot {arrow}</Link></div>
    <div className="fl-campus-summary"><p className="fl-kicker">For placement teams</p><strong>₹0</strong><p>Institutional fee for the agreed introductory pilot</p><ul><li>2-day practical AI & Data workshops</li><li>Skill assessment reports with consent</li><li>Project outputs and feedback</li></ul></div>
  </div></section>
}
// Only explicitly published, named profiles are eligible for the trust section.
function linkedInProfile(href?:string) {
  try {
    const url=new URL(href??"")
    return url.protocol==="https:" && ["linkedin.com","www.linkedin.com"].includes(url.hostname) && /^\/in\/[^/]+\/?$/.test(url.pathname) && !url.username && !url.password ? url.href : null
  } catch { return null }
}
function TrustPortrait({image,name,className}:{image:{src:string;alt:string}|null|undefined;name:string;className:string}) {
  const [failedSrc,setFailedSrc]=useState<string|null>(null)
  const initials=name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase()
  return image && failedSrc!==image.src
    ? <img className={className} src={image.src} alt={image.alt} loading="lazy" decoding="async" width={88} height={88} onError={()=>setFailedSrc(image.src)}/>
    : <span className={className+" fl-person-initials"} aria-hidden="true">{initials}</span>
}
function Trust() {
  const {content,source,unavailable}=useSiteContent()
  const published=source==="published"&&!unavailable
  const cards=published?content.mentors.cards:[]
  const founder=cards.find(card=>card.id==="founder-tarini"&&card.name==="Tarini Prasad Tripathy")
  const founderLinkedIn=linkedInProfile(founder?.link?.href)
  const mentors=content.sections.mentors.visible?cards.filter(card=>card.id.startsWith("industry-mentor-")&&card.image&&card.role.trim()&&card.bio.trim()).slice(0,3):[]
  return <section id="trust" className="fl-section"><div className="fl-wrap fl-trust"><div><p className="fl-kicker">Our mission</p><h2>Make practical career education more accessible.</h2><p>We help graduates and working professionals learn relevant skills, practise on projects and prepare for their next career step.</p><Link className="fl-text-link" to="/about">About Skylent {arrow}</Link>
    <article className="fl-founder-card"><TrustPortrait image={founder?.image} name="Tarini Prasad Tripathy" className="fl-founder-photo"/><div><p className="fl-kicker">Founder vision</p><h3>Tarini Prasad Tripathy</h3><p className="fl-founder-role">Founder &amp; Managing Director, Skylent Global Pvt. Ltd.</p><p className="fl-founder-bio">Building accessible, practical career education for graduates and working professionals. Focused on college partnerships, hands-on learning and honest career preparation.</p>{founderLinkedIn&&<a className="fl-text-link fl-founder-link" href={founderLinkedIn} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}</div></article>
    </div><div className="fl-faq"><h3>Before you begin</h3>{[
    ["Who are Skylent programmes for?","Graduates building job-ready skills and working professionals developing new capabilities. Check each programme's entry requirements and curriculum."],
    ["Are weekend or flexible class timings available?","Teaching modes vary. Choose a published schedule that fits your week; weekend-live classes are shown only when confirmed."],
    ["How does the ₹499 two-day workshop work?","Explore the guided practical workshop, review confirmed dates, mentor and scope, and pay via PayU if enrolment is open. Otherwise request an update for the next batch."],
    ["What is the workshop refund policy?","For the founding workshop, request a 100% no-questions-asked refund within 24 hours of Session 1. Contact support@skylent.live with your payment reference. Other programmes have their own applicable terms."],
    ["Does Skylent guarantee jobs?","No. Career preparation can include projects, portfolio work and interview practice according to the published offering. Hiring decisions and outcomes are not guaranteed."],
  ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    {mentors.length>=2&&<div className="fl-mentor-row" id="industry-mentors"><h3>Industry Mentors</h3><div className="fl-mentor-grid">{mentors.map(mentor=>{const profile=linkedInProfile(mentor.link?.href);return <article className="fl-mentor-card" key={mentor.id}><TrustPortrait image={mentor.image} name={mentor.name} className="fl-mentor-photo"/><div><h4>{mentor.name}</h4><p className="fl-mentor-role">{mentor.role}</p><p>{mentor.bio}</p>{profile&&<a className="fl-text-link" href={profile} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}</div></article>})}</div></div>}
  </div></section>
}
export function FoundingHome(){
  return <Shell>
    <section id="hero" className="fl-hero"><div className="fl-wrap fl-hero-grid"><div className="fl-hero-copy"><p className="fl-kicker fl-hero-kicker">FOR GRADUATES · WORKING PROFESSIONALS · COLLEGES</p><h1>Build In-Demand Tech, Data &amp; AI Skills That Get You Hired.</h1><p className="fl-hero-lead">Explore live mentor-led programmes, hands-on capstone projects and interview preparation for job-ready graduates and upskilling working professionals. Live teaching and mentor availability depend on the published programme.</p><div className="fl-hero-actions"><Action to="/#programmes">Explore Career Programmes {arrow}</Action><Action to="/diagnostic" secondary>Take Free Skill Assessment</Action></div><div className="fl-hero-fees"><Link to="/sprint?track=applied">2-Day Live Weekend Workshop (₹499)</Link><Link to="/colleges">For Colleges: Zero-Cost Campus Pilot {arrow}</Link></div><p className="fl-hero-caveat">No placement guarantee. Check confirmed batch dates and curriculum.</p></div><CareerOverview/></div></section>
    <Offerings/><StartSmall/><WhySkylent/><Partners/><Trust/>
  </Shell>
}

function Diagnostic() {
  const [step,setStep]=useState(0),[answers,setAnswers]=useState<Record<number,number>>({}),[done,setDone]=useState(false)
  const [name,setName]=useState(""),[email,setEmail]=useState(""),[phone,setPhone]=useState(""),[role,setRole]=useState(""),[accepted,setAccepted]=useState(false),[started,setStarted]=useState(false),[capture,setCapture]=useState<"idle"|"sending"|"sent"|"failed">("idle")
  const [resultStatus,setResultStatus]=useState<"idle"|"saving"|"saved"|"failed">("idle"),[resultRef,setResultRef]=useState("")
  const attempt=useRef(""),saving=useRef(false)
  const q=questions[step]
  const count=questions.filter((item,index)=>answers[index]===item.correct).length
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
    {!started?<form className="fl-panel fl-lead" onSubmit={begin}><h2>Start your free diagnostic</h2><div className="fl-form-grid"><label>Full name<input required maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>Email<input required type="email" maxLength={200} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Mobile number<input required type="tel" minLength={10} maxLength={20} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)}/></label><label>College / role<input required maxLength={120} value={role} onChange={e=>setRole(e.target.value)}/></label></div><TermsConsent checked={accepted} onChange={setAccepted} action="starting the diagnostic"/><button className="fl-button" disabled={!accepted||capture==="sending"} type="submit">{capture==="sending"?"Starting…":"Start 15-minute diagnostic"} {arrow}</button></form>:!done?<div className="fl-panel"><div className="fl-question-top"><span>{q.domain}</span><strong>Question {step+1} of {questions.length}</strong></div><progress value={step+1} max={questions.length}/><h2 ref={heading} tabIndex={-1}>{q.prompt}</h2><div className="fl-question-options" role="group" aria-label="Choose an answer">{q.options.map((option,index)=><button type="button" key={option} aria-pressed={answers[step]===index} onClick={()=>setAnswers(old=>({...old,[step]:index}))}>{option}</button>)}</div><div className="fl-row fl-space"><button className="fl-button fl-secondary" type="button" disabled={step===0} onClick={()=>setStep(v=>v-1)}>Back</button><button type="button" className="fl-button" disabled={answers[step]===undefined} onClick={()=>step===questions.length-1?void complete():setStep(v=>v+1)}>{step===questions.length-1?"See my feedback":"Next question"} {arrow}</button></div></div>:<div className="fl-panel"><p className="fl-kicker">Your readiness breakdown</p>{resultStatus==="saving"&&<p role="status" className="fl-note">Saving your practice result…</p>}{resultStatus==="saved"&&<p role="status" className="fl-success">Practice result saved. Reference: <strong>{resultRef}</strong></p>}{resultStatus==="failed"&&<div role="alert" className="fl-batch"><p>Your result is shown below, but storage could not be confirmed.</p><button type="button" className="fl-button fl-secondary" onClick={()=>void complete()}>Retry saving result</button></div>}<h2 ref={heading} tabIndex={-1}>{count} of {questions.length} correct</h2><p>This reflects your responses to these twelve questions only. It is not a percentile, credential, verified work dossier or employment-readiness score.</p><div className="fl-result-domains">{["Data & analytics","Product & business","Applied AI & automation"].map(domain=>{const indices=questions.map((item,index)=>({item,index})).filter(({item})=>item.domain===domain);const n=indices.filter(({item,index})=>answers[index]===item.correct).length;return <div key={domain}><strong>{domain}</strong><span>{n}/{indices.length}</span><progress value={n} max={indices.length}/></div>})}</div><h3>Review your answers</h3><div className="fl-review-list">{questions.map((item,index)=><details key={item.prompt}><summary>{answers[index]===item.correct?"Correct":"Review"} · {item.domain} · Q{index+1}</summary><p>{item.prompt}</p><p><strong>Correct answer:</strong> {item.options[item.correct]}</p><p>{item.explanation}</p></details>)}</div><div className="fl-row"><Action to="/sprint">Explore founding sprint {arrow}</Action><WhatsApp message="Hello Skylent, I completed the skill diagnostic and would like guidance."/><Action to="/programmes" secondary>Explore education</Action><button type="button" className="fl-text-link" disabled={resultStatus==="saving"} onClick={()=>{attempt.current="";setResultRef("");setResultStatus("idle");setAnswers({});setStep(0);setDone(false)}}>Start again</button></div></div>}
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
      {loading?<p role="status">Checking batch availability…</p>:batch?<div className="fl-batch"><p className="fl-kicker">Published batch</p><h3>{batch.title}</h3><p>{new Date(batch.startTime).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST – {new Date(batch.endTime).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST</p><p>Mentor / host: {batch.hostName} · {batch.isOnline?"Online":batch.location}</p><p className="fl-preline">{batch.description}</p><Link className="fl-text-link" to="/terms#enrolment">Review payment & refund terms</Link><p className="fl-batch-open">Enrolment open · Pay securely</p></div>:<div className="fl-batch"><strong>This batch is not currently open for payment.</strong><p>Check again for the next confirmed batch and live fee.</p><button type="button" className="fl-button fl-secondary" onClick={retry}>Check availability again</button></div>}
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
