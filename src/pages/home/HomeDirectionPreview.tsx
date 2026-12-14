/** Founder-approved teal homepage; shared by production and the isolated review route. */
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link, useLocation } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { HomepageAnnouncement } from "@/components/HomepageAnnouncement"
import { HomepageLinksContext } from "@/context/HomepageLinksContext"
import { resolveHomepageHref, visiblePublicLink } from "@/lib/homepage-links"
import SiteAssistant from "@/components/skylent/SiteAssistant"
import { aiSampleRevisions } from "@/lib/homepage-demo-state"
import { useCatalogCourses, useCatalogPrograms } from "@/hooks/useCatalog"
import { useDegreeCatalogue } from "@/hooks/useDegreeCatalogue"
import { useSiteContent } from "@/hooks/useSiteContent"
import { catalogueCardRows, catalogueSubjects, catalogueMatchesSubject, orderCatalogueRows } from "@/components/programme/catalogue-presentation"
import classroom from "@/assets/site/home/hero-classroom-960.webp"
import analysisPhoto from "@/assets/site/home/hero-analysis-480.webp"
import webPhoto from "@/assets/site/home/program-web-800.webp"
import together from "@/assets/site/home/learn-together-480.webp"
import { ProgrammeCard, AcademicCard, AcademicPathway } from "./HomepageCatalogueCards"
import "./HomeDirectionPreview.css"
import "./HomepageCatalogueCards.css"

// Existing Career section uses this asset; catalogue artwork is separate.
const desk = "/content/programs/study-desk.jpg"
const storyPhoto = "/content/programs/study-campus.jpg"
const group = "/content/programs/study-university.jpg"
// Replace only with the approved founder video URL after delivery.
const purposeFilmId: string = String(import.meta.env.VITE_SKYLENT_PURPOSE_FILM_ID ?? "").trim() // Approved YouTube ID only; empty means poster.
const genericMentors = new Set(["subject-specialists", "project-reviewers", "learning-guidance"])
const nav = [["Programmes","programmes"],["How it works","journey"],["Skylab","skylab"],["SkyAI","skyai"]] as const

function Brand() { const location=useLocation(); return <Link className="slh-brand" to={{pathname:location.pathname==="/preview/homepage"?"/preview/homepage":"/",search:location.search,hash:""}}><span className="slh-mark" aria-hidden="true"/><span>Skylent</span></Link> }
function Heading({title, text, href, action}: {title:string; text?:string; href?:string; action?:string}) { return <div className="slh-heading"><div><h2>{title}</h2>{text && <p>{text}</p>}</div>{href && <Link className="slh-link" to={href}>{action} →</Link>}</div> }
/** Native non-rotating catalogue rail. Real content, never cloned or auto-played. */
function CatalogueRail({id,label,count,children,toolbar,resetKey}:{id:string;label:string;count:number;children:ReactNode;toolbar?:ReactNode;resetKey?:string}) {
  const track=useRef<HTMLDivElement>(null)
  const [view,setView]=useState({previous:false,next:false,first:1,last:count})
  useEffect(()=>{
    const node=track.current
    if(!node)return
    let frame=0
    const sync=()=>{
      const left=node.scrollLeft
      const right=left+node.clientWidth
      const origin=node.getBoundingClientRect().left
      const cards=Array.from(node.children).map((card,i)=>{
        const rect=card.getBoundingClientRect()
        return {i,start:rect.left-origin+left,end:rect.right-origin+left}
      })
      const visible=cards.filter(card=>card.start>=left-5&&card.end<=right+5)
      const first=visible.length?visible[0].i+1:Math.max(1,cards.findIndex(card=>card.end>left+5)+1)
      const last=visible.length?visible[visible.length-1].i+1:first
      const next={previous:left>2,next:right<node.scrollWidth-2,first,last}
      setView(old=>old.previous===next.previous&&old.next===next.next&&old.first===next.first&&old.last===next.last?old:next)
    }
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(sync)}
    if(resetKey!==undefined)node.scrollTo({left:0,behavior:"instant"})
    sync()
    node.addEventListener("scroll",schedule,{passive:true})
    const observer=new ResizeObserver(schedule)
    observer.observe(node)
    for(const child of Array.from(node.children))observer.observe(child)
    return ()=>{cancelAnimationFrame(frame);node.removeEventListener("scroll",schedule);observer.disconnect()}
  },[count,resetKey])
  function move(direction:number) {
    const node=track.current
    const first=node?.firstElementChild as HTMLElement|null|undefined
    if(!node||!first)return
    const gap=parseFloat(getComputedStyle(node).columnGap)||0
    const width=first.getBoundingClientRect().width+gap
    const page=Math.max(1,Math.floor((node.clientWidth+gap)/width))
    const current=Math.round(node.scrollLeft/width)
    node.scrollTo({left:Math.max(0,Math.min(node.scrollWidth-node.clientWidth,(current+direction*page)*width)),behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})
  }
  function edge(end:boolean){
    const node=track.current
    if(node)node.scrollTo({left:end?node.scrollWidth-node.clientWidth:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})
  }
  const overflow=view.previous||view.next
  return <div className="slh-catalogue-rail" data-overflow={overflow} data-clear-launcher="">
    {(toolbar||overflow)&&<div className="slh-rail-toolbar">
      {toolbar??<span className="slh-compact-type">{label}</span>}
      {overflow&&<div className="slh-rail-controls" role="group" aria-label={label+" navigation"}>
        <button type="button" aria-label={"Previous "+label} aria-controls={id} disabled={!view.previous} onClick={()=>move(-1)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
        <button type="button" aria-label={"Next "+label} aria-controls={id} disabled={!view.next} onClick={()=>move(1)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
      </div>}
    </div>}
    <div id={id} className="slh-rail-track" data-count={count} ref={track} role="region" aria-label={"Browse "+label} tabIndex={overflow?0:undefined}
      onKeyDown={event=>{if(event.target!==event.currentTarget)return;if(event.key==="ArrowRight"||event.key==="ArrowLeft"){event.preventDefault();move(event.key==="ArrowRight"?1:-1)}else if(event.key==="Home"||event.key==="End"){event.preventDefault();edge(event.key==="End")}}}>
      {children}
    </div>
    <div className="slh-rail-summary">
      <p className="slh-rail-count" role="status">{overflow?(view.first===view.last?view.first:view.first+"–"+view.last)+" of "+count+" "+label:count+" "+(count===1?label.replace(/s$/,""):label)}{overflow?" · Swipe or use the arrows":""}</p>
      {overflow&&<div className="slh-rail-progress" aria-hidden="true"><span style={{left:((view.first-1)/count*100)+"%",width:(Math.max(1,view.last-view.first+1)/count*100)+"%"}}/></div>}
    </div>
  </div>
}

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
    <div className={valid?"slh-film slh-film-configured":"slh-film"} ref={frame}>{valid&&active&&motion?<iframe src={src} title="The Skylent journey" allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen tabIndex={-1}/>:<div className="slh-film-still"><img src={classroom} alt="Illustrative photograph of adults studying together" loading="lazy" decoding="async"/><div><h3>Starts with a little curiosity.</h3><span className="slh-film-note">{valid?"The film plays when visible and motion is enabled.":"The Skylent story · film coming soon."}</span></div></div>}</div>
    {valid&&<div className="slh-film-options"><button className="slh-motion" type="button" onClick={()=>setMotion(v=>!v)}>{motion?"Stop video motion":"Enable video motion"}</button><a className="slh-link" href={"https://www.youtube.com/watch?v="+purposeFilmId}>Watch with YouTube controls and captions ↗</a></div>}
  </div></section>
}

type LabSample=ReturnType<typeof useSiteContent>["content"]["labPreview"]
type AiSample=ReturnType<typeof useSiteContent>["content"]["aiPreview"]
function LearningSample({lab}:{lab:LabSample}){
  const [stage,setStage]=useState(0)
  const selected=lab.slides[Math.min(stage,lab.slides.length-1)]
  return <section className="slh-section" id="learning"><div className="slh-wrap">
    <p className="slh-eyebrow">The learning experience</p><Heading title="Make one idea yours."/>
    <div className="slh-demo"><div className="slh-demo-top"><strong>Skylent</strong><span>Guided learning example · no account needed</span></div>
    <div className="slh-demo-tabs" role="group" aria-label="Learning stage">{["Learn","Practice","Build"].map((label,i)=><button key={label} type="button" aria-pressed={stage===i} onClick={()=>setStage(i)}><span>0{i+1}</span> {label}</button>)}</div>
    <div className="slh-demo-grid slh-visual-demo" aria-live="polite"><div className="slh-demo-media">{stage===2?<div className="slh-demo-result"><p className="slh-label">Prepared output</p><h3>{lab.chartTitle}</h3><Chart lab={lab}/><p className="slh-note">{lab.chartCaption}</p></div>:<figure><img src={stage===0?analysisPhoto:webPhoto} alt={stage===0?"Illustrative photograph of charts, notes and a laptop":"Illustrative photograph of a programming workspace"} loading="lazy" decoding="async"/><figcaption>Illustrative {stage===0?"study":"practice"} workspace</figcaption></figure>}</div><aside><p className="slh-label">{lab.title} · {selected?.label}</p><h3>{selected?.title}</h3><p>{selected?.body}</p><Link className="slh-link" to={lab.action.href}>{lab.action.label} →</Link></aside></div>
    <div className="slh-demo-bottom"><span>Prepared learning example, not your account.</span>{stage<2?<button type="button" className="slh-btn" onClick={()=>setStage(v=>Math.min(v+1,2))}>Next step →</button>:<Link className="slh-btn" to={lab.action.href}>Try the lab →</Link>}</div></div>
  </div></section>
}
function Guidance({ai}:{ai:AiSample}){
  const [hint,setHint]=useState(false),[answer,setAnswer]=useState<number|null>(null)
  const selected=answer===null?undefined:ai.choices[answer]
  return <section className="slh-section slh-tinted" id="skyai"><div className="slh-wrap">
    <p className="slh-eyebrow">SkyAI · Guidance preview</p><Heading title="Keep your thinking moving." text="A useful hint. Your next move."/>
    <div className="slh-guidance"><div className="slh-guidance-task"><p className="slh-label">Your practice</p><h3>{ai.question}</h3><div className="slh-choice-list" role="group" aria-label="Choose an answer">{ai.choices.map((choice,i)=><button type="button" key={choice.label} aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{choice.label}</button>)}</div>{selected&&<p role="status" className="slh-answer">{selected.correct?"Correct. "+ai.summary:"Not quite. Ask for a hint and try again."}</p>}</div><div className="slh-guidance-help"><p className="slh-label">SkyAI</p><p className="slh-question">Where should I look?</p><h3>{hint?ai.conceptTitle:"Start with one useful question."}</h3>{hint&&<p>{ai.concept}</p>}<button type="button" className="slh-btn" aria-expanded={hint} onClick={()=>setHint(v=>!v)}>{hint?"Hide hint":"Show a hint"}</button><p className="slh-note">Prepared guidance example · not a live AI response.</p></div></div>
  </div></section>
}
function ReviewExample({lab}:{lab:LabSample}){
  const [revised,setRevised]=useState(false)
  return <div className="slh-editorial slh-review"><img src={together} alt="Illustrative stock photograph of two adults working together" loading="lazy"/><div><p className="slh-label">Review example</p><h3>A clearer answer starts with a better question.</h3><div className="slh-filters" role="group" aria-label="Review stage"><button type="button" aria-pressed={!revised} onClick={()=>setRevised(false)}>First attempt</button><button type="button" aria-pressed={revised} onClick={()=>setRevised(true)}>After feedback</button></div><p className="slh-question" aria-live="polite">{revised?(lab.feedback[0]?.body||lab.slides[2]?.body):lab.slides[0]?.title}</p><p className="slh-note">Illustrative photograph and authored review, not a Skylent mentor or learner.</p></div></div>
}
function Career({lab}:{lab:LabSample}){
  const [next,setNext]=useState(false)
  return <section className="slh-section slh-tinted" id="career"><div className="slh-wrap slh-feature"><div className="slh-feature-copy"><p className="slh-eyebrow">Your next career step</p><h2>Your work.<br/>Your next move.</h2><div className="slh-filters" role="group" aria-label="Career goal"><button type="button" aria-pressed={!next} onClick={()=>setNext(false)}>My first role</button><button type="button" aria-pressed={next} onClick={()=>setNext(true)}>My next move</button></div><h3>{next?"Show how your thinking has grown.":"Start with work you can explain."}</h3><ul className="slh-checklist"><li>Build a focused portfolio</li><li>Practise explaining your decisions</li><li>Find a relevant next step</li></ul><p className="slh-note">Career preparation concept. Available support is listed with each programme.</p><Link className="slh-link" to="/career-os">Explore TalentBridge →</Link></div><div className="slh-portfolio"><img src={desk} alt="Illustrative photograph of a learner working with data and notes" loading="lazy" decoding="async"/><div className="slh-portfolio-caption"><span className="slh-label">Portfolio example · {lab.title}</span><h3>Question. Evidence. Recommendation.</h3><p className="slh-note">Illustrative workspace, prepared work sample.</p></div></div></div></section>
}
function Chart({lab}:{lab:LabSample}) {
  const max=Math.max(1,...lab.chartRows.map(row=>row.value))
  return <div className="slh-chart" aria-label={lab.chartTitle}>{lab.chartRows.map(row=><div key={row.name}><span>{row.name}</span><span className="slh-track"><i style={{width:(row.value/max*100)+"%"}}/></span><b>{row.value.toLocaleString("en-IN")}</b></div>)}</div>
}

export default function HomeDirectionPreview({production=false}:{production?:boolean}){
  const location=useLocation(), {user}=useAuth()
  const programs=useCatalogPrograms(),courses=useCatalogCourses(),degreeCatalogue=useDegreeCatalogue(),site=useSiteContent()
  const {content}=site
  const catalogue=catalogueCardRows(programs.data??[],courses.data??[])
  // Admin-curated ordering is authoritative. In its absence, lead with actual open flagship
  // records only; ordering never manufactures a listing or opens an unavailable programme.
  const preferred=["program:data-analytics-pro","program:product-management","course:data-analytics","course:product-management"]
  const fallbackFeatured=preferred.filter(key=>catalogue.some(row=>row.key===key&&row.open))
  const rows=orderCatalogueRows(catalogue,content.cataloguePresentation.featuredKeys.length?content.cataloguePresentation.featuredKeys:fallbackFeatured)
  const subjects=catalogueSubjects(rows)
  const [subject,setSubject]=useState(""),[menu,setMenu]=useState(false)
  const selection=subjects.some(s=>s.value===subject)?subject:""
  const displayed=rows.filter(row=>catalogueMatchesSubject(row,selection))
  const realDegrees=degreeCatalogue.degrees.filter(degree=>!degree.sample)
  const published=site.source==="published"&&!site.loading&&!site.unavailable
  const mentors=published?content.mentors.cards.filter(card=>!genericMentors.has(card.id)):[]
  const companies=published?content.companyLogos.entries:[]
  const stories=published?content.testimonials.entries.filter(entry=>entry.published&&entry.consentConfirmed):[]
  const lab=content.labPreview, ai=content.aiPreview
  const visible=content.sections
  const available={courses:visible.courses.visible,degrees:visible.degrees.visible,skylab:visible.skylab.visible,skyai:visible.skyai.visible,mentors:visible.mentors.visible,testimonials:stories.length>0}
  const dashboard=user?(user.role==="admin"||user.role==="superadmin"?"/dashboard/admin":"/dashboard/"+user.role):"/login"
  const anchor=(id:string)=>({pathname:location.pathname,search:location.search,hash:"#"+id})
  const scrolled=useRef("")
  const anchorsReady=!site.loading&&!programs.loading&&!courses.loading&&degreeCatalogue.settled
  useEffect(()=>{
    const skip=document.querySelector<HTMLAnchorElement>(".figma-bypass-link")
    if(!skip)return
    const previous=skip.getAttribute("href")||"#root";skip.setAttribute("href","#main-content")
    return ()=>skip.setAttribute("href",previous)
  },[])
  useEffect(()=>{
    if(!anchorsReady)return
    const key=location.key+location.pathname+location.hash
    if(scrolled.current===key)return
    const frame=requestAnimationFrame(()=>{
      scrolled.current=key
      const raw=location.hash.slice(1)
      const id=raw==="platform-overview"?"journey":raw==="courses"?"programmes":raw==="learner-stories"?"testimonials":raw
      const target=id?document.getElementById(id):null
      const header=document.querySelector(".slh-header")?.getBoundingClientRect().height??84
      window.scrollTo({top:target?Math.max(0,target.getBoundingClientRect().top+window.scrollY-header-10):0,behavior:"instant"})
    })
    return ()=>cancelAnimationFrame(frame)
  },[anchorsReady,location.key,location.pathname,location.hash])
  const menuButton=useRef<HTMLButtonElement>(null)
  useEffect(()=>{const close=(event:KeyboardEvent)=>{if(event.key==="Escape"&&menu){setMenu(false);menuButton.current?.focus()}};document.addEventListener("keydown",close);return()=>document.removeEventListener("keydown",close)},[menu])
  return <HomepageLinksContext.Provider value={{content,available}}><div className="slh">
    <header className="slh-header">{production&&<HomepageAnnouncement/>}<div className="slh-wrap slh-nav"><Brand/><button ref={menuButton} type="button" className="slh-menu" aria-expanded={menu} aria-controls="slh-navigation" onClick={()=>setMenu(v=>!v)}>Menu</button><nav id="slh-navigation" className={menu?"slh-links slh-open":"slh-links"} aria-label="Main navigation">{nav.filter(([,id])=>id!=="skyai"||visible.skyai.visible).map(([name,id])=><Link key={id} to={id==="programmes"&&!visible.courses.visible?"/programmes":id==="skylab"&&!visible.skylab.visible?"/labs":anchor(id)} onClick={()=>setMenu(false)}>{name}</Link>)}<Link className="slh-mobile-account" to={dashboard} onClick={()=>setMenu(false)}>{user?"My learning":"Sign in"}</Link></nav><div className="slh-nav-actions"><Link to={dashboard}>{user?"My learning":"Sign in"}</Link><Link className="slh-btn" to={visible.courses.visible?anchor("programmes"):"/programmes"}>Explore programmes</Link></div></div></header>
    <main id="main-content" tabIndex={-1}><section className="slh-hero" id="hero" aria-labelledby="slh-hero-title"><div className="slh-wrap"><p className="slh-method"><span>Learn</span><span>Practice</span><span>Build</span></p><h1 id="slh-hero-title">Build skills.<br/><span>Put them to work.</span></h1><p className="slh-hero-lead">Learn with courses and notes. Practise with guidance. Build something you can show.</p><div className="slh-actions"><Link className="slh-btn" to={visible.courses.visible?anchor("programmes"):"/programmes"}>Explore programmes</Link><Link className="slh-secondary-link" to={anchor("journey")}>See how Skylent works <span aria-hidden="true">↓</span></Link></div></div></section>
      <Film/>
      {visible.courses.visible&&<section className="slh-section" id="programmes"><div className="slh-wrap">
        <p className="slh-eyebrow">Professional learning</p>
        <Heading title="Explore programmes" text="Find a skill to develop and see the kind of work you'll practise." href="/programmes" action="View all programmes"/>
        {programs.loading||courses.loading?<p className="slh-state" role="status">Loading published programmes…</p>:programs.offline||courses.offline?<div className="slh-state" role="status">The current catalogue could not be confirmed. <button type="button" onClick={()=>{void programs.reload();void courses.reload()}}>Try again</button></div>:displayed.length?
          <CatalogueRail id="slh-programmes-track" label="programmes" count={displayed.length} resetKey={selection}
            toolbar={subjects.length>1?<div className="slh-filters" role="group" aria-label="Filter programmes by subject"><button aria-pressed={!selection} type="button" onClick={()=>setSubject("")}>All programmes</button>{subjects.map(subject=><button type="button" aria-pressed={selection===subject.value} key={subject.value} onClick={()=>setSubject(subject.value)}>{subject.label}</button>)}</div>:undefined}>
            {displayed.map(row=><ProgrammeCard key={row.key} row={row} courses={courses.data??[]} programmes={programs.data??[]}/>)}
          </CatalogueRail>:<p className="slh-state">No published programmes are available right now.</p>}
      </div></section>}
      {visible.degrees.visible&&<section className="slh-section" id="degrees"><div className="slh-wrap">
        <p className="slh-eyebrow">Higher education</p>
        <Heading title="Explore degree pathways" text="Discover academic options for your next stage of education." href="/education" action="Explore all pathways"/>
        {!degreeCatalogue.settled?<p className="slh-state" role="status">Loading published degree listings…</p>:degreeCatalogue.unavailable?<div className="slh-state" role="status">Degree availability could not be confirmed. <button type="button" onClick={degreeCatalogue.reload}>Try again</button></div>:realDegrees.length?
          <CatalogueRail id="slh-degrees-track" label="degree listings" count={realDegrees.length}>
            {realDegrees.map(degree=><AcademicCard key={degree.slug} degree={degree}/>)}
          </CatalogueRail>:<div className="slh-degree-feature slh-degree-empty">
            <CatalogueRail id="slh-degree-pathways-track" label="degree pathways" count={2} toolbar={<span className="slh-compact-type">Pathway discovery</span>}>
              <AcademicPathway level="UNDERGRADUATE"/>
              <AcademicPathway level="POSTGRADUATE"/>
            </CatalogueRail>
            <p className="slh-degree-disclosure">No individual degree listing is confirmed.</p>
          </div>}
        {degreeCatalogue.settled&&!degreeCatalogue.unavailable&&<p className="slh-degree-disclosure">Skylent does not award degrees. Review published institution and admission details before applying.</p>}
      </div></section>}
      {visible.skylab.visible&&<LearningSample lab={lab}/>}
      {visible.skylab.visible&&<section className="slh-section" id="skylab"><div className="slh-wrap"><p className="slh-eyebrow">Skylab</p><Heading title="This is what learning looks like." href="/labs" action="Explore Skylab"/>
      <div className="slh-offers"><article className="slh-project"><div className="slh-project-display"><div className="slh-workspace"><header><strong>Skylent</strong><small>Data analytics · work sample</small></header><div className="slh-work-body"><p className="slh-label">{lab.title}</p><h3>{lab.chartTitle}</h3><Chart lab={lab}/><p className="slh-note">{lab.chartCaption}</p></div></div></div><div className="slh-project-copy"><p className="slh-eyebrow">Data Analytics · Example project</p><h3>From data to a useful decision.</h3><p>{lab.description}</p><Link className="slh-link" to={lab.action.href}>{lab.action.label} →</Link></div></article><article className="slh-project"><div className="slh-project-display"><div className="slh-workspace"><header><strong>Skylent</strong><small>Product · work sample</small></header><div className="slh-work-body"><p className="slh-label">Product case · example</p><h3>A clearer problem.<br/>A better decision.</h3><p>Problem: important store exceptions get lost.</p><p>Evidence: case notes and user interviews.</p><div className="slh-question">What deserves attention first?</div></div></div></div><div className="slh-project-copy"><p className="slh-eyebrow">Product Management · Example project</p><h3>From problem to prototype.</h3><p>Frame the problem, prioritise one idea and define a small experiment.</p><Link className="slh-link" to="/programmes/product-management">Explore the programme →</Link></div></article></div>
      </div></section>}
      {visible.skyai.visible&&<Guidance key={aiSampleRevisions(ai).practice} ai={ai}/>}
      {visible.mentors.visible&&<section className="slh-section" id="mentors"><div className="slh-wrap"><p className="slh-eyebrow">People who guide you</p><Heading title="Good questions. Better work."/>
      {mentors.length?<div className="slh-people">{mentors.map(person=><article className="slh-person" key={person.id}>{person.image&&<img src={person.image.src} alt={person.image.alt} loading="lazy"/>}<h3>{person.name}</h3><p>{person.role}</p><p>{person.bio}</p></article>)}</div>:<ReviewExample lab={lab}/>}</div></section>}
      <Career lab={lab}/>
      {(!production||companies.length>0)&&<section className="slh-section" id="companies"><div className="slh-wrap"><Heading title={content.companyLogos.label||"Industry relationships."}/>{companies.length?<div className="slh-people" aria-label={content.companyLogos.label}>{companies.map(company=><article key={company.id} className="slh-company">{company.href&&resolveHomepageHref(company.href,content,available,location.search)?<a href={resolveHomepageHref(company.href,content,available,location.search)!}><img src={company.src} alt={company.name} loading="lazy"/><span>{company.name}</span></a>:<><img src={company.src} alt={company.name} loading="lazy"/><span>{company.name}</span></>}</article>)}</div>:<p className="slh-state">Verified relationships will appear here when published.</p>}</div></section>}
      {(!production||stories.length>0)&&<section className="slh-section" id="testimonials"><div className="slh-wrap"><p className="slh-eyebrow">Learner stories</p><Heading title="The person behind the project."/>{stories.length?<div className="slh-people">{stories.map(story=><article className="slh-person" key={story.id}>{story.image&&<img src={story.image.src} alt={story.image.alt} loading="lazy"/>}<blockquote>{story.quote}</blockquote><h3>{story.name}</h3><p>{story.role||story.course}</p></article>)}</div>:<div className="slh-editorial"><img src={group} alt="Illustrative photograph of people learning together" loading="lazy"/><div><p className="slh-label">Story layout preview</p><h3>Every journey has a starting point.</h3><ul className="slh-checklist"><li>What they wanted to learn</li><li>The work they created</li><li>What changed along the way</li></ul><p className="slh-note">Illustrative photo. Approved learner stories will appear after publication with consent.</p></div></div>}</div></section>}
      <section className="slh-section" id="our-story"><div className="slh-wrap slh-feature"><div className="slh-feature-copy"><p className="slh-eyebrow">Our starting point</p><h2>Education should open things up.</h2><p>Skills you can use. From India, for a world of learners.</p><Link className="slh-link" to="/about">The story behind Skylent →</Link></div><img className="slh-story-photo" src={storyPhoto} alt="Illustrative photograph of a learner working on a laptop" loading="lazy"/></div></section>
      <section className="slh-section" id="faq"><div className="slh-wrap slh-faq"><div><p className="slh-eyebrow">A few useful answers</p><h2>Before you begin.</h2><p>Still wondering about something?</p><Link className="slh-link" to="/contact">Talk to Skylent →</Link></div><div>{[
        ["Who are these programmes for?","Explore the programme catalogue for the level, prerequisites and learning goals of each published offering."],
        ["How does the learning work?","Read courses and notes, practise the concepts, and complete a task or project where included in your programme."],
        ["Can I try something before signing up?","Use the prepared learning example above or explore the public SQL practice lab."],
        ["What work could I leave with?","Each programme describes the practical work and outputs included in its curriculum."],
        ["How is AI used here?","SkyAI helps explain concepts and guide your next attempt. The homepage example is prepared, not live AI."],
        ["Where can I check fees, timing and enrolment?","Use the published programme or degree listing for current details and availability."]
      ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></div></section>
      <section className="slh-section slh-closing"><div className="slh-wrap"><div className="slh-closing-panel"><div><h2>A skill today.<br/>A new possibility tomorrow.</h2></div><Link className="slh-btn slh-white-btn" to="/programmes">Find your programme →</Link></div></div></section>
    </main>
    <footer className="slh-footer"><div className="slh-wrap"><div className="slh-footgrid"><div><Brand/><p>{content.footer.description}</p><a href={"mailto:"+content.footer.supportEmail}>{content.footer.supportEmail}</a>{content.footer.address&&<address>{content.footer.address}</address>}</div>{content.footer.columns.filter(column=>column.links.some(visiblePublicLink)).map((column,i)=><div key={i}><h3>{column.title}</h3>{column.links.filter(visiblePublicLink).map((link,j)=>{const href=production?resolveHomepageHref(link.href,content,available,location.search):link.href;return href?<a key={j} href={href}>{link.label}</a>:null})}</div>)}</div><div className="slh-footbottom"><span>{content.footer.copyright}</span>{!production&&<span>Homepage design preview · not the live website</span>}<Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></div></div></footer>
    {production&&<SiteAssistant/>}
  </div></HomepageLinksContext.Provider>
}
