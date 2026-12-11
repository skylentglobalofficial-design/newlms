/** Founder-reviewed white direction; isolated at /preview/homepage. */
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { useDegreeCatalogue } from "@/hooks/useDegreeCatalogue"
import { useSiteContent } from "@/hooks/useSiteContent"
import { catalogueCardRows, catalogueCoverKind, catalogueSubjects, catalogueMatchesSubject, orderCatalogueRows, type CatalogueCardRow } from "@/components/programme/catalogue-presentation"
import { degreePath, degreeListingPath, degreeLevelName, deliveryModeLabel } from "@/lib/degrees"
import analytics from "@/assets/site/home/program-analytics-800.webp"
import product from "@/assets/site/home/program-product-800.webp"
import classroom from "@/assets/site/home/hero-classroom-960.webp"
import together from "@/assets/site/home/learn-together-480.webp"
import campus from "@/assets/site/home/degree-management-960.webp"
import "./HomeDirectionPreview.css"

const desk = "/content/programs/study-desk.jpg"
const group = "/content/programs/study-university.jpg"
// Replace only with the approved founder video URL after delivery.
const purposeFilmId: string = "" // Set to the approved 11-character YouTube video ID.
const genericMentors = new Set(["subject-specialists", "project-reviewers", "learning-guidance"])
const nav = [["Programmes","programmes"],["How it works","journey"],["Degrees","degrees"],["Skylab","skylab"],["SkyAI","skyai"]] as const

function Brand() { return <Link className="slh-brand" to="/preview/homepage"><span className="slh-mark" aria-hidden="true"/><span>Skylent</span></Link> }
function Heading({title, text, href, action}: {title:string; text?:string; href?:string; action?:string}) { return <div className="slh-heading"><div><h2>{title}</h2>{text && <p>{text}</p>}</div>{href && <Link className="slh-link" to={href}>{action} →</Link>}</div> }
function OfferCard({title, category, description, facts, href, photo, alt, action, status}: {title:string; category:string; description?:string; facts:string[]; href:string; photo:string; alt:string; action:string; status?:string}) {
  const [failed,setFailed]=useState(false)
  useEffect(()=>setFailed(false),[photo])
  return <article className="slh-offer"><div className="slh-cover"><img src={failed?desk:photo} onError={()=>{if(!failed)setFailed(true)}} alt={failed?"Illustrative study workspace":alt} loading="lazy" decoding="async" width="800" height="450"/></div><div className="slh-offer-body"><span className="slh-label">{category}</span><h3>{title}</h3>{description && <p className="slh-desc">{description}</p>}<div className="slh-facts">{facts.filter(Boolean).map((fact,i)=><span key={i}>{fact}</span>)}</div><div className="slh-offer-bottom">{status && <span>{status}</span>}<Link className="slh-btn slh-outline" to={href}>{action} <span aria-hidden="true">→</span></Link></div></div></article>
}
function cover(row: CatalogueCardRow) { if(row.coverUrl)return row.coverUrl; const kind=catalogueCoverKind(row); return kind==="analytics"?analytics:kind==="business"||kind==="marketing"||kind==="design"?product:desk }
function Film() {
  const frame=useRef<HTMLDivElement>(null)
  const [active,setActive]=useState(false), [motion,setMotion]=useState(true)
  const valid=/^[A-Za-z0-9_-]{11}$/.test(purposeFilmId)
  useEffect(()=>{
    if(!valid||!frame.current)return
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)")
    let visible=false
    const sync=()=>setActive(visible&&motion&&!reduced.matches&&document.visibilityState==="visible")
    const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.intersectionRatio>=.35);sync()},{threshold:[0,.35]})
    observer.observe(frame.current)
    reduced.addEventListener("change",sync);document.addEventListener("visibilitychange",sync)
    return ()=>{observer.disconnect();reduced.removeEventListener("change",sync);document.removeEventListener("visibilitychange",sync)}
  },[motion,valid])
  const src=valid?"https://www.youtube-nocookie.com/embed/"+purposeFilmId+"?autoplay=1&mute=1&controls=0&playsinline=1&rel=0":""
  return <section className="slh-section slh-film-section" id="journey"><div className="slh-wrap">
    <p className="slh-eyebrow">The Skylent journey</p><Heading title="See where learning can take you." text="One goal. A guided path."/>
    <div className={valid?"slh-film slh-film-configured":"slh-film"} ref={frame}>{valid&&active&&motion?<iframe src={src} title="The Skylent journey" allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen tabIndex={-1}/>:<div className="slh-film-still"><img src={classroom} alt="Illustrative photograph of adults studying together" loading="lazy" decoding="async"/><div><span className="slh-label">Your next chapter</span><h3>Starts with a little curiosity.</h3><p>Why learning should lead to something you can do.</p><span className="slh-film-note">{valid?"The film plays when visible and motion is enabled.":"Brand film placeholder · final video to be added."}</span></div></div>}</div>
    {valid&&<div className="slh-film-options"><button className="slh-motion" type="button" onClick={()=>setMotion(v=>!v)}>{motion?"Stop video motion":"Enable video motion"}</button><a className="slh-link" href={"https://www.youtube.com/watch?v="+purposeFilmId}>Watch with YouTube controls and captions ↗</a></div>}
  </div></section>
}

type LabSample=ReturnType<typeof useSiteContent>["content"]["labPreview"]
type AiSample=ReturnType<typeof useSiteContent>["content"]["aiPreview"]
function LearningSample({lab}:{lab:LabSample}){
  const [stage,setStage]=useState(0)
  const selected=lab.slides[Math.min(stage,lab.slides.length-1)]
  return <section className="slh-section" id="learning"><div className="slh-wrap">
    <p className="slh-eyebrow">The learning experience</p><Heading title="Make one idea yours." text="See it. Try it. Leave with something you made."/>
    <div className="slh-demo"><div className="slh-demo-top"><strong>Skylent</strong><span>Guided learning example · no account needed</span></div>
    <div className="slh-demo-tabs" role="group" aria-label="Learning stage">{["Learn","Practice","Build"].map((label,i)=><button key={label} type="button" aria-pressed={stage===i} onClick={()=>setStage(i)}><span>0{i+1}</span> {label}</button>)}</div>
    <div className="slh-demo-grid" aria-live="polite"><div><p className="slh-label">{lab.title} · {selected?.label}</p><h3>{selected?.title}</h3><p>{selected?.body}</p></div><aside><h3>{stage===0?"Understand the question":stage===1?"Make an attempt":"Keep your evidence"}</h3><p>{stage===0?"Start with the concept and the task brief.":stage===1?"Apply the method in the practice workspace, then check the output.":"Explain what the result means and record the work you can show."}</p><Link className="slh-link" to={lab.action.href}>{lab.action.label} →</Link></aside></div>
    <div className="slh-demo-bottom"><span>Prepared learning example, not your account.</span>{stage<2?<button type="button" className="slh-btn" onClick={()=>setStage(v=>Math.min(v+1,2))}>Next step →</button>:<Link className="slh-btn" to={lab.action.href}>Try the lab →</Link>}</div></div>
  </div></section>
}
function Guidance({ai}:{ai:AiSample}){
  const [hint,setHint]=useState(false),[answer,setAnswer]=useState<number|null>(null)
  const selected=answer===null?undefined:ai.choices[answer]
  return <section className="slh-section slh-tinted" id="skyai"><div className="slh-wrap">
    <p className="slh-eyebrow">SkyAI · Guidance preview</p><Heading title="Keep your thinking moving." text="A useful hint at the moment you need it. Then the next move is yours."/>
    <div className="slh-guidance"><div className="slh-guidance-task"><p className="slh-label">Your practice</p><h3>{ai.question}</h3><div className="slh-choice-list" role="group" aria-label="Choose an answer">{ai.choices.map((choice,i)=><button type="button" key={choice.label} aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{choice.label}</button>)}</div>{selected&&<p role="status" className="slh-answer">{selected.correct?"Correct. "+ai.summary:"Not quite. Ask for a hint and try again."}</p>}</div><div className="slh-guidance-help"><p className="slh-label">SkyAI</p><p className="slh-question">Where should I look?</p><h3>{hint?ai.conceptTitle:"Start with one useful question."}</h3>{hint&&<p>{ai.concept}</p>}<button type="button" className="slh-btn" aria-expanded={hint} onClick={()=>setHint(v=>!v)}>{hint?"Hide hint":"Show a hint"}</button><p className="slh-note">Prepared guidance example · not a live AI response.</p></div></div>
  </div></section>
}
function ReviewExample({lab}:{lab:LabSample}){
  const [revised,setRevised]=useState(false)
  return <div className="slh-editorial slh-review"><img src={together} alt="Illustrative stock photograph of two adults working together" loading="lazy"/><div><p className="slh-label">Review example</p><h3>A clearer answer starts with a better question.</h3><div className="slh-filters" role="group" aria-label="Review stage"><button type="button" aria-pressed={!revised} onClick={()=>setRevised(false)}>First attempt</button><button type="button" aria-pressed={revised} onClick={()=>setRevised(true)}>After feedback</button></div><p className="slh-question" aria-live="polite">{revised?(lab.feedback[0]?.body||lab.slides[2]?.body):lab.slides[0]?.title}</p><p>{revised?"Use the reviewer’s question to make the evidence clearer.":"A focused question helps you decide what to improve."}</p><p className="slh-note">Illustrative photograph and authored review, not a Skylent mentor or learner.</p></div></div>
}
function Career({lab}:{lab:LabSample}){
  const [next,setNext]=useState(false)
  return <section className="slh-section slh-tinted" id="career"><div className="slh-wrap slh-feature"><div className="slh-feature-copy"><p className="slh-eyebrow">Your next career step</p><h2>Your work.<br/>Your next move.</h2><div className="slh-filters" role="group" aria-label="Career goal"><button type="button" aria-pressed={!next} onClick={()=>setNext(false)}>My first role</button><button type="button" aria-pressed={next} onClick={()=>setNext(true)}>My next move</button></div><h3>{next?"Show how your thinking has grown.":"Start with work you can explain."}</h3><p>{next?"Connect new skills to the work you want to do next.":"Show your thinking, your decisions and what you learned along the way."}</p><ul className="slh-checklist"><li>Build a focused portfolio</li><li>Practise explaining your decisions</li><li>Find a relevant next step</li></ul><p className="slh-note">Career preparation concept. Available support is listed with each programme.</p><Link className="slh-link" to="/career-os">Explore TalentBridge →</Link></div><div className="slh-workspace"><header><strong>Skylent</strong><small>Portfolio example</small></header><div className="slh-work-body"><p className="slh-label">{lab.title}</p><h3>Question. Evidence. Recommendation.</h3><p>{lab.description}</p><Chart lab={lab}/><p className="slh-note">{lab.chartCaption} · prepared example</p></div></div></div></section>
}
function Chart({lab}:{lab:LabSample}) {
  const max=Math.max(1,...lab.chartRows.map(row=>row.value))
  return <div className="slh-chart" aria-label={lab.chartTitle}>{lab.chartRows.map(row=><div key={row.name}><span>{row.name}</span><span className="slh-track"><i style={{width:(row.value/max*100)+"%"}}/></span><b>{row.value.toLocaleString("en-IN")}</b></div>)}</div>
}

export default function HomeDirectionPreview(){
  const programs=useCatalogPrograms(),courses=useCatalogCourses(),degreeCatalogue=useDegreeCatalogue(),site=useSiteContent()
  const {content}=site
  const rows=orderCatalogueRows(catalogueCardRows(programs.data??[],courses.data??[]),content.cataloguePresentation.featuredKeys)
  const subjects=catalogueSubjects(rows)
  const [subject,setSubject]=useState(""),[menu,setMenu]=useState(false)
  const selection=subjects.some(s=>s.value===subject)?subject:""
  const displayed=rows.filter(row=>catalogueMatchesSubject(row,selection)).slice(0,6)
  const realDegrees=degreeCatalogue.degrees.filter(degree=>!degree.sample)
  const published=site.source==="published"&&!site.loading&&!site.unavailable
  const mentors=published?content.mentors.cards.filter(card=>!genericMentors.has(card.id)):[]
  const companies=published?content.companyLogos.entries:[]
  const stories=published?content.testimonials.entries.filter(entry=>entry.published&&entry.consentConfirmed):[]
  const lab=content.labPreview, ai=content.aiPreview
  const menuButton=useRef<HTMLButtonElement>(null)
  useEffect(()=>{const close=(event:KeyboardEvent)=>{if(event.key==="Escape"&&menu){setMenu(false);menuButton.current?.focus()}};document.addEventListener("keydown",close);return()=>document.removeEventListener("keydown",close)},[menu])
  return <div className="slh">
    <header className="slh-header"><div className="slh-wrap slh-nav"><Brand/><button ref={menuButton} type="button" className="slh-menu" aria-expanded={menu} aria-controls="slh-navigation" onClick={()=>setMenu(v=>!v)}>Menu</button><nav id="slh-navigation" className={menu?"slh-links slh-open":"slh-links"} aria-label="Main navigation">{nav.map(([name,id])=><a key={id} href={"#"+id} onClick={()=>setMenu(false)}>{name}</a>)}</nav><div className="slh-nav-actions"><Link to="/login">Sign in</Link><a className="slh-btn" href="#programmes">Explore programmes</a></div></div></header>
    <main id="main-content"><section className="slh-hero"><div className="slh-wrap"><p className="slh-method"><span>Learn</span><span>Practice</span><span>Build</span></p><h1>Build skills.<br/><span>Put them to work.</span></h1><p className="slh-hero-lead">Learn with courses and notes. Practise with guidance. Build something you can show.</p><div className="slh-actions"><a className="slh-btn" href="#programmes">Explore programmes</a><a className="slh-secondary-link" href="#journey">See how Skylent works <span aria-hidden="true">↓</span></a></div></div></section>
      <Film/>
      <section className="slh-section" id="programmes"><div className="slh-wrap"><p className="slh-eyebrow">The programmes</p><Heading title="Find your next skill." text="Start with the kind of work you want to do." href="/programmes" action="Browse programmes"/>
      {subjects.length>1&&<div className="slh-filters" role="group" aria-label="Filter programmes by subject"><button aria-pressed={!selection} type="button" onClick={()=>setSubject("")}>All programmes</button>{subjects.map(s=><button type="button" aria-pressed={selection===s.value} key={s.value} onClick={()=>setSubject(s.value)}>{s.label}</button>)}</div>}
      {programs.loading||courses.loading?<p className="slh-state" role="status">Loading published programmes…</p>:programs.offline||courses.offline?<div className="slh-state" role="status">The current catalogue could not be confirmed. <button type="button" onClick={()=>{void programs.reload();void courses.reload()}}>Try again</button></div>:displayed.length?<div className="slh-offers">{displayed.map(row=><OfferCard key={row.key} title={row.title} category={[row.subject,row.type].filter(Boolean).join(" · ")} description={row.line} facts={[row.duration,row.format,row.level]} href={row.href} photo={cover(row)} alt="Illustrative learning photograph" action={row.selection.kind==="course"?"View course":"View programme"} status={row.open?"Open for enrolment":"View details"}/>)}</div>:<p className="slh-state">No published programmes are available right now.</p>}
      </div></section>
      <section className="slh-section" id="degrees"><div className="slh-wrap"><p className="slh-eyebrow">Degree pathways</p><Heading title="More paths. The same purpose." text="Explore the next stage of academic learning." href="/education" action="Explore degrees"/>
      {!degreeCatalogue.settled?<p className="slh-state" role="status">Loading published degree listings…</p>:degreeCatalogue.unavailable?<div className="slh-state" role="status">Degree availability could not be confirmed. <button type="button" onClick={degreeCatalogue.reload}>Try again</button></div>:realDegrees.length?<div className="slh-offers">{realDegrees.slice(0,6).map(degree=><OfferCard key={degree.slug} title={degree.title} category={degreeLevelName(degree.level)} description={degree.description} facts={[degree.duration??"",deliveryModeLabel(degree.deliveryMode),degree.institution?.verified?degree.institution.name:""]} href={degreePath(degree)} photo={degree.heroAsset?.src||campus} alt={degree.heroAsset?.alt||"Illustrative campus photograph"} action="View degree pathway" status={degree.status==="open"?"Open listing":degree.status==="waitlist"?"Waitlist":"Coming soon"}/>)}</div>:<div className="slh-degree-feature"><div><p className="slh-label">In development</p><h3>A world of possibility.</h3><p>Degree pathways are part of our next chapter. Browse published options when available.</p><div className="slh-degree-links"><Link className="slh-link" to={degreeListingPath(null,"UNDERGRADUATE")}>Undergraduate pathways →</Link><Link className="slh-link" to={degreeListingPath(null,"POSTGRADUATE")}>Postgraduate pathways →</Link></div><p className="slh-note">No individual degree listing is confirmed. Skylent does not award degrees.</p></div><img src={campus} alt="Illustrative photograph of academic study" loading="lazy"/></div>}
      </div></section>
      <LearningSample lab={lab}/>
      <section className="slh-section" id="skylab"><div className="slh-wrap"><p className="slh-eyebrow">Skylab</p><Heading title="This is what learning looks like." text="Take a closer look at the work you could make." href="/labs" action="Explore Skylab"/>
      <div className="slh-offers"><article className="slh-project"><div className="slh-project-display"><div className="slh-workspace"><header><strong>Skylent</strong><small>Data analytics · work sample</small></header><div className="slh-work-body"><p className="slh-label">{lab.title}</p><h3>{lab.chartTitle}</h3><Chart lab={lab}/><p className="slh-note">{lab.chartCaption}</p></div></div></div><div className="slh-project-copy"><p className="slh-eyebrow">Data Analytics · Example project</p><h3>From data to a useful decision.</h3><p>{lab.description}</p><Link className="slh-link" to={lab.action.href}>{lab.action.label} →</Link></div></article><article className="slh-project"><div className="slh-project-display"><div className="slh-workspace"><header><strong>Skylent</strong><small>Product · work sample</small></header><div className="slh-work-body"><p className="slh-label">Product case · example</p><h3>A clearer problem.<br/>A better decision.</h3><p>Problem: important store exceptions get lost.</p><p>Evidence: case notes and user interviews.</p><div className="slh-question">What deserves attention first?</div></div></div></div><div className="slh-project-copy"><p className="slh-eyebrow">Product Management · Example project</p><h3>From problem to prototype.</h3><p>Frame the problem, prioritise one idea and define a small experiment.</p><Link className="slh-link" to="/programmes/product-management">Explore the programme →</Link></div></article></div>
      </div></section>
      <Guidance ai={ai}/>
      <section className="slh-section" id="mentors"><div className="slh-wrap"><p className="slh-eyebrow">People who guide you</p><Heading title="Good questions. Better work." text="See how a focused review can move an idea forward."/>
      {mentors.length?<div className="slh-people">{mentors.map(person=><article className="slh-person" key={person.id}>{person.image&&<img src={person.image.src} alt={person.image.alt} loading="lazy"/>}<h3>{person.name}</h3><p>{person.role}</p><p>{person.bio}</p></article>)}</div>:<ReviewExample lab={lab}/>}</div></section>
      <Career lab={lab}/>
      <section className="slh-section" id="companies"><div className="slh-wrap"><Heading title="Industry relationships."/>{companies.length?<div className="slh-people" aria-label={content.companyLogos.label}>{companies.map(company=><article key={company.id} className="slh-company"><img src={company.src} alt={company.name} loading="lazy"/><span>{company.name}</span></article>)}</div>:<p className="slh-state">Verified relationships will appear here when published.</p>}</div></section>
      <section className="slh-section" id="testimonials"><div className="slh-wrap"><p className="slh-eyebrow">Learner stories</p><Heading title="The person behind the project." text="Learning is personal. The work tells part of the story."/>{stories.length?<div className="slh-people">{stories.map(story=><article className="slh-person" key={story.id}>{story.image&&<img src={story.image.src} alt={story.image.alt} loading="lazy"/>}<blockquote>{story.quote}</blockquote><h3>{story.name}</h3><p>{story.role||story.course}</p></article>)}</div>:<div className="slh-editorial"><img src={group} alt="Illustrative photograph of people learning together" loading="lazy"/><div><p className="slh-label">Story layout preview</p><h3>Every journey has a starting point.</h3><ul className="slh-checklist"><li>What they wanted to learn</li><li>The work they created</li><li>What changed along the way</li></ul><p className="slh-note">Illustrative photo. Approved learner stories will appear after publication with consent.</p></div></div>}</div></section>
      <section className="slh-section" id="our-story"><div className="slh-wrap slh-feature"><div className="slh-feature-copy"><p className="slh-eyebrow">Our starting point</p><h2>Education should open things up.</h2><p>Skills you can use. From India, for a world of learners.</p><Link className="slh-link" to="/about">The story behind Skylent →</Link></div><img className="slh-story-photo" src={classroom} alt="Illustrative photograph of students in a lecture hall" loading="lazy"/></div></section>
      <section className="slh-section" id="faq"><div className="slh-wrap slh-faq"><div><p className="slh-eyebrow">A few useful answers</p><h2>Before you begin.</h2><p>Still wondering about something?</p><Link className="slh-link" to="/contact">Talk to Skylent →</Link></div><div>{[
        ["Who are these programmes for?","Explore the programme catalogue for the level, prerequisites and learning goals of each published offering."],
        ["How does the learning work?","Read courses and notes, practise the concepts, and complete a task or project where included in your programme."],
        ["Can I try something before signing up?","Use the prepared learning example above or explore the public SQL practice lab."],
        ["What work could I leave with?","Each programme describes the practical work and outputs included in its curriculum."],
        ["How is AI used here?","SkyAI helps explain concepts and guide your next attempt. The homepage example is prepared, not live AI."],
        ["Where can I check fees, timing and enrolment?","Use the published programme or degree listing for current details and availability."]
      ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></div></section>
      <section className="slh-section slh-closing"><div className="slh-wrap"><div className="slh-closing-panel"><div><p>Your next move</p><h2>A skill today.<br/>A new possibility tomorrow.</h2><p>Start with something you want to do.</p></div><Link className="slh-btn slh-white-btn" to="/programmes">Find your programme →</Link></div></div></section>
    </main>
    <footer className="slh-footer"><div className="slh-wrap"><div className="slh-footgrid"><div><Brand/><p>{content.footer.description}</p><a href={"mailto:"+content.footer.supportEmail}>{content.footer.supportEmail}</a></div>{content.footer.columns.map((column,i)=><div key={i}><h3>{column.title}</h3>{column.links.map((link,j)=><a key={j} href={link.href}>{link.label}</a>)}</div>)}</div><div className="slh-footbottom"><span>{content.footer.copyright}</span><span>Homepage design preview · not the live website</span><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></div></div></footer>
  </div>
}
