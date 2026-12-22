import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { CareerHeader, CareerFooter, whatsappUrl, CONTACT, CAMPUS_PROPOSAL, FOUNDER_WHATSAPP } from "@/components/CareerPublicChrome"
import { useSiteContent } from "@/hooks/useSiteContent"
import { Dialog, Walkthrough, SkyLab, Report, Tabs } from "./PortalPreviews"
import { useAuth } from "@/context/AuthContext"
import { startPayuCheckout } from "@/lib/payu-checkout"
import { TermsConsent } from "@/components/legal/TermsConsent"
import { enquiryErrorMessage, sendEnquiry } from "@/lib/skylent-api"
import { foundingOfferForKey, type FoundingOffer } from "../../../server/src/lib/founding-offers"
import { FOUNDING_QUESTIONS as questions, FOUNDING_DIAGNOSTIC_VERSION } from "../../../server/src/lib/founding-diagnostic"
import "./FoundingLaunch.css"
import { CampusValueBlock } from "./CampusValueBlock"
import { HeroV4 } from "./journey/HeroV4"
import { LazySkyLabWorkspaceV4 } from "./journey/SkyLabWorkspaceV4"
import { JourneyLinkProvider } from "./journey/JourneyContext"
import { FinalCtaV4, HowItWorksV4, MentorsV4, MobileTryBar, OutcomesV4, ProofStripV4 } from "./journey/HomeSectionsV4"

import { batchDate, Cards, useEnrolment, Featured, Loading, money, PortalShell, schedule, useProgrammes, Curriculum, trackHref } from "./PublicCatalogue"
import type { Programme } from "../../../server/src/lib/programme-schema"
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
    ["Can beginners join?","Yes. Try a sample project above or start with the workshop. The full diagnostic gives feedback across 12 practice questions."],
    ["What does it cost?","Programme fees are listed with each offer in the programmes section. Confirm the live batch fee before paying."],
    ["When are the live sessions?","The workshop runs Saturday and Sunday. Graduates can join weekday evenings and weekends. Working professionals attend on weekends only. Check the confirmed times in IST before paying."],
    ["How much time does it take?","The workshop is two days. Longer tracks list their weekly schedule on the programme page."],
    ["How can I reach learner support?",<a href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp +91 {CONTACT.phone} for help choosing a module or checking a batch.</a>],
    ["How do I request a refund?","All paid seats carry a 24-hour full refund guarantee. Email support@skylent.live within 24 hours of Session 1 with your payment reference."],
    ["How do I verify a certificate?",<>Open <Link to="/verify">certificate verification</Link> and enter the credential details from your certificate.</>],
    ["What career support is included?","The 12-week track includes three mock interviews and a portfolio review. Employment and placement are not guaranteed."],
  ] satisfies [string,ReactNode][]).map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    <VideoTestimonials/>
    {mentors.length>=2&&<div className="fl-mentor-row" id="industry-mentors"><h3>Industry Mentors</h3><div className="fl-mentor-grid">{mentors.map(mentor=>{const profile=linkedInProfile(mentor.link?.href);return <article className="fl-mentor-card" key={mentor.id}><TrustPortrait image={mentor.image} name={mentor.name} className="fl-mentor-photo"/><div><h4>{mentor.name}</h4><p className="fl-mentor-role">{mentor.role}</p><p>{mentor.bio}</p>{profile&&<a className="fl-text-link" href={profile} target="_blank" rel="noopener noreferrer">LinkedIn {arrow}</a>}</div></article>})}</div></div>}
  </div></section>
}
function Recommendation({correct,total}:{correct:number;total:number}) {
  const catalogue=useProgrammes()
  const slot=correct===total?"full":correct*2>=total?"builder":"workshop"
  const tier=catalogue.items.find(item=>item.tuition_slot===slot)
  if(!tier)return catalogue.status==="ready"?<Link to="/tracks">Compare available tracks →</Link>:<Loading catalogue={catalogue}/>
  return <div className="check-tier">
    <p className="portal-label">Suggested starting point</p>
    <h3>{tier.title} · {money(tier.fee_inr)}</h3>
    <p>{slot==="full"?"Practise technical interviews with a project you can demonstrate.":slot==="builder"?"Work through a supervised build and revise your code after review.":"Practise reading a dataset and checking your first SQL query."}</p>
    <Link className="portal-button" to={slot==="full"?"/courses/"+tier.slug:slot==="builder"?"/sprint?track=deployment":"/sprint"}>Explore this programme {arrow}</Link>
  </div>
}

function QuickCheck({close}:{close?:()=>void}){
  // One practice question per domain. Keep hypothetical sales figures out of the tuition page.
  const sample=[questions[3],questions[1],questions[2]]
  const [answers,setAnswers]=useState<number[]>([])
  const question=sample[answers.length]
  const correct=sample.filter((q,i)=>q.correct===answers[i]).length
  const card=<div className="portal-check" aria-live="polite" aria-atomic="true">
      <progress aria-label="Skill check progress" value={answers.length} max={sample.length}/>
      {question ? <>
        <p className="portal-label">{answers.length+1} / {sample.length} · {question.domain}</p>
        <h3>{question.prompt}</h3>
        {question.options.map((option,i)=><button type="button" key={i} onClick={()=>setAnswers([...answers,i])}>{option}</button>)}
      </> : <>
        <h3>{correct} of {sample.length} correct</h3>
        <Recommendation correct={correct} total={sample.length}/>
        {sample.map((q,i)=><p key={q.domain}><strong>{q.domain} · {q.correct===answers[i]?"Correct":"Review"}</strong><br/>{q.explanation}</p>)}
        <button type="button" onClick={()=>setAnswers([])}>Try again</button>
      </>}
    </div>
  const full=<Link className="fl-text-link" to="/diagnostic?mode=full">Take the full 12-question diagnostic {arrow}</Link>
  if(close)return <Dialog title="2-Min Skill Check" close={close}>{card}{!question&&full}</Dialog>
  return <PortalShell>
    <section className="stone skill-page">
      <div className="portal-width">
        <p className="portal-label">Free · Three questions · No sign-in</p>
        <h1>2-Min <em>Skill Check</em></h1>
        <div className="check-card">{card}</div>
        <div className="pc-browse">{full}</div>
      </div>
    </section>
  </PortalShell>
}

function Hero({campus=false,offer,announcement}:{campus?:boolean;offer?:Programme;announcement?:string}){
  const [dialog,setDialog]=useState<"tour"|"check"|null>(null)
  return <section id="hero"><div className="portal-width">
    <div className="portal-intro">
      <div className="portal-copy">
        {campus?<><p className="portal-label">{announcement||"For TPOs, deans & department heads"}</p>
          <h1 className="campus-title">Campus partnerships <span>for <em>hands-on learning.</em></span></h1>
          <p>Host a live AI and data workshop. Students build a project. Your placement team gets a report for each department.</p>
          <div className="portal-actions">
            <Link className="portal-button" to="/colleges/bootcamps">Explore bootcamps {arrow}</Link>
            <Link className="portal-button secondary" to="/colleges/contact">Schedule a call</Link>
          </div>
        </>:<>
          <p className="portal-label cohort">{announcement||(offer?batchDate(offer)+" · "+(offer.schedule_label||"Sat–Sun live"):"Graduate & professional programmes")}</p>
          <h1>Build real production projects with <em>senior engineers.</em></h1>
          <p>Write SQL, build with AI and get live feedback on your code in SkyLab.</p>
          <div className="portal-actions">
            {offer?<Link className="portal-button" to="/sprint"><span>Reserve Seat · {money(offer.fee_inr)}</span> {arrow}</Link>:<Link className="portal-button" to="/courses">Explore skills {arrow}</Link>}
            <button type="button" className="portal-button secondary" onClick={()=>setDialog("check")}>Take 2-Min Skill Check</button>
          </div>
        </>}
      </div>
      <div className="portal-proof">
        <p><strong>1,000+</strong> live student tech demos delivered across SSU &amp; JKU, Jan–Apr 2026</p>
        {campus?<span className="portal-label">Odisha campuses</span>:<Link to="/courses">Explore skills →</Link>}
      </div>
      <div className={"portal-frame"+(campus?"":" portal-frame--studio")}>
        {campus?<img width={1600} height={900} fetchPriority="high" src="/images/campus-innovation-hall.jpg" alt="Sunlit Indian university innovation hall with shared worktables"/>:<img width={1600} height={1067} fetchPriority="high" src="/images/full-stack-dev.jpg" alt="Code open on a laptop at a sunlit worktable"/>}
        {campus?<dl className="portal-dock campus-dock">
          <div><dt>Cost to College</dt><dd>₹0</dd></div>
          <div><dt>Optional registration</dt><dd>{offer?money(offer.fee_inr):"Enquire"} <small>per student</small></dd></div>
        </dl>:<div className="portal-dock">
          <button type="button" onClick={()=>setDialog("tour")}>
            <span className="portal-play" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 1v14l11-7Z"/></svg></span>
            <span><strong>Watch the 45-second SkyLab walkthrough</strong><small>Live SQL lab · PR review · Portfolio</small></span>
          </button>
        </div>}
      </div>
    </div>
    {dialog==="tour"&&<Walkthrough close={()=>setDialog(null)}/>}
    {dialog==="check"&&<QuickCheck close={()=>setDialog(null)}/>}
  </div></section>
}


type Catalogue = ReturnType<typeof useProgrammes>

const platformGoals = [
  ["01 / Skills", "Learn a skill", "Open the published courses and see the fee, schedule, and work for each one.", "/courses", "See courses"],
  ["02 / Tracks", "Follow a career track", "Longer tracks use SkyLab projects, review, and interview practice.", "/tracks", "See career tracks"],
  ["03 / SkyLab", "Practise in SkyLab", "Try a sample brief, build, and review in the browser before you enrol.", "/skylab", "Open SkyLab"],
  ["04 / Path", "Find your path", "Path Finder asks where you are and what you want, then gives one next step.", "/path", "Open Path Finder"],
  ["05 / Career", "Keep a career portfolio", "Save your profile, the projects you choose to keep, and published job listings.", "/career-os", "Open Career Portfolio"],
  ["06 / Campus", "Bring this to a college", "Campus bootcamps are for departments. Your college decides credit. Skylent does not award degrees.", "/colleges", "See campus programmes"],
] as const

function StudentGoals(){
  return <section id="goals" className="stone" aria-labelledby="goal-heading">
    <div className="portal-width">
      <p className="portal-label">One platform</p>
      <h2 id="goal-heading">What’s <em>your goal?</em></h2>
      <p className="platform-lead">Pick the door that matches what you want to do. Each one opens a real part of Skylent.</p>
      <div className="portal-goals platform-goals">
        {platformGoals.map(([label,title,text,to,action])=><article key={to}>
          <p className="portal-label">{label}</p>
          <h3>{title}</h3>
          <p>{text}</p>
          <Link to={to}>{action} {arrow}</Link>
        </article>)}
      </div>
    </div>
  </section>
}

function PlatformBand({id,label,title,text,to,action}:{id:string;label:string;title:ReactNode;text:string;to:string;action:string}){
  return <section id={id} className="platform-band" aria-labelledby={id+"-title"}>
    <div className="portal-width platform-band-row">
      <div>
        <p className="portal-label">{label}</p>
        <h2 id={id+"-title"}>{title}</h2>
        <p>{text}</p>
      </div>
      <Link className="portal-button" to={to}>{action} {arrow}</Link>
    </div>
  </section>
}

function StudioActions({item,label}:{item:Programme;label?:string}){
 const checkout=useEnrolment(item)
 return <div className="portal-actions">
  {checkout&&<Link className="portal-button" to={item.checkout_kind==="workshop"?(item.tuition_slot==="builder"?"/sprint?track=deployment":"/sprint"):checkout}>Enrol via PayU · {money(item.fee_inr)}</Link>}
  <a className="portal-enquiry" href={whatsappUrl("Please confirm the schedule and availability of "+item.title)}>{label||"WhatsApp enquiry"} ↗</a>
 </div>
}
function ModuleStudio({catalogue}:{catalogue:Catalogue}){
  const [audience,setAudience]=useState(0)
  const [selected,setSelected]=useState("")
  const courses=catalogue.items.filter(item=>item.portal||item.type==="skill_course")
  const filtered=courses.filter(item=>audience===0||item.audience.includes(audience===1?"Graduate":"Working Pro"))
  const current=filtered.find(item=>item.id===selected)??filtered[0]
  if(!courses.length)return null
  return <section id="modules" className="stone" aria-labelledby="studio-title">
    <div className="portal-width">
      <p className="portal-label">03 / Curriculum studio</p>
      <h2 id="studio-title">Inside <em>each module.</em></h2>
      <Tabs label="Curriculum by audience" items={["All","Graduates","Working Pros"]} current={audience}
        onSelect={index=>{setAudience(index);setSelected("")}}>
        {current?<div className="portal-studio">
          <div role="group" aria-label="Select a skill">
            {filtered.map(item=><button key={item.id} type="button" aria-pressed={item.id===current.id}
              aria-controls="module-preview" onClick={()=>setSelected(item.id)}>
              <span className="portal-label">{String(courses.indexOf(item)+1).padStart(2,"0")}</span>
              <span>{item.title}<small>{item.duration_label} · {money(item.fee_inr)}</small></span>
              <span aria-hidden="true">+</span>
            </button>)}
          </div>
          <div className="studio-pages">
            {filtered.map(item=><article key={item.id+item.revision} inert={item!==current}
              id={item===current?"module-preview":undefined} aria-labelledby={item===current?"module-title":undefined}>
                <p className="portal-label">{item.category} · {schedule(item)}</p>
                <h3 id={item===current?"module-title":undefined} aria-live="polite">{item.title}</h3>
                {item.target_roles.length>0&&<p><strong>Target roles</strong> · {item.target_roles.join(" / ")}</p>}
                <p><strong>Tools</strong> · {item.tools_stack.join(", ")}</p>
                {item.portal&&<ul>{(audience===2&&item.outcomes_working?.length?item.outcomes_working:item.key_outcomes).map((x,i)=><li key={i}>{x}</li>)}</ul>}
                <Curriculum item={item}/>
                {item===current&&item.portal&&<StudioActions key={item.id+item.revision} item={item} label={catalogue.config?.whatsappLabel}/>}
                <div className="studio-project">
                  <img src={item.capstone_project.preview_image_url} loading="lazy" alt=""/>
                  <div><strong>Capstone · {item.capstone_project.title}</strong><p>{item.capstone_project.description}</p></div>
                </div>
                <Link to={trackHref(item.slug)??"/courses/"+item.slug} className="portal-button">View course · {money(item.fee_inr)} {arrow}</Link>
            </article>)}
          </div>
        </div>:<p role="status">No courses are published for this audience yet.</p>}
      </Tabs>
    </div>
  </section>
}

function Journey(){
  return <>
    <section id="what-you-get"><div className="portal-width">
      <p className="portal-label">02 / What you receive</p>
      <h2>What <em>you receive.</em></h2>
      <div className="portal-pair">{[
        ["College Graduates & Freshers","Weekday Evening + Sat–Sun","A shipped GitHub repository with a clear commit history","SQL and AI notebooks with senior pull request reviews","A project case study and a verifiable Skylent credential on completion","Mock technical interviews on the full career track"],
        ["Working Professionals","Sat–Sun Only","A deployed weekend project and GitHub repository","SQL and AI notebooks for production workflows","Senior code reviews and a verifiable credential on completion","Role-switch preparation and three mock interviews on the full track"],
      ].map(([title,label,...items])=><article key={title}><p className="portal-label">{label}</p><h3>{title}</h3>
        <ul>{items.map(text=><li key={text}>{text}</li>)}</ul>
      </article>)}</div>
    </div></section>
  </>
}


function Tuition({catalogue}:{catalogue:ReturnType<typeof useProgrammes>}){
  const tiers=catalogue.items.filter(p=>p.tuition_slot&&p.tuition_slot!=="campus")
  return <section id="tuition"><div className="portal-width">
    <p className="portal-label">05 / Tuition</p><h2>Choose your <em>starting point.</em></h2>
    <p className="portal-refund"><strong>24-hour full refund guarantee</strong> on all paid seats. Email <a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a> within 24 hours of Session 1.</p>
    <Loading catalogue={catalogue}/>
    <div className="portal-prices">{tiers.map(item=><article key={item.id}>
      <h3>{item.title}</h3><strong>{money(item.fee_inr)}</strong><p>{batchDate(item)}{item.schedule_label?" · "+item.schedule_label:item.tuition_slot==="workshop"?" · Sat–Sun":""}</p>
      <ul>{item.seat_limit&&<li>Maximum {item.seat_limit} seats</li>}<li>{item.short_summary}</li></ul>
      <Link className="portal-button" to={"/courses/"+item.slug}>View programme {arrow}</Link>
      <a className="portal-enquiry" href={whatsappUrl("Please confirm enrolment for "+item.title+" ("+money(item.fee_inr)+").")}>Enquire on WhatsApp ↗</a>
    </article>)}</div>
    <p className="portal-note">Payments open only after batch and fee confirmation. If a batch is pending, enquire on WhatsApp for free.</p>
  </div></section>
}

export function FoundingHome(){
  const source=useProgrammes()
  const catalogue={...source,items:source.items.filter(p=>p.portal!=="colleges")}
  const {hash,key,search}=useLocation()
  const previousSearch=useRef(search)
  useEffect(()=>{
    const hadShare=new URLSearchParams(previousSearch.current).has("d")
    previousSearch.current=search
    if(!hash&&hadShare&&!new URLSearchParams(search).has("d"))window.scrollTo({top:0,behavior:"instant"})
    if(!hash||catalogue.status==="loading")return
    const frame=requestAnimationFrame(()=>document.getElementById(hash.slice(1))?.scrollIntoView({block:"start"}))
    return ()=>cancelAnimationFrame(frame)
  },[hash,key,search,catalogue.status])
  return <PortalShell reserveAction={{label:"See programmes",to:"/#programmes"}}>
    <JourneyLinkProvider>
      <HeroV4/>
      <ProofStripV4/>
      <StudentGoals/>
      <Featured catalogue={catalogue}/>
      <LazySkyLabWorkspaceV4 fullLab={<Link to="/labs">Open the full SkyLab workspace →</Link>}/>
      <PlatformBand id="skyai" label="SkyAI" title={<>Ask while you <em>learn.</em></>} text="SkyAI explains the lesson in front of you and helps with the next attempt. Guidance on this homepage is a prepared example, not a live answer." to="/courses" action="Open a course"/>
      <PlatformBand id="path" label="Path Finder" title={<>Not sure <em>where to start?</em></>} text="Path Finder asks where you are, what you can do, and where you want to go. It returns one next step on this platform." to="/path" action="Open Path Finder"/>
      <PlatformBand id="career" label="Career Portfolio" title={<>Keep the work <em>for the next role.</em></>} text="Career Portfolio holds your profile, projects you choose to keep, and published employer listings. A job is not guaranteed." to="/career-os" action="Open Career Portfolio"/>
      <HowItWorksV4/>
      <MentorsV4/>
      <Journey/>
      <ModuleStudio catalogue={catalogue}/><SkyLab/><Tuition catalogue={catalogue}/>
      <OutcomesV4/>
      <Trust/>
      <FinalCtaV4/>
      <MobileTryBar/>
    </JourneyLinkProvider>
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
    {!started?<form className="fl-panel fl-lead" onSubmit={begin}><h2>Start your free diagnostic</h2><div className="fl-form-grid"><label>Full name<input required maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>Email<input required type="email" maxLength={200} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Mobile number<input required type="tel" minLength={10} maxLength={20} autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)}/></label><label>College / role<input required maxLength={120} value={role} onChange={e=>setRole(e.target.value)}/></label></div><TermsConsent checked={accepted} onChange={setAccepted} action="starting the diagnostic"/><button className="fl-button" disabled={!accepted||capture==="sending"} type="submit">{capture==="sending"?"Starting…":"Start 15-minute diagnostic"} {arrow}</button></form>:!done?<div className="fl-panel"><div className="fl-question-top"><span>{q.domain}</span><strong>Question {step+1} of {questions.length}</strong></div><progress value={step+1} max={questions.length}/><h2 ref={heading} tabIndex={-1}>{q.prompt}</h2><div className="fl-question-options" role="group" aria-label="Choose an answer">{q.options.map((option,index)=><button type="button" key={option} aria-pressed={answers[step]===index} onClick={()=>setAnswers(old=>({...old,[step]:index}))}>{option}</button>)}</div><div className="fl-row fl-space"><button className="fl-button fl-secondary" type="button" disabled={step===0} onClick={()=>setStep(v=>v-1)}>Back</button><button type="button" className="fl-button" disabled={answers[step]===undefined} onClick={()=>step===questions.length-1?void complete():setStep(v=>v+1)}>{step===questions.length-1?"See my feedback":"Next question"} {arrow}</button></div></div>:<div className="fl-panel"><p className="fl-kicker">Your readiness breakdown</p>{resultStatus==="saving"&&<p role="status" className="fl-note">Saving your practice result…</p>}{resultStatus==="saved"&&<p role="status" className="fl-success">Practice result saved. Reference: <strong>{resultRef}</strong></p>}{resultStatus==="failed"&&<div role="alert" className="fl-batch"><p>Your result is shown below, but storage could not be confirmed.</p><button type="button" className="fl-button fl-secondary" onClick={()=>void complete()}>Retry saving result</button></div>}<h2 ref={heading} tabIndex={-1}>{count} of {questions.length} correct</h2><p>This reflects your responses to these twelve questions only. It is not a percentile, credential, portfolio credential or employment-readiness score.</p><div className="fl-result-domains">{["Data & analytics","Product & business","Applied AI & automation"].map(domain=>{const indices=questions.map((item,index)=>({item,index})).filter(({item})=>item.domain===domain);const n=indices.filter(({item,index})=>answers[index]===item.correct).length;return <div key={domain}><strong>{domain}</strong><span>{n}/{indices.length}</span><progress value={n} max={indices.length}/></div>})}</div><div className="fl-recommendation"><strong>Suggested next step</strong><p>{suggested?"Explore "+suggested+" based on your strongest practice domain.":"Explore all tracks and choose based on your goals."} This is a study suggestion, not an aptitude or hiring decision.</p><Recommendation correct={count} total={questions.length}/></div><h3>Review your answers</h3><div className="fl-review-list">{questions.map((item,index)=><details key={item.prompt}><summary>{answers[index]===item.correct?"Correct":"Review"} · {item.domain} · Q{index+1}</summary><p>{item.prompt}</p><p><strong>Correct answer:</strong> {item.options[item.correct]}</p><p>{item.explanation}</p></details>)}</div><div className="fl-row"><Action to="/sprint">Explore live workshop {arrow}</Action><WhatsApp message="Hello Skylent, I completed the skill diagnostic and would like guidance."/><Action to="/courses" secondary>Explore skills</Action><button type="button" className="fl-text-link" disabled={resultStatus==="saving"} onClick={()=>{attempt.current="";setResultRef("");setResultStatus("idle");setAnswers({});setStep(0);setDone(false)}}>Start again</button></div></div>}
  </div></section></Shell>
}

type LeadMode = "applied"|"deployment"|"college"
function LeadForm({ mode,programme,bootcamp=false }: { bootcamp?:boolean;mode:LeadMode;programme?:Programme }) {
  const institutional=mode==="college"
  const [scope,setScope]=useState<"college"|"organisation">("college")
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
      const title=mode==="college"?"Schedule campus call":programme?.title??foundingOfferForKey(mode).title
      const result=await sendEnquiry({...(institutional?{institutionName:org.trim(),workspaceType:scope}:{}),kind:institutional?"institution":"enquiry",name,email,phone:phone.trim()||undefined,acceptedTerms:true,message:["Founding launch: "+title,institutional?"Organisation: "+org.trim():"",message.trim()].filter(Boolean).join("\n\n")})
      if(!result?.id)throw new Error("No enquiry reference came back. Please contact Skylent.")
      setState({status:"sent",message:result.id})
    }catch(error){setState({status:"failed",message:enquiryErrorMessage(error)})}
    finally{busy.current=false}
  }
  return <div className="fl-panel fl-lead"><p className="fl-kicker">{institutional?"Partnership enquiry":"Free expression of interest"}</p><h2>{bootcamp?"Request a 2-Day Campus Bootcamp":institutional?"Schedule a campus call":"Request a place."}</h2>
    {state.status==="sent"?<><p ref={statusRef} tabIndex={-1} role="status" className="fl-success">Enquiry received. Reference: <strong>{state.message}</strong></p><p>Keep this reference for follow-up. {institutional?"The team can discuss the pilot scope with you.":"This is not a paid booking or a reserved seat."}</p><button className="fl-button fl-secondary" type="button" onClick={()=>{setName("");setEmail("");setPhone("");setOrg("");setMessage("");setAccepted(false);setState({status:"idle"})}}>Send another enquiry</button></>:<form onSubmit={submit} aria-busy={state.status==="sending"}>
      <div className="fl-form-grid"><label>Full name<input required maxLength={120} value={name} autoComplete="name" onChange={e=>setName(e.target.value)}/></label><label>Email<input required type="email" maxLength={200} value={email} autoComplete="email" onChange={e=>setEmail(e.target.value)}/></label><label>Phone (optional)<input type="tel" maxLength={20} value={phone} autoComplete="tel" onChange={e=>setPhone(e.target.value)}/></label>{institutional&&<label>College / institution<input required minLength={2} maxLength={120} value={org} autoComplete="organization" onChange={e=>setOrg(e.target.value)}/></label>}</div>
      {institutional&&<label>Workspace<select value={scope} onChange={e=>setScope(e.target.value==="college"?"college":"organisation")}><option value="college">College or university</option><option value="organisation">Organisation</option></select></label>}
      <label>{mode==="college"?"Department, cohort size and preferred call times (IST)":"Your learning goal (optional)"}<textarea rows={4} maxLength={1200} required={institutional} value={message} onChange={e=>setMessage(e.target.value)}/></label>
      <TermsConsent checked={accepted} onChange={setAccepted} action="sending the enquiry"/>
      {state.status==="failed"&&<p ref={statusRef} tabIndex={-1} role="alert" className="fl-error">{state.message}</p>}
      <button className="fl-button" type="submit" disabled={state.status==="sending"||!accepted}>{state.status==="sending"?"Sending…":bootcamp?"Request 2-Day Campus Bootcamp":institutional?"Request campus call":"Send my request"} {arrow}</button>
      <p className="fl-note">No payment is collected through this form. You can also contact us directly.</p>
    </form>}
    <WhatsApp message={"Hello Skylent, I would like to discuss "+(mode==="college"?"a college pilot":programme?.title??foundingOfferForKey(mode).title)+"."}/>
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
        const params=new URLSearchParams({targetKind:"workshop",targetSlug:offer.slug,availability:"1"})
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
  },[offer.slug,offer.fee,attempt])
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

function Sprint(){
  const [params]=useSearchParams()
  const offer=foundingOfferForKey(params.get("track"))
  const catalogue=useProgrammes()
  const programmes=catalogue.items.filter(p=>p.tuition_slot==="workshop"||p.tuition_slot==="builder")
  const item=programmes.find(p=>p.checkout_slug===offer.slug)
  return <Shell><section className="fl-subpage"><div className="fl-wrap">
    <p className="fl-kicker">Practical learning · Live online</p><h1>Build a project. <em>Practise your skills.</em></h1>
    <Loading catalogue={catalogue}/>
    <div className="fl-track-tabs" aria-label="Workshop and project programme type">{programmes.map(p=>
      <Link key={p.id} to={p.tuition_slot==="workshop"?"/sprint":"/sprint?track=deployment"} aria-current={item?.id===p.id?"page":undefined}>{p.title} <span>{money(p.fee_inr)}</span></Link>)}</div>
    {item?<SprintOffer key={item.id+item.revision} item={item} offer={{...offer,fee:item.fee_inr,title:item.title}}/>:catalogue.status==="ready"&&<p>Enrolment is closed. <WhatsApp message="Please let me know when the next batch opens."/></p>}
  </div></section></Shell>
}

function SprintOffer({item,offer}:{item:Programme;offer:FoundingOffer}){
  const {batch,loading,retry}=useConfirmedBatch(offer)
  const location=useLocation()
  useEffect(()=>{
    if(!loading&&location.hash==="#internship-sprint")document.getElementById("internship-sprint")?.scrollIntoView()
  },[loading,location.hash])
  return <div className="fl-two-col"><div className="fl-panel fl-offer-detail">
    <div className="fl-offer-art"><OfferIcon type={offer.key}/><span>{item.duration_label}</span></div>
    <h2>{item.title}</h2><p className="fl-price">{money(item.fee_inr)} <small>per student</small></p><p>{item.short_summary}</p>
    <h3>Learning & work plan</h3><ol className="fl-deliverables">{item.curriculum_modules.map((m,i)=><li key={i}>{m.deliverable}</li>)}</ol>
      {loading?<p role="status">Checking batch availability…</p>:batch?<div className="fl-batch"><p className="fl-kicker">Published batch</p><h3>{batch.title}</h3><p>{new Date(batch.startTime).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST – {new Date(batch.endTime).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})} IST</p><p>Mentor / host: {batch.hostName} · {batch.isOnline?"Online":batch.location}</p><p className="fl-preline">{batch.description}</p><Link className="fl-text-link" to="/terms#enrolment">Review payment & refund terms</Link><p className="fl-batch-open">Enrolment open · Pay securely</p></div>:<div className="fl-batch"><strong>This batch is not currently open for payment.</strong><p>{schedule(item)} · Session times pending.</p><p>Check again for the next confirmed batch and live fee.</p><button type="button" className="fl-button fl-secondary" onClick={retry}>Check availability again</button></div>}
      {offer.key==="deployment"&&<section id="internship-sprint" aria-labelledby="internship-heading">
        <h3 id="internship-heading">Internship Sprint</h3>
        <p>Ask whether a Builder Sprint project fits your college’s internship requirements. Share your department, timetable and project brief before enrolling. Skylent does not award degrees or academic credit. Your college must approve any internship recognition.</p>
        <WhatsApp message="Hello Skylent, I’d like to discuss an Internship Sprint project with my college.">Ask about an Internship Sprint</WhatsApp>
      </section>}
      <h3>Review & refund standard</h3><p>Mentors review the problem definition, practical artifact, test evidence and explanation. Live deployment also requires client acceptance.</p><p>100% no-questions-asked refund within 24 hours of Session 1. Email support@skylent.live with your payment reference. {offer.key==="deployment"?"Maximum 20 seats per batch.":""}</p><p className="fl-note">No job guarantee. Live client work requires the client's scope and approval.</p>
    </div>{batch?<SprintCheckout key={offer.key} offer={offer}/>:loading?<div className="fl-panel" role="status">Checking secure payment availability…</div>:<LeadForm key={offer.key} mode={offer.key} programme={item}/>}</div>

}

function CampusOverview(){
  const catalogue=useProgrammes()
  return <PortalShell campus>
    <Hero campus announcement={catalogue.config?.collegeAnnouncement} offer={catalogue.items.find(p=>p.tuition_slot==="campus")}/>
    <CampusValueBlock/>
    <section id="campus-catalogue" className="stone"><div className="portal-width">
      <p className="portal-label">Programmes for institutions</p><h2>Choose a <em>campus programme.</em></h2>
      <Loading catalogue={catalogue}/>
      <Cards items={catalogue.items.filter(p=>p.portal?p.portal!=="individuals":p.type==="campus_bootcamp")}/>
      {!!catalogue.config?.partners.length&&<p>Campus partners · {catalogue.config.partners.join(" / ")}</p>}
    </div></section>
    <section><div className="portal-width">
      <h2>Plan a <em>campus visit.</em></h2>
      <div className="portal-goals">
        <article><p className="portal-label">01 / Teaching</p><h3>Two days in the lab</h3><p>See the timetable, practical tasks and final project.</p><Link to="/colleges/bootcamps">Bootcamps →</Link></article>
        <article><p className="portal-label">02 / Placement cell</p><h3>Department reports</h3><p>Review sample skills, gaps and evidence for NAAC documentation.</p><Link to="/colleges/tpo-report">See a sample report →</Link></article>
        <article><p className="portal-label">03 / Coordination</p><h3>From dates to delivery</h3><p>Check the room, faculty responsibilities and MoU steps.</p><Link to="/colleges/rollout">Plan the rollout →</Link></article>
      </div>
    </div></section>
    <section id="request" className="stone"><div className="portal-width"><LeadForm mode="college" bootcamp/></div></section>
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
      <p>₹0 cost to college. {campus&&"Optional registration is "+money(campus.fee_inr)+" per student."} Confirm your visit dates with the campus team.</p>
    </div></section>
    <Loading catalogue={catalogue}/>
    {rows.map(item=><section key={item.id} className="pc-bootcamp"><div className="portal-width">
      <p className="portal-label">{item.duration_label} · {money(item.fee_inr)} / student</p>
      <h2>{item.title}</h2><p>{item.short_summary}</p>
      {item.tuition_slot==="campus"&&<p className="campus-date">Weekend workshop · {batchDate(item)} · Sat–Sun</p>}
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
      <div className="pc-browse"><Link to={"/courses/"+item.slug}>Project details →</Link><Link to="/colleges/contact">Schedule a campus call →</Link></div>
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
        <li><span className="portal-label">04 / 60–72 hrs</span><h3>Start the bootcamp</h3><p>Confirm the register, open the shared lab and start the first session on campus.</p></li>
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
          <a href={FOUNDER_WHATSAPP} className="portal-button" target="_blank" rel="noopener noreferrer">WhatsApp Founder · +91 {CONTACT.phone}</a>
          <a href={"mailto:"+CONTACT.ceo}>{CONTACT.ceo}</a>
          <a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a>
        </address>
        <a href={CAMPUS_PROPOSAL} className="portal-button" download>Download college proposal ↓</a>
        <CampusFAQs/>
        <Link className="fl-text-link" to="/labs/sql-practice?task=returns&from=college">Try the student SQL lab {arrow}</Link>
      </div>
      <LeadForm mode="college"/>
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
    <Report/><section><div className="portal-width"><Link to="/colleges/rollout" className="portal-button">Plan the rollout →</Link></div></section>
  </PortalShell>
  if(pathname==="/skylab")return <PortalShell>
    <section className="pc-heading"><div className="portal-width"><p className="portal-label">For Individuals / SkyLab</p>
      <h1>Practise in <em>your browser.</em></h1><p>Run SQL against sample data, then see how a senior engineer reviews a pull request.</p>
      <div className="pc-browse"><Link to="/labs">Open the lab workspace →</Link></div></div></section>
    <SkyLab/>
  </PortalShell>
  return <FoundingHome/>
}
