import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { rupees } from "@/components/programme/programme-content"
import { degreePath, deliveryModeLabel, type Degree } from "@/lib/degrees"
import type { useDegreeCatalogue } from "@/hooks/useDegreeCatalogue"
import { useSiteContent } from "@/hooks/useSiteContent"
import { useHomepageLinkResolver, useHomepageSectionAvailability } from "@/context/HomepageLinksContext"
import { HOMEPAGE_OVERVIEW_HASH, resolveHomepageLinks } from "@/lib/homepage-links"
import "./ApprovedEcosystem.css"

type IconName = "arrow" | "play" | "check" | "lab" | "ai" | "book" | "target" | "chart" | "calendar" | "note" | "people" | "layers" | "degree"
const paths: Record<IconName, string> = {
  arrow:"M4 12h15m-6-6 6 6-6 6", play:"m9 5 12 7-12 7z", check:"m5 12 4 4L19 6",
  lab:"M9 3h6M10 3v7L4 20h16l-6-10V3M7 16h10", ai:"m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z",
  book:"M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2zm0 0v15",
  target:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  chart:"M4 3v17h17M8 15v-3m5 3V7m5 8v-5",
  calendar:"M4 6h16v15H4zM8 3v6m8-6v6M4 10h16",
  note:"M5 3h10l4 4v14H5zM15 3v5h4M8 12h8m-8 4h8",
  people:"M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-3a6 6 0 0 1 12 0v3M16 4a4 4 0 0 1 0 8m1 2a5 5 0 0 1 5 5v2",
  layers:"m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5",
  degree:"m2 9 10-5 10 5-10 5zm4 2v5c4 3 8 3 12 0v-5m4-2v7",
}
export function Icon({name}: {name: IconName}) {
  return <svg className="se-icon" data-ai-accent={name === "ai" ? "" : undefined} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>
}
export function SectionTitle({eyebrow,title,description,action}: {eyebrow:string;title:ReactNode;description:string;action?:ReactNode}) {
  return <header className="se-heading"><div><p className="se-eyebrow">{eyebrow}</p><h2>{title}</h2><p>{description}</p></div>{action}</header>
}
export function Action({to,children,outline=false}: {to:string;children:ReactNode;outline?:boolean}) {
  const resolve = useHomepageLinkResolver()
  const href = resolve(to)
  return href ? <Link className={"se-btn "+(outline?"se-outline":"se-primary")} to={href}>{children}<Icon name="arrow"/></Link> : null
}
export function ApprovedHero(){
  const dialog=useRef<HTMLDialogElement>(null)
  const overviewTrigger=useRef<HTMLAnchorElement>(null)
  const returnFocus=useRef<HTMLElement|null>(null)
  const location=useLocation()
  const navigate=useNavigate()
  const { user }=useAuth()
  const currentLocation=useRef(location)
  currentLocation.current=location
  const publicPreview=new URLSearchParams(location.search).get("public")==="1"
  const { content } = useSiteContent()
  const availability = useHomepageSectionAvailability()
  const resolveLink = useHomepageLinkResolver()
  const { hero, companyLogos } = content
  const isDefaultLearnerPhoto = hero.imageTreatment === "photo" && hero.image.src === "/images/skylent-learner-stock.jpg"
  const featureCards = resolveHomepageLinks(hero.featureCards, content, availability, location.search)
  const overviewSteps = resolveHomepageLinks(content.platformOverview.steps, content, availability, location.search)
  const useEditorialSpread = hero.imageTreatment === "photo" && overviewSteps.length > 0
  const learningPath = overviewSteps.length > 0 ? (
    <nav className="se-hero-path" aria-label="Explore the learning experience">
      <span className="se-hero-path-label">The Skylent experience</span>
      <div className="se-hero-path-links">{overviewSteps.slice(0,3).map((step,index) => (
        <Link key={step.id} to={step.href} data-clear-launcher>
          <span className="se-hero-path-number" aria-hidden="true">{String(index+1).padStart(2,"0")}</span>
          <div className="se-hero-path-content"><strong>{step.title}</strong><span>{step.description}</span></div>
          <Icon name="arrow"/>
        </Link>
      ))}</div>
    </nav>
  ) : null
  const secondaryHref = hero.secondaryAction ? resolveLink(hero.secondaryAction.href) : null
  const secondaryIsOverview = secondaryHref?.startsWith("/") && new URL(secondaryHref, "https://skylent.invalid").pathname === "/"
    && new URL(secondaryHref, "https://skylent.invalid").hash === HOMEPAGE_OVERVIEW_HASH

  useEffect(() => {
    const element=dialog.current
    if (!element) return
    if (location.pathname === "/" && location.hash === HOMEPAGE_OVERVIEW_HASH) {
      if (!element.open) {
        const active=document.activeElement
        returnFocus.current=active instanceof HTMLElement && active !== document.body && !element.contains(active) ? active : null
        element.showModal()
      }
    } else if (element.open) element.close()
  }, [location.pathname, location.hash, location.key])

  function closeOverview() {
    // A queued native close event must not undo Back/Forward or a tour-step link.
    if (dialog.current?.open) return
    const current=currentLocation.current
    if (current.pathname !== "/" || current.hash !== HOMEPAGE_OVERVIEW_HASH) return
    const search=new URLSearchParams(current.search)
    if (user && search.get("public") !== "1" && search.get("home") !== "1") search.set("home", "1")
    navigate({ pathname: current.pathname, search: search.toString() ? "?"+search.toString() : "", hash: "" }, { replace: true, state: current.state })
    requestAnimationFrame(() => {
      const original=returnFocus.current?.isConnected ? returnFocus.current : null
      const target=original ?? overviewTrigger.current ?? document.getElementById("main-content")
      target?.focus({ preventScroll: Boolean(original) })
    })
  }
  return <section className="se-hero" id="hero" aria-labelledby="se-title">
    <div className="se-wrap se-hero-grid">
      <div className="se-hero-copy">
        <div className="se-hero-message">
          <p className="se-hero-kicker">Learning beyond lessons</p>
          <h1 id="se-title">{hero.line1}<br/>{hero.line2}{hero.accent && <> <span>{hero.accent}</span></>}</h1>
          <p className="se-hero-description">{hero.description}</p>
          <div className="se-actions" data-clear-launcher>
            <Action to={hero.primaryAction.href}>{hero.primaryAction.label}</Action>
            {hero.secondaryAction && (secondaryIsOverview && secondaryHref
              ? <Link ref={overviewTrigger} className="se-btn se-outline" to={secondaryHref}><Icon name="layers"/>{hero.secondaryAction.label}</Link>
              : <Action to={hero.secondaryAction.href} outline>{hero.secondaryAction.label}</Action>)}
          </div>
          {!useEditorialSpread && learningPath}
        </div>
        {companyLogos.entries.length > 0 && <div className="se-company-logos" role="group" aria-label={companyLogos.label || "Company logos"} data-clear-launcher>
          <p className="se-company-label">{companyLogos.label}</p>
          <div className="se-company-published">{companyLogos.entries.map(logo => {
            const href = logo.href ? resolveLink(logo.href) : null
            return href ? <Link key={logo.id} to={href}><img src={logo.src} alt={logo.name} loading="lazy" draggable={false}/></Link>
              : <img key={logo.id} src={logo.src} alt={logo.name} loading="lazy" draggable={false}/>
          })}</div>
        </div>}
      </div>
      <figure className={"se-hero-photo" + (hero.imageTreatment === "photo" ? " se-hero-photo--photo" : "") + (useEditorialSpread ? " se-hero-photo--spread" : "")}>
        <div className="se-portrait-stage">
          <div className="se-portrait-editorial-panel">
          <div className="se-portrait-art">
            <img data-inward-stock={isDefaultLearnerPhoto ? "" : undefined} src={hero.image.src} width={hero.image.src === "/images/skylent-learner-stock.jpg" ? 4000 : 1024} height={hero.image.src === "/images/skylent-learner-stock.jpg" ? 6000 : 1536}
              alt={hero.image.alt} draggable={false} onDragStart={event => event.preventDefault()} fetchPriority="high" decoding="async"
              style={hero.imageTreatment === "photo" ? { objectPosition: isDefaultLearnerPhoto ? "50% var(--se-stock-focus, 40%)" : `50% ${hero.imagePosition}%` } : undefined} />
          </div>
          </div>
          {useEditorialSpread && learningPath}
          <svg className="se-portrait-rays" viewBox="0 0 50 42" aria-hidden="true">
            <path d="m4 34 13 1 M12 15l12 8 M32 4l5 13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
          {featureCards.map((card, index)=><Link key={index} className={"se-portrait-card "+(index===0?"se-portrait-project":"se-portrait-ai")} to={card.href} data-clear-launcher>
            <span className="se-square"><Icon name={card.icon}/></span><span>{card.label}</span>
          </Link>)}
        </div>
      </figure>
    </div>
    <dialog id="platform-overview" ref={dialog} className="se-dialog se-platform-tour" aria-labelledby="se-overview-title" aria-describedby="se-overview-description" onClose={closeOverview} onClick={event=>{
      if(event.target!==event.currentTarget)return
      const bounds=event.currentTarget.getBoundingClientRect()
      if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.current?.close()
    }}>
      <div className="se-dialog-head"><div><p className="se-eyebrow">{content.brand.name} · Platform overview</p><h2 id="se-overview-title">{content.platformOverview.title}</h2></div><button className="se-tour-close" aria-label="Close platform overview" onClick={()=>dialog.current?.close()} type="button" autoFocus><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div>
      <p id="se-overview-description">{content.platformOverview.description}</p>
      <div className="se-tour-grid">{overviewSteps.map((step,index)=><Link className="se-tour-step" key={step.id} to={publicPreview&&step.href.startsWith("/#")?"/?public=1"+step.href.slice(1):step.href}>
        <div className="se-tour-step-top"><span className="se-square"><Icon name={step.icon}/></span><span>{String(index+1).padStart(2,"0")}</span></div><h3>{step.title}</h3><p>{step.description}</p><span className="se-tour-step-link">Explore <Icon name="arrow"/></span>
      </Link>)}</div>
    </dialog>
  </section>
}

export function ApprovedDegrees({degrees,settled,unavailable,reload}:ReturnType<typeof useDegreeCatalogue>){
  const {content}=useSiteContent()
  const section=content.sections.degrees
  const [level,setLevel]=useState<Degree["level"]>("UNDERGRADUATE")
  const items=unavailable?[]:degrees.filter(d=>d.level===level)
  return <section id="degrees" className="se-section se-wash"><div className="se-wrap">
    <SectionTitle eyebrow={section.eyebrow} title={section.title} description={section.description} action={<div className="se-segments" role="group" aria-label="Degree level">{(["UNDERGRADUATE","POSTGRADUATE"] as const).map(l=><button type="button" key={l} aria-pressed={level===l} onClick={()=>setLevel(l)}>{l==="UNDERGRADUATE"?"Undergraduate":"Postgraduate"}</button>)}</div>}/>
    {!settled?<p role="status">Checking degree listings…</p>:unavailable?<p role="status">Degree availability could not be confirmed. <button className="se-text-button" onClick={reload} type="button">Try again</button></p>:<div className="se-degree-grid">{items.map(d=><article key={d.slug} className="se-card se-degree-card"><div className="se-degree-art" aria-hidden="true"><Icon name="degree"/></div><div><span className="se-tag">{d.sample?"Planned pathway":deliveryModeLabel(d.deliveryMode)}</span><h3>{d.title}</h3><p>{d.discipline} · {deliveryModeLabel(d.deliveryMode)}</p><Action to={degreePath(d)} outline>View degree pathway</Action></div></article>)}{!items.length&&<p>No published listings for this level yet.</p>}</div>}
    {items.some(item=>item.sample)&&<p className="se-note">Planned pathways are subject to partner confirmation. Check each listing for published information.</p>}
  </div></section>
}

const labViews=[["Overview","layers"],["Prototype","chart"],["Slide deck","play"],["Case study","book"]] as const
function RevenueChart({rows}:{rows:ReadonlyArray<{name:string;value:number}>}){
  const max=Math.max(1,...rows.map(x=>x.value))
  return <div className="se-chart" aria-label="Illustrative net revenue chart">{rows.map(x=><div key={x.name} className="se-bar-group"><span>{x.name}</span><div className="se-track"><i style={{width:(100*x.value/max)+"%"}}/></div><b>{rupees(x.value)}</b></div>)}</div>
}
export function SkyLabShowcase({embedded=false}:{embedded?:boolean}){
  const {content}=useSiteContent()
  const section=content.sections.skylab
  const sample=content.labPreview
  const [view,setView]=useState<(typeof labViews)[number][0]>("Overview")
  const [sorted,setSorted]=useState(false)
  const [slide,setSlide]=useState(0)
  const [reviews,setReviews]=useState(true)
  const rows=sorted?[...sample.chartRows].sort((a,b)=>b.value-a.value):sample.chartRows
  const slideIndex=Math.min(slide,sample.slides.length-1)
  const currentSlide=sample.slides[slideIndex]
  return <section className={"se-section se-lab"+(embedded?" se-embedded":"")} id={embedded?undefined:"skylab"}><div className="se-wrap">
    {!embedded&&<SectionTitle eyebrow={section.eyebrow} title={section.title} description={section.description} action={<Action to="/os">Explore SkyLab</Action>}/>}
    <div className="se-product"><header className="se-product-head"><div><strong><Icon name="lab"/> SkyLab</strong><p>Project presentation · public example</p></div><Action to={embedded?"/career-os/projects":"/dashboard/student#student-projects"} outline>My projects</Action></header>
      <div className="se-lab-grid"><div className="se-lab-stage">
        <div className="se-project"><div className="se-project-copy"><span className="se-tag">Example project</span><h3>{sample.title}</h3><p>{sample.description}</p><p className="se-note">{sample.tags.join(" · ")}</p><Action to={sample.action.href} outline>{sample.action.label}</Action></div>
          <div className="se-project-screen" aria-live="polite">
            {view==="Overview"&&<><h4>{sample.chartTitle}</h4><RevenueChart rows={sample.chartRows}/><p className="se-note">{sample.chartCaption}</p></>}
            {view==="Prototype"&&<><div className="se-segments" role="group" aria-label="Chart order"><button type="button" aria-pressed={!sorted} onClick={()=>setSorted(false)}>Original order</button><button type="button" aria-pressed={sorted} onClick={()=>setSorted(true)}>Highest first</button></div><RevenueChart rows={rows}/><p className="se-note">{sample.chartCaption}</p></>}
            {view==="Slide deck"&&<><div className="se-slide"><span>{currentSlide.label}</span><h4>{currentSlide.title}</h4><p>{currentSlide.body}</p></div><div className="se-slide-controls"><button type="button" className="se-btn se-outline" disabled={slideIndex===0} onClick={()=>setSlide(slideIndex-1)}>Previous</button><span>{slideIndex+1} / {sample.slides.length}</span><button type="button" className="se-btn se-outline" disabled={slideIndex===sample.slides.length-1} onClick={()=>setSlide(slideIndex+1)}>Next</button></div></>}
            {view==="Case study"&&<div className="se-case"><h4>The project story</h4>{sample.slides.map((item,index)=><p key={index}><b>{item.label}</b> · {item.body}</p>)}</div>}
          </div></div>
        <div className="se-lab-tabs" role="group" aria-label="Project presentation">{labViews.map(([label,icon])=><button key={label} type="button" aria-pressed={view===label} onClick={()=>setView(label)}><Icon name={icon}/>{label}</button>)}</div>
      </div><aside className="se-reviews"><div className="se-segments" role="group" aria-label="Project discussion"><button type="button" aria-pressed={reviews} onClick={()=>setReviews(true)}>Reviews</button><button type="button" aria-pressed={!reviews} onClick={()=>setReviews(false)}>Comments</button></div>{reviews?<><p className="se-note">Illustrative feedback</p>{sample.feedback.map((item,index)=><article key={index}><b>{item.title}</b><p>{item.body}</p></article>)}</>:<p className="se-note">No learner comments. This is a public sample project.</p>}</aside></div>
    </div>
  </div></section>
}
type AiMode="explain"|"practice"|"summary"|"plan"|"insights"|"prompts"|"notes"
const aiMenu=[["explain","ai","Chat"],["plan","book","Workspace"],["insights","chart","Skill insights"],["prompts","layers","Prompt library"],["notes","note","My notes"]] as const
const aiTiles=[["explain","book","Explain concepts"],["practice","target","Solve practice questions"],["summary","note","Summarise content"],["plan","calendar","Plan my learning"]] as const
export function SkyAIShowcase({embedded=false,resumeHref,progress}:{embedded?:boolean;resumeHref?:string;progress?:number}){
  const {content}=useSiteContent()
  const section=content.sections.skyai
  const sample=content.aiPreview
  const inputId=useId()
  const [mode,setMode]=useState<AiMode>("explain")
  const [open,setOpen]=useState(false)
  const [answer,setAnswer]=useState<number|null>(null)
  const [note,setNote]=useState("")
  const [prompt,setPrompt]=useState("")
  const [message,setMessage]=useState("")
  useEffect(()=>{setAnswer(null)},[sample])
  const pick=(m:AiMode)=>{setMode(m);setOpen(true);setMessage("")}
  const verifiedProgress=typeof progress==="number"&&Number.isFinite(progress)?Math.min(100,Math.max(0,Math.round(progress))):null
  return <section id={embedded?undefined:"skyai"} className={"se-section se-wash se-ai"+(embedded?" se-embedded":"")}><div className="se-wrap">
    {!embedded&&<SectionTitle eyebrow={section.eyebrow} title={section.title} description={section.description} action={<Action to="/dashboard/student#skyai">Explore SkyAI</Action>}/>}
    <div className="se-product"><header className="se-product-head"><strong><Icon name="ai"/> SkyAI</strong><p>Learning companion · guided example</p></header><div className="se-ai-grid">
      <aside className="se-ai-rail"><b><Icon name="ai"/> SkyAI</b>{aiMenu.map(([m,icon,label])=><button key={m} type="button" aria-pressed={open&&mode===m} onClick={()=>pick(m)}><Icon name={icon}/>{label}</button>)}</aside>
      <div className="se-ai-main"><div className="se-ai-intro"><h3>Meet <span className="se-accent">SkyAI</span></h3><p>{sample.intro}</p></div><div className="se-orbit">{aiTiles.map(([m,icon,label],i)=><button type="button" key={m} className={"se-orbit-"+i} onClick={()=>pick(m)}><Icon name={icon}/>{label}</button>)}<img src="/images/skylent-approved-skyai.svg" width="230" height="214" alt="SkyAI violet learning companion" draggable={false}/></div>
        <form className="se-prompt" onSubmit={e=>{e.preventDefault();if(!prompt.trim())return;setMessage("This preview uses a guided example. Choose a learning action below or open an enrolled lesson for contextual SkyAI.");setOpen(true);setMode("explain")}}><label className="se-sr" htmlFor={inputId}>Ask about the sample lesson</label><input id={inputId} value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={300} required placeholder={sample.placeholder}/><button aria-label="Send guided sample prompt" type="submit"><Icon name="arrow"/></button></form>
        <div className="se-suggested"><b>Suggested prompts</b><div>{([["explain","Explain this concept simply"],["plan","Create a study plan for this week"],["practice","Quiz me on this topic"]] as const).map(([m,label])=><button type="button" key={m} onClick={()=>pick(m)}>{label}</button>)}</div></div>
        {open&&<div className="se-ai-answer" aria-live="polite">{message&&<p>{message}</p>}
          {mode==="explain"&&<><h4>{sample.conceptTitle}</h4><p>{sample.concept}</p><button className="se-btn se-outline" type="button" onClick={()=>pick("practice")}>Try a question</button></>}
          {mode==="practice"&&<><h4>{sample.question}</h4><div className="se-actions">{sample.choices.map((choice,i)=><button className="se-btn se-outline" key={choice.label} type="button" aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{choice.label}</button>)}</div>{answer!==null&&sample.choices[answer]&&<p>{sample.choices[answer].correct?"Correct. ":"Review the concept and try again. "}{sample.concept}</p>}</>}
          {mode==="summary"&&<><h4>Summary · {sample.conceptTitle}</h4><p>{sample.summary}</p></>}
          {mode==="plan"&&<><h4>Your example study plan</h4><ol>{sample.planSteps.map((step,index)=><li key={index}>{step}</li>)}</ol></>}
          {mode==="insights"&&<><h4>Learning focus</h4><p>{verifiedProgress===null?"Explore a lesson to see your own progress.":verifiedProgress+"% of your current course completed."}</p></>}
          {mode==="prompts"&&<><h4>Prompt library</h4><div className="se-actions">{aiTiles.map(([m,,label])=><button key={m} type="button" className="se-btn se-outline" onClick={()=>pick(m)}>{label}</button>)}</div></>}
          {mode==="notes"&&<><h4>My notes · session only</h4><textarea aria-label="Your session notes" value={note} onChange={e=>setNote(e.target.value)} maxLength={1000} placeholder="Write a note in your own words…"/><p className="se-note">Notes remain in this session; they are not saved to your account.</p></>}
        </div>}
        <p className="se-note">Guided example, not a live AI response. {resumeHref?<Link to={resumeHref}>Open your lesson for contextual SkyAI →</Link>:<Link to="/dashboard/student#skyai">Open SkyAI in your learner dashboard →</Link>}</p>
      </div>
      <aside className="se-insights"><h4>Your skill insights</h4><div className="se-ring" style={{background:verifiedProgress===null?"#e7dbf9":"conic-gradient(var(--se-violet) "+verifiedProgress+"%,#e7dbf9 0)"}}><b>{verifiedProgress===null?"—":verifiedProgress+"%"}</b></div><p className="se-note">{verifiedProgress===null?"Sign in to see your progress":"Current course progress"}</p><hr/><h4>Learning focus</h4><p>Understand concepts<br/>Apply your learning<br/>Explain your work</p><hr/><h4>Focus next</h4><p>Continue a lesson to get support based on your course.</p></aside>
    </div></div>
  </div></section>
}
export function ApprovedMentors(){
  const {content}=useSiteContent()
  const section=content.sections.mentors
  if(!content.mentors.cards.length)return null
  return <section id="mentors" className="se-section se-guidance"><div className="se-wrap se-guidance-layout"><div><SectionTitle eyebrow={section.eyebrow} title={section.title} description={section.description}/>{content.mentors.note&&<p className="se-note se-guidance-note">{content.mentors.note}</p>}</div><div className="se-guidance-list">{content.mentors.cards.map((card,index)=><article className="se-guidance-card" key={card.id}>
    {card.image?<img className="se-mentor-photo" src={card.image.src} alt={card.image.alt} loading="lazy" draggable={false}/>:<span className="se-square"><Icon name={(["book","note","target"] as const)[index%3]}/></span>}
    <div><h3>{card.name}</h3>{card.role&&<p className="se-note">{card.role}</p>}<p>{card.bio}</p>{card.link&&<Action to={card.link.href} outline>{card.link.label}</Action>}</div>
  </article>)}</div></div></section>
}

export function ApprovedClosing(){
  const {content}=useSiteContent()
  const closing=content.closing
  return <section className="se-close se-close-refined"><div className="se-wrap"><div className="se-close-panel"><div>{closing.eyebrow&&<p className="se-eyebrow">{closing.eyebrow}</p>}<h2>{closing.title}</h2><p>{closing.description}</p></div><div className="se-actions"><Action to={closing.primaryAction.href}>{closing.primaryAction.label}</Action>{closing.secondaryAction&&<Action to={closing.secondaryAction.href} outline>{closing.secondaryAction.label}</Action>}</div></div></div></section>
}
