import { useId, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { NORTHWIND, NORTHWIND_MONTHS, rupees } from "@/components/programme/programme-content"
import { degreePath, deliveryModeLabel, type Degree } from "@/lib/degrees"
import type { useDegreeCatalogue } from "@/hooks/useDegreeCatalogue"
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
function Icon({name}: {name: IconName}) {
  return <svg className="se-icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>
}
function SectionTitle({eyebrow,title,description,action}: {eyebrow:string;title:ReactNode;description:string;action?:ReactNode}) {
  return <header className="se-heading"><div><p className="se-eyebrow">{eyebrow}</p><h2>{title}</h2><p>{description}</p></div>{action}</header>
}
function Action({to,children,outline=false}: {to:string;children:ReactNode;outline?:boolean}) {
  return <Link className={"se-btn "+(outline?"se-outline":"se-primary")} to={to}>{children}<Icon name="arrow"/></Link>
}
export function ApprovedHero(){
  const dialog=useRef<HTMLDialogElement>(null)
  return <section className="se-hero" id="hero" aria-labelledby="se-title">
    <div className="se-wrap se-hero-grid">
      <div className="se-hero-copy">
        <div className="se-hero-message">
          <h1 id="se-title">Learn. Build.<br/>Innovate with <span>Skylent.</span></h1>
          <p>Industry-relevant courses, AI-powered learning, and hands-on innovation — all in one platform.</p>
          <div className="se-actions" data-clear-launcher><Action to="/courses">Explore courses</Action><button className="se-btn se-outline" type="button" onClick={()=>dialog.current?.showModal()}><Icon name="layers"/> Platform overview</button></div>
        </div>
        <div className="se-company-logos" role="group" aria-label="Company logo placeholders" data-clear-launcher>
          <p className="se-company-label">Company logos <span>Coming soon</span></p>
          {/* Reserved layout only: no company affiliation or learner count is asserted. */}
          <div className="se-company-placeholders" aria-hidden="true">
            <span className="se-logo-placeholder"/><span className="se-logo-placeholder"/>
            <span className="se-logo-placeholder"/><span className="se-logo-placeholder"/>
          </div>
        </div>
      </div>
      <figure className="se-hero-photo">
        <div className="se-portrait-stage">
          <div className="se-portrait-art">
            <img src="/images/skylent-learner-portrait-v2.webp" width="1024" height="1536"
              alt="A smiling woman in a purple sweater holding a laptop and looking toward the headline" draggable={false} fetchPriority="high" decoding="async" />
          </div>
          <svg className="se-portrait-rays" viewBox="0 0 50 42" aria-hidden="true">
            <path d="m4 34 13 1 M12 15l12 8 M32 4l5 13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <a className="se-portrait-card se-portrait-project" href="#skylab" data-clear-launcher>
            <span className="se-square"><Icon name="lab" /></span><span>Project-led<br />Learning</span>
          </a>
          <a className="se-portrait-card se-portrait-ai" href="#skyai" data-clear-launcher>
            <span className="se-square"><Icon name="ai" /></span><span>AI-powered<br />Learning</span>
          </a>
        </div>
      </figure>
    </div>
    <dialog ref={dialog} className="se-dialog" aria-labelledby="se-overview-title"><div className="se-dialog-head"><h2 id="se-overview-title">The Skylent learning ecosystem</h2><button className="se-btn se-outline" onClick={()=>dialog.current?.close()} type="button" autoFocus>Close</button></div><p>Choose a learning path, practise, and keep your work together.</p>{([["Courses","/courses","book"],["Degree pathways","#degrees","degree"],["SkyLab","#skylab","lab"],["SkyAI","#skyai","ai"],["Learner dashboard","/dashboard/student","people"]] as const).map(([label,to,icon])=><Link className="se-overview-row" key={to} to={to} onClick={()=>dialog.current?.close()}><Icon name={icon}/>{label}<Icon name="arrow"/></Link>)}</dialog>
  </section>
}

export function ApprovedDegrees({degrees,settled,unavailable,reload}:ReturnType<typeof useDegreeCatalogue>){
  const [level,setLevel]=useState<Degree["level"]>("UNDERGRADUATE")
  const items=unavailable?[]:degrees.filter(d=>d.level===level)
  return <section id="degrees" className="se-section se-wash"><div className="se-wrap">
    <SectionTitle eyebrow="Degrees" title="Build your academic future." description="Explore undergraduate and postgraduate degree pathways." action={<div className="se-segments" role="group" aria-label="Degree level">{(["UNDERGRADUATE","POSTGRADUATE"] as const).map(l=><button type="button" key={l} aria-pressed={level===l} onClick={()=>setLevel(l)}>{l==="UNDERGRADUATE"?"Undergraduate":"Postgraduate"}</button>)}</div>}/>
    {!settled?<p role="status">Checking degree listings…</p>:unavailable?<p role="status">Degree availability could not be confirmed. <button className="se-text-button" onClick={reload} type="button">Try again</button></p>:<div className="se-degree-grid">{items.map(d=><article key={d.slug} className="se-card se-degree-card"><div className="se-degree-art" aria-hidden="true"><Icon name="degree"/></div><div><span className="se-tag">{d.sample?"Planned pathway":deliveryModeLabel(d.deliveryMode)}</span><h3>{d.title}</h3><p>{d.discipline} · {deliveryModeLabel(d.deliveryMode)}</p><Action to={degreePath(d)} outline>View degree pathway</Action></div></article>)}{!items.length&&<p>No published listings for this level yet.</p>}</div>}
    <p className="se-note">Sample pathways are subject to partner confirmation. Check each listing for published information.</p>
  </div></section>
}

const labViews=[["Overview","layers"],["Prototype","chart"],["Slide deck","play"],["Case study","book"]] as const
const slides=[["Problem","Which category earns the most after returns?","Start with the fictional Retail Sales extract and identify which records are valid."],["Approach","Compare net revenue","Apply discounts, exclude returns and group by category."],["Evidence","Show the result","Explain how the calculation supports your recommendation."],["Next step","Check your assumptions","Compare demand and inventory constraints before making a decision."]] as const
function RevenueChart({rows}:{rows:ReadonlyArray<{name:string;value:number}>}){
  const max=Math.max(1,...rows.map(x=>x.value))
  return <div className="se-chart" aria-label="Illustrative net revenue chart">{rows.map(x=><div key={x.name} className="se-bar-group"><span>{x.name}</span><div className="se-track"><i style={{width:(100*x.value/max)+"%"}}/></div><b>{rupees(x.value)}</b></div>)}</div>
}
export function SkyLabShowcase({embedded=false}:{embedded?:boolean}){
  const [view,setView]=useState<(typeof labViews)[number][0]>("Overview")
  const [by,setBy]=useState<"category"|"month">("category")
  const [slide,setSlide]=useState(0)
  const [reviews,setReviews]=useState(true)
  const rows=by==="category"?NORTHWIND.categories:NORTHWIND_MONTHS
  return <section className={"se-section se-lab"+(embedded?" se-embedded":"")} id={embedded?undefined:"skylab"}><div className="se-wrap">
    {!embedded&&<SectionTitle eyebrow="Build · experiment · showcase" title={<>Meet <span className="se-accent">SkyLab.</span></>} description="Turn your ideas into a project you can build, present and explain." action={<Action to="/os">Explore SkyLab</Action>}/>}
    <div className="se-product"><header className="se-product-head"><div><strong><Icon name="lab"/> SkyLab</strong><p>Build, experiment and showcase real-world solutions.</p></div><Action to={embedded?"/career-os/projects":"/dashboard/student#student-projects"} outline>My projects</Action></header>
      <div className="se-lab-grid"><div className="se-lab-stage">
        <div className="se-project"><div className="se-project-copy"><span className="se-tag">Example project</span><h3>Retail Sales Review</h3><p>Turn a fictional retail sales extract into a clear recommendation.</p><p className="se-note">Data Analytics · SQL · Business evidence</p><Action to="/labs/sql-practice?task=returns" outline>Try the SQL lab</Action></div>
          <div className="se-project-screen" aria-live="polite">
            {view==="Overview"&&<><h4>Net revenue by category</h4><RevenueChart rows={NORTHWIND.categories}/><p className="se-note">Fictional teaching dataset</p></>}
            {view==="Prototype"&&<><div className="se-segments" role="group" aria-label="Chart breakdown"><button type="button" aria-pressed={by==="category"} onClick={()=>setBy("category")}>By category</button><button type="button" aria-pressed={by==="month"} onClick={()=>setBy("month")}>By month</button></div><RevenueChart rows={rows}/><p className="se-note">Calculated from the course example.</p></>}
            {view==="Slide deck"&&<><div className="se-slide"><span>{slides[slide][0]}</span><h4>{slides[slide][1]}</h4><p>{slides[slide][2]}</p></div><div className="se-slide-controls"><button type="button" className="se-btn se-outline" disabled={slide===0} onClick={()=>setSlide(s=>s-1)}>Previous</button><span>{slide+1} / {slides.length}</span><button type="button" className="se-btn se-outline" disabled={slide===slides.length-1} onClick={()=>setSlide(s=>s+1)}>Next</button></div></>}
            {view==="Case study"&&<div className="se-case"><h4>The project story</h4>{slides.map(x=><p key={x[0]}><b>{x[0]}</b> · {x[2]}</p>)}</div>}
          </div></div>
        <div className="se-lab-tabs" role="group" aria-label="Project presentation">{labViews.map(([label,icon])=><button key={label} type="button" aria-pressed={view===label} onClick={()=>setView(label)}><Icon name={icon}/>{label}</button>)}</div>
      </div><aside className="se-reviews"><div className="se-segments" role="group" aria-label="Project discussion"><button type="button" aria-pressed={reviews} onClick={()=>setReviews(true)}>Reviews</button><button type="button" aria-pressed={!reviews} onClick={()=>setReviews(false)}>Comments</button></div>{reviews?<><article><b>Example reviewer feedback</b><p>Explain why net revenue supports your recommendation.</p></article><article><b>Suggested next step</b><p>Compare demand and inventory constraints.</p></article></>:<p className="se-note">No learner comments. This is a public sample project.</p>}</aside></div>
    </div>
  </div></section>
}
type AiMode="explain"|"practice"|"summary"|"plan"|"insights"|"prompts"|"notes"
const aiMenu=[["explain","ai","Chat"],["plan","book","Workspace"],["insights","chart","Skill insights"],["prompts","layers","Prompt library"],["notes","note","My notes"]] as const
const aiTiles=[["explain","book","Explain concepts"],["practice","target","Solve practice questions"],["summary","note","Summarise content"],["plan","calendar","Plan my learning"]] as const
export function SkyAIShowcase({embedded=false,resumeHref,progress}:{embedded?:boolean;resumeHref?:string;progress?:number}){
  const inputId=useId()
  const [mode,setMode]=useState<AiMode>("explain")
  const [open,setOpen]=useState(false)
  const [answer,setAnswer]=useState<number|null>(null)
  const [note,setNote]=useState("")
  const [prompt,setPrompt]=useState("")
  const [message,setMessage]=useState("")
  const pick=(m:AiMode)=>{setMode(m);setOpen(true);setMessage("")}
  const verifiedProgress=typeof progress==="number"&&Number.isFinite(progress)?Math.min(100,Math.max(0,Math.round(progress))):null
  return <section id={embedded?undefined:"skyai"} className={"se-section se-wash se-ai"+(embedded?" se-embedded":"")}><div className="se-wrap">
    {!embedded&&<SectionTitle eyebrow="Your learning companion" title={<>Meet <span className="se-accent">SkyAI.</span></>} description="Personalised learning support, built around what you are learning." action={<Action to="/dashboard/student#skyai">Explore SkyAI</Action>}/>}
    <div className="se-product"><header className="se-product-head"><strong><Icon name="ai"/> SkyAI</strong><p>Learning companion · guided example</p></header><div className="se-ai-grid">
      <aside className="se-ai-rail"><b><Icon name="ai"/> SkyAI</b>{aiMenu.map(([m,icon,label])=><button key={m} type="button" aria-pressed={open&&mode===m} onClick={()=>pick(m)}><Icon name={icon}/>{label}</button>)}</aside>
      <div className="se-ai-main"><div className="se-ai-intro"><h3>Meet <span className="se-accent">SkyAI</span></h3><p>Your personalised AI study assistant.</p></div><div className="se-orbit">{aiTiles.map(([m,icon,label],i)=><button type="button" key={m} className={"se-orbit-"+i} onClick={()=>pick(m)}><Icon name={icon}/>{label}</button>)}<img src="/images/skylent-approved-skyai.svg" width="230" height="214" alt="SkyAI violet learning companion"/></div>
        <form className="se-prompt" onSubmit={e=>{e.preventDefault();if(!prompt.trim())return;setMessage("This preview has a fixed SQL example. Choose a learning action below or open an enrolled lesson for contextual SkyAI.");setOpen(true);setMode("explain")}}><label className="se-sr" htmlFor={inputId}>Ask about the sample lesson</label><input id={inputId} value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={300} required placeholder="Ask SkyAI about your studies…"/><button aria-label="Send guided sample prompt" type="submit"><Icon name="arrow"/></button></form>
        <div className="se-suggested"><b>Suggested prompts</b><div>{([["explain","Explain this concept simply"],["plan","Create a study plan for this week"],["practice","Quiz me on this topic"]] as const).map(([m,label])=><button type="button" key={m} onClick={()=>pick(m)}>{label}</button>)}</div></div>
        {open&&<div className="se-ai-answer" aria-live="polite">{message&&<p>{message}</p>}
          {mode==="explain"&&<><h4>SQL · WHERE and HAVING</h4><p>WHERE filters rows before GROUP BY. HAVING filters grouped results after aggregation.</p><button className="se-btn se-outline" type="button" onClick={()=>pick("practice")}>Try a question</button></>}
          {mode==="practice"&&<><h4>Which clause filters grouped totals?</h4><div className="se-actions">{["WHERE","HAVING"].map((x,i)=><button className="se-btn se-outline" key={x} type="button" aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{x}</button>)}</div>{answer!==null&&<p>{answer===1?"Correct. HAVING filters aggregated results.":"WHERE filters individual rows before aggregation. Try HAVING."}</p>}</>}
          {mode==="summary"&&<><h4>Summary · SQL filters</h4><p>Filter individual records before grouping; filter aggregate totals after grouping.</p></>}
          {mode==="plan"&&<><h4>Your example study plan</h4><ol><li>Review filtering and grouping.</li><li>Try the Retail Sales query.</li><li>Explain the output in your own words.</li></ol></>}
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
  return <><section id="mentors" className="se-section"><div className="se-wrap"><SectionTitle eyebrow="The people behind learning" title="Support at each step." description="Explore how guidance and feedback fit into your learning path."/><div className="se-degree-grid">{([["Subject specialists","Ask about concepts behind your coursework.","book"],["Project reviewers","Use feedback to improve your decisions and evidence.","note"],["Learning guidance","Find a path and decide what to work on next.","target"]] as const).map(([title,desc,icon])=><article className="se-card se-mentor" key={title}><span className="se-square"><Icon name={icon}/></span><h3>{title}</h3><p>{desc}</p></article>)}</div><p className="se-note">Mentor availability varies by programme. Verified profiles and testimonials will appear when available.</p></div></section><section className="se-close"><div className="se-wrap"><div><h2>Ready to build what's next?</h2><p>Start by finding a learning path that fits your goals.</p></div><Action to="/courses" outline>Explore courses</Action></div></section></>
}
