import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { CareerHeader, CareerFooter, whatsappUrl } from "@/components/CareerPublicChrome"
import { useSiteContent } from "@/hooks/useSiteContent"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { catalogueCardRows, orderCatalogueRows } from "@/components/programme/catalogue-presentation"
import { TermsConsent } from "@/components/legal/TermsConsent"
import { enquiryErrorMessage, sendEnquiry } from "@/lib/skylent-api"
import { FOUNDING_OFFERS, foundingOfferForKey, type FoundingOffer } from "../../../server/src/lib/founding-offers"
import { NORTHWIND_CATEGORY_SQL } from "@/components/programme/programme-content"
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
function Offerings() {
  const {content}=useSiteContent()
  const courses=useCatalogCourses(),programmes=useCatalogPrograms()
  const rows=orderCatalogueRows(catalogueCardRows(programmes.data??[],courses.data??[]),content.cataloguePresentation.featuredKeys)
  const available=rows.filter(row=>row.open).slice(0,3)
  return <section id="offerings" className="fl-section fl-offerings"><div className="fl-wrap">
    <SectionHead label="Start here" title="Three ways to move forward." description="Start with a free skill check, join a focused sprint, or explore a longer applied-work pathway."/>
    <div className="fl-offer-grid">
      <article className="fl-offer"><div className="fl-offer-art"><OfferIcon type="diagnostic"/><span>Self-paced · 12 questions</span></div><div className="fl-offer-body"><p className="fl-kicker">Discover</p><h3>Skill Diagnostic</h3><p className="fl-price">Free</p><p>Test your reasoning across data, product and applied AI. Get feedback on what to practise next.</p><Action to="/diagnostic">Take the diagnostic {arrow}</Action></div></article>
      {FOUNDING_OFFERS.map(offer=><article key={offer.key} className={"fl-offer"+(offer.key==="deployment"?" fl-offer-flagship":"")}><div className="fl-offer-art"><OfferIcon type={offer.key}/><span>{offer.duration} · Founding pilot</span></div><div className="fl-offer-body"><div className="fl-offer-label"><p className="fl-kicker">{offer.key==="applied"?"Learn & execute":"Execute & prove"}</p>{offer.key==="deployment"&&<span className="fl-cohort-badge">Max 20 seats · Founding Cohort</span>}</div><h3>{offer.title}</h3><p className="fl-price">{money(offer.fee)} <small>student fee</small></p><p>{offer.description}</p><Action to={"/sprint?track="+offer.key}>{offer.key==="applied"?"Review founding sprint":"Explore deployment"} {arrow}</Action></div></article>)}
    </div><p className="fl-offer-note">For paid sprints, review a confirmed batch or request a place. No payment is taken for enquiries.</p>
    <div id="programmes" className="fl-education"><div><p className="fl-kicker">Education remains the foundation</p><h3>Develop your professional capabilities.</h3><p>Explore structured learning, practical exercises and published professional programmes.</p>{available.length>0&&<div className="fl-programme-links">{available.map(row=><Link key={row.key} to={row.href}>{row.title} {arrow}</Link>)}</div>}</div><Action to="/programmes" secondary>Explore education {arrow}</Action></div>
  </div></section>
}
const stages=[
  ["01","Discover","Understand your interests and current skills."],
  ["02","Learn","Build a strong knowledge foundation."],
  ["03","Execute","Apply your learning to a defined task."],
  ["04","Prove","Review the work and retain evidence."],
  ["05","Grow","Choose the next learning or career step."],
] as const
function HowItWorks() {
  return <section id="how-it-works" className="fl-section fl-tint"><div className="fl-wrap">
    <SectionHead label="The Skylent method" title="Education to evidence." description="One connected journey. Start wherever you are."/>
    <ol className="fl-stages">{stages.map(([n,title,description])=><li key={n}><span className="fl-stage-number">{n}</span><h3>{title}</h3><p>{description}</p></li>)}</ol>
    <p className="fl-method-note">Our direction: a lifelong career system built around demonstrated work, not just completion. Independent verification and a validated Skylent Score are future capabilities.</p>
  </div></section>
}
type LabPreviewOutput={headers:string[];rows:string[][];truncated:boolean}
function FoundingLabPreview(){
  const [includeReturns,setIncludeReturns]=useState(true)
  const [output,setOutput]=useState<LabPreviewOutput|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("")
  const stop=useRef<(()=>void)|null>(null)
  const sql=includeReturns?NORTHWIND_CATEGORY_SQL.replace("  AND returned = 'no'\n",""):NORTHWIND_CATEGORY_SQL
  useEffect(()=>()=>stop.current?.(),[])
  function choose(value:boolean){if(stop.current)return;setIncludeReturns(value);setOutput(null);setError("")}
  function run(){
    if(stop.current)return
    setBusy(true);setError("");setOutput(null)
    const finish=(result:LabPreviewOutput|{error:string})=>{stop.current?.();setBusy(false);if("error" in result)setError(result.error);else setOutput(result)}
    try{
      const worker=new Worker(new URL("../../lib/public-sql.worker.ts",import.meta.url),{type:"module"})
      const timeout=window.setTimeout(()=>finish({error:"The query timed out. Try again or open the full lab."}),15000)
      stop.current=()=>{window.clearTimeout(timeout);worker.terminate();stop.current=null}
      worker.onmessage=({data}:MessageEvent<LabPreviewOutput|{error:string}>)=>finish(data)
      worker.onerror=()=>finish({error:"The SQL engine could not start. Open the full lab or try again."})
      worker.postMessage({sql,csvUrl:new URL("/content/data-analytics/northwind_sales.csv",location.origin).href})
    }catch{finish({error:"The SQL engine could not start. Try again."})}
  }
  return <article id="skylab" className="fl-experience"><div className="fl-preview"><div className="fl-preview-top"><strong>SkyLab</strong><span>Live SQL · practice dataset</span></div><div className="fl-preview-main">
    <h3>Revenue by product category</h3><p>Run a read-only query on the public practice dataset. Compare totals with and without returned orders.</p>
    <div className="fl-answers" role="group" aria-label="Returned orders">{[true,false].map(value=><button key={String(value)} type="button" disabled={busy} aria-pressed={includeReturns===value} onClick={()=>choose(value)}>{value?"Include returns":"Exclude returns"}</button>)}</div>
    <pre className="fl-sql-code"><code>{sql}</code></pre><button type="button" className="fl-button" onClick={run} disabled={busy}>{busy?"Running query…":"Run query"}</button>
    {error&&<p role="alert" className="fl-error">{error}</p>}
    {output&&<div className="fl-sql-result"><p role="status">{output.rows.length} rows returned · showing first {Math.min(3,output.rows.length)}</p><div className="fl-sql-table"><table><thead><tr>{output.headers.map((header,i)=><th key={i} scope="col">{header}</th>)}</tr></thead><tbody>{output.rows.slice(0,3).map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table></div></div>}
    </div></div><div className="fl-experience-copy"><h3>SkyLab · Learn by doing</h3><p>Open the complete SQL editor to inspect the data and explain your result.</p><Link className="fl-text-link" to="/labs/sql-practice?task=returns&from=college">Try the SQL lab {arrow}</Link></div></article>
}
function Experience() {
  const {content}=useSiteContent()
  const [hint,setHint]=useState(false)
  const ai=content.aiPreview
  return <section id="experience" className="fl-section"><div className="fl-wrap">
    <SectionHead label="Experience Skylent" title="Work through a real question." description="Explore practical learning and guided problem solving before choosing a programme."/>
    <div className="fl-experience-grid">
      <FoundingLabPreview/>
      <article id="skyai" className="fl-experience"><div className="fl-preview"><div className="fl-preview-top"><strong>SkyAI</strong><span>Prepared guidance example</span></div><div className="fl-preview-main"><p className="fl-kicker">Think before you answer</p><h3>{ai.question}</h3><div className="fl-hint">{hint?<><strong>{ai.conceptTitle}</strong><p>{ai.concept}</p></>:<p>Start with the information you have. Ask for a hint when you need one.</p>}</div><button className="fl-button fl-secondary" type="button" aria-expanded={hint} onClick={()=>setHint(v=>!v)}>{hint?"Hide hint":"Show a hint"}</button><p className="fl-note">Prepared demonstration, not a live AI response.</p></div></div><div className="fl-experience-copy"><h3>SkyAI · Guidance in context</h3><p>Explore learning programmes with guided practice. Live lesson AI depends on the service configuration.</p><Link className="fl-text-link" to="/labs">Explore SkyLab {arrow}</Link></div></article>
    </div>
  </div></section>
}
function Partners() {
  return <section id="partners" className="fl-section fl-tint"><div className="fl-wrap"><SectionHead label="The Skylent network" title="Build with us." description="Bring education and business closer through a well-scoped introductory pilot."/>
    <div className="fl-partners">
      <article><p className="fl-kicker">For colleges & TPOs</p><h3>Zero cost to college.</h3><p>For the agreed introductory pilot. Understand student needs, review applied work and agree a cohort summary. Optional paid student participation is separate.</p><div className="fl-row"><Action to="/colleges">Discuss a campus pilot {arrow}</Action><a className="fl-text-link" href="/skylent-college-pilot.pdf" download>Download proposal ↓</a></div></article>
      <article><p className="fl-kicker">For businesses</p><h3>Bring a meaningful challenge.</h3><p>Scope a low-risk dashboard, enquiry assistant or workflow project. Confirm mentorship, permissions, acceptance criteria and delivery before any live deployment.</p><div className="fl-row"><Action to="/business">Submit a challenge {arrow}</Action><WhatsApp message="Hello Skylent, I would like to discuss a business deployment pilot."/></div></article>
    </div></div></section>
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
  return <section id="trust" className="fl-section"><div className="fl-wrap fl-trust"><div><p className="fl-kicker">Our founding belief</p><h2>Education should lead to capability.<br/>Capability should lead to meaningful work.</h2><p>Skylent connects education, execution and evidence. We start with practical learning and carefully scoped pilots; we will earn professional trust through the work itself.</p><Link className="fl-text-link" to="/about">About Skylent {arrow}</Link>
    <article className="fl-founder-card"><TrustPortrait image={founder?.image} name="Tarini Prasad Tripathy" className="fl-founder-photo"/><div><p className="fl-kicker">Founder vision</p><h3>Tarini Prasad Tripathy</h3><p className="fl-founder-role">Founder &amp; Managing Director, Skylent Global Pvt. Ltd.</p><p className="fl-founder-bio">Leading Skylent's mission to connect education with practical work. Focused on college partnerships, applied learning and evidence of capability.</p>{founderLinkedIn&&<a className="fl-text-link fl-founder-link" href={founderLinkedIn} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}</div></article>
    </div><div className="fl-faq"><h3>Before you begin</h3>{[
    ["Is the skill diagnostic free?","Yes. The browser-based practice check is free. It is not a validated Skylent Score or employment assessment."],
    ["Can I enrol in education programmes?","Yes, browse the published catalogue and confirm each programme's availability and price."],
    ["How do founding sprints work?","Request a place first if no confirmed batch is open. We confirm dates, mentor, scope, fees and terms before taking payment."],
    ["What about refunds?","For founding sprints, request a 100% refund within 24 hours of Session 1. Requesting a place is free and does not reserve a paid seat."],
    ["Does Skylent guarantee jobs or accreditation?","No. We focus on learning, scoped work and reviewed evidence. No job, accreditation or ranking outcome is guaranteed."],
  ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    {mentors.length>=2&&<div className="fl-mentor-row" id="industry-mentors"><h3>Industry Mentors</h3><div className="fl-mentor-grid">{mentors.map(mentor=>{const profile=linkedInProfile(mentor.link?.href);return <article className="fl-mentor-card" key={mentor.id}><TrustPortrait image={mentor.image} name={mentor.name} className="fl-mentor-photo"/><div><h4>{mentor.name}</h4><p className="fl-mentor-role">{mentor.role}</p><p>{mentor.bio}</p>{profile&&<a className="fl-text-link" href={profile} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}</div></article>})}</div></div>}
  </div></section>
}
function DossierChart(){
  // Deliberately illustrative numbers, never a live client KPI or verified learner result.
  const rows=[{name:"Grocery",value:8},{name:"Home",value:6.4},{name:"Apparel",value:4}]
  return <figure className="fl-dossier-chart" aria-label="Illustrative retail revenue dashboard">
    <figcaption className="fl-chart-kpi"><span>Sample revenue</span><strong>₹18.4k</strong><small>Illustrative data</small></figcaption>
    <div className="fl-chart-bars" aria-label="Sample revenue by category">{rows.map(row=><div className="fl-chart-row" key={row.name}><span>{row.name}</span><span className="fl-chart-track" aria-hidden="true"><i style={{width:(row.value/8*100)+"%"}}/></span><strong>₹{row.value}k</strong></div>)}</div>
  </figure>
}
function DossierPreview(){
  const [tab,setTab]=useState<"work"|"review"|"record">("work")
  const [expanded,setExpanded]=useState(false)
  const panels={
    work:{label:"Work evidence",title:"Retail operations dashboard",text:"Review the problem, artifact and test evidence.",rows:[["Business brief","Reduce manual reporting"],["Artifact","Dashboard + documentation"],["Acceptance test","Compare totals to source"]]},
    review:{label:"Quality review",title:"Mentor assessment",text:"See how an agreed rubric connects work to evidence.",rows:[["Accuracy","Check against source data"],["Execution","Inspect the submitted artifact"],["Communication","Review decision rationale"]]},
    record:{label:"Verification record",title:"Evidence provenance",text:"See what a reviewed evidence record would contain.",rows:[["Reviewer","Named reviewer required"],["Client approval","Required for live work"],["Public sharing","Learner consent required"]]},
  } as const
  const panel=panels[tab]
  return <div className="fl-dossier" data-expanded={expanded} aria-label="Illustrative verified work dossier preview" data-clear-launcher>
    <div className="fl-dossier-head"><div><span className="fl-kicker">Skylent Career OS</span><h2>Verified Work Dossier</h2></div><span className="fl-dossier-sample">Product preview</span></div>
    <div className="fl-dossier-profile"><div className="fl-dossier-avatar" aria-hidden="true">S</div><div><strong>Sample professional record</strong></div><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M12 3 20 6v6c0 4-4 7-8 9-4-2-8-5-8-9V6z"/><path d="m8 12 3 3 5-6"/></svg></div>
    <div className="fl-dossier-tabs" role="group" aria-label="Explore dossier">{([["work","Work"],["review","Review"],["record","Record"]] as const).map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
    <div className="fl-dossier-panel" aria-live="polite"><p className="fl-kicker">{panel.label}</p><h3>{panel.title}</h3><p>{panel.text}</p>{tab==="work"&&<DossierChart/>}<dl id="fl-dossier-evidence">{panel.rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{tab==="work"&&<Link className="fl-dossier-inspect" to="/labs/sql-practice?task=returns"><span>Inspect a real practice task</span>{arrow}</Link>}</div><button type="button" className="fl-dossier-toggle" aria-expanded={expanded} aria-controls="fl-dossier-evidence" onClick={()=>setExpanded(v=>!v)}>{expanded?"Hide evidence details":"View evidence details"} {expanded?"−":"+"}</button>
    <div className="fl-dossier-foot"><span className="fl-dossier-disclaimer">Illustrative evidence · no credential issued</span><div className="fl-dossier-foot-actions"><span>Education → Execution → Evidence</span><Link to="/diagnostic">Start your journey {arrow}</Link></div></div>
  </div>
}
export function FoundingHome() {
  return <Shell>
    <section id="hero" className="fl-hero"><div className="fl-wrap fl-hero-grid"><div className="fl-hero-copy"><p className="fl-kicker fl-hero-kicker">Education · Execution · Evidence</p><h1>Build skills.<br/><span>Put them to work.</span></h1><p className="fl-hero-lead">Learn with purpose. Solve real problems. Build evidence of what you can do.</p><div className="fl-hero-actions"><Action to="/diagnostic">Take Free Skill Diagnostic {arrow}</Action><Action to="/sprint" secondary>Join Founding Sprint {arrow}</Action></div><div className="fl-hero-fees"><Link to="/sprint?track=applied">2-day sprint · ₹499</Link><span aria-hidden="true">/</span><Link to="/sprint?track=deployment">6-week deployment · ₹4,999</Link></div><div className="fl-row fl-hero-extra"><Link className="fl-text-link" to="/colleges">For colleges {arrow}</Link><a className="fl-text-link" href={whatsappUrl()} target="_blank" rel="noopener noreferrer">WhatsApp enquiry {arrow}</a></div></div><DossierPreview/></div></section>
    <Offerings/><HowItWorks/><Experience/><Partners/><Trust/>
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
    <p className="fl-kicker">Free · No account required</p><h1>Skill Diagnostic</h1><p className="fl-sublead">Twelve practical questions across data, product and applied AI. Allow about 15 minutes. Your contact details and completed practice responses are saved for feedback and follow-up. You can review your breakdown even if the connection fails. The breakdown reflects these practical questions, not a validated employability score.</p>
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
  },[offer])
  return state.slug===offer.slug?state:{slug:offer.slug,batch:null,loading:true}
}
function Sprint(){
  const [params]=useSearchParams()
  const offer=foundingOfferForKey(params.get("track"))
  const {batch,loading}=useConfirmedBatch(offer)
  return <Shell><section className="fl-subpage"><div className="fl-wrap">
    <p className="fl-kicker">Founding launch · Applied education</p><h1>Put your skills to work.</h1><p className="fl-sublead">Open to individual students &amp; freshers across India (Live Online). Choose the right depth of applied learning and review batch details before committing.</p>
    <div className="fl-track-tabs" aria-label="Founding sprint type">{FOUNDING_OFFERS.map(item=><Link key={item.key} to={"/sprint?track="+item.key} aria-current={item.key===offer.key?"page":undefined}>{item.title} <span>{money(item.fee)}</span></Link>)}</div>
    <div className="fl-two-col"><div className="fl-panel fl-offer-detail"><div className="fl-offer-art"><OfferIcon type={offer.key}/><span>{offer.duration}</span></div><p className="fl-kicker">{offer.key==="applied"?"Learn & execute":"Execute & prove"}</p><h2>{offer.title}</h2><p className="fl-price">{money(offer.fee)} <small>per student</small></p><p>{offer.description}</p>
      <h3>Learning & work plan</h3><ol className="fl-deliverables">{(offer.key==="applied"?["Frame a business problem and understand the relevant concepts.","Complete a guided practical task and submit an artifact.","Review the work and identify a next learning step."]:["Agree the scoped business brief, access permissions and acceptance criteria.","Develop, test and document the solution with a nominated mentor.","Review the output with the client before any deployment and handoff."]).map(text=><li key={text}>{text}</li>)}</ol>
      {loading?<p role="status">Checking batch availability…</p>:batch?<div className="fl-batch"><p className="fl-kicker">Published batch</p><h3>{batch.title}</h3><p>{new Date(batch.startTime).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST – {new Date(batch.endTime).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST</p><p>Mentor / host: {batch.hostName} · {batch.isOnline?"Online":batch.location}</p><p className="fl-preline">{batch.description}</p><Link className="fl-text-link" to="/terms#enrolment">Review payment & refund terms</Link><Action to={"/checkout?kind=workshop&slug="+offer.slug}>Review PayU checkout {arrow}</Action></div>:<div className="fl-batch"><strong>Request a place at the founding fee.</strong><p>No payment today. We will confirm the dates, mentor, deliverables and applicable refund terms before enrolment opens.</p></div>}
      <h3>Review & refund standard</h3><p>Mentors review the problem definition, practical artifact, test evidence and explanation. Live deployment also requires client acceptance.</p><p>100% no-questions-asked refund within 24 hours of Session 1. Email support@skylent.live with your payment reference. {offer.key==="deployment"?"Maximum 20 seats per batch.":""}</p><p className="fl-note">No job guarantee. Live client work requires the client's scope and approval.</p>
    </div><LeadForm key={offer.key} mode={offer.key}/></div>
  </div></section></Shell>
}
function Colleges(){
  const [params]=useSearchParams()
  const business=useLocation().pathname==="/business"||params.get("for")==="business"
  return <Shell><section className="fl-subpage"><div className="fl-wrap">
    <p className="fl-kicker">{business?"For local businesses":"For colleges & placement cells"}</p><h1>{business?"Bring a business challenge.":"Connect education with applied work."}</h1><p className="fl-sublead">{business?"Bring scoped AI, Data & Automation challenges to senior-mentored Skylent teams. Agree access, delivery and acceptance terms before work starts.":"Start with an introductory campus pilot. Assess practical reasoning, give students a structured work task and agree how faculty and placement teams review the evidence."}</p>
    <div className="fl-row fl-partner-actions">{!business&&<a className="fl-button" href="/skylent-college-pilot.pdf" download>Download college proposal ↓</a>}<WhatsApp message={business?"Hello Skylent, I would like to discuss a business challenge.":"Hello Skylent, I would like to discuss a zero-cost introductory college pilot."}/><Link className="fl-text-link" to={business?"/colleges":"/business"}>{business?"For colleges":"For businesses"} {arrow}</Link></div>
    <div className="fl-two-col"><div className="fl-panel"><p className="fl-kicker">{business?"Pilot scope":"Introductory pilot"}</p><h2>{business?"Define the work before delivery.":"Zero cost to college."}</h2><p>{business?"Examples of suitable problems include a read-only reporting dashboard, a non-sensitive enquiry assistant and a customer follow-up workflow. No access to live production or personal data without permission.":"The agreed introductory college pilot has no institutional fee. Optional student-paid sprints are separate; dates, supervision, participant requirements and costs are confirmed before launch."}</p><ol className="fl-deliverables">{(business?["Share a non-sensitive description of the problem.","Agree data permissions, mentor, scope and acceptance criteria.","Review the test output and approve any production handoff."]:["Nominate a department coordinator and identify the student cohort.","Run a free skill check and agree a practical applied-work task.","Review submitted artifacts with an agreed rubric.","Discuss a cohort summary with appropriate consent and data safeguards."]).map(text=><li key={text}>{text}</li>)}</ol>{business?<div className="fl-pilot-examples">{[["Business Assistant","Answer approved enquiries and route exceptions to staff."],["Operations Dashboard","Summarise approved sales or attendance data."],["Customer CRM","Track consented leads and follow-up status."]].map(([title,description])=><div key={title}><strong>{title}</strong><p>{description}</p></div>)}</div>:<div className="fl-report-preview"><p className="fl-kicker">Sample employability readiness report</p><h3>Cohort evidence summary</h3><dl>{[["Participation","Attendance & submission records"],["Practical readiness","Domain question breakdown"],["Applied work","Rubric and artifact review"],["Next actions","Skills to strengthen"]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="fl-note">Illustrative report fields, not actual college results or accreditation evidence.</p></div>}<p className="fl-note">{business?"Delivery begins after signed scope and readiness review.":"The report supports internal review; it does not certify NAAC/NIRF compliance."}</p>{!business&&<Action to="/labs/sql-practice?task=returns&from=college" secondary>Try the student SQL lab {arrow}</Action>}</div><LeadForm key={business?"business":"college"} mode={business?"business":"college"}/></div>
  </div></section></Shell>
}
export default function FoundingLaunchPage(){
  const {pathname}=useLocation()
  if(pathname==="/diagnostic")return <Diagnostic/>
  if(pathname==="/sprint")return <Sprint/>
  if(pathname==="/colleges"||pathname==="/business")return <Colleges/>
  return <FoundingHome/>
}
