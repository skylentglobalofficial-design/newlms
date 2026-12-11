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
import campus from "@/assets/site/home/degree-management-960.webp"
import "./HomeDirectionPreview.css"

const desk = "/content/programs/study-desk.jpg"
const library = "/content/programs/study-library.jpg"
const group = "/content/programs/study-university.jpg"
// Replace only with the approved founder video URL after delivery.
const purposeFilmSrc: string = ""
const genericMentors = new Set(["subject-specialists", "project-reviewers", "learning-guidance"])
const nav = [["Courses","programmes"],["Degrees","degrees"],["Skylab","skylab"],["SkyAI","skyai"]] as const

function Brand() { return <Link className="slh-brand" to="/preview/homepage"><img src="/skylent-ribbon-mark.png" alt="" width="34" height="34"/><span>Skylent</span></Link> }
function Heading({title, text, href, action}: {title:string; text?:string; href?:string; action?:string}) { return <div className="slh-heading"><div><h2>{title}</h2>{text && <p>{text}</p>}</div>{href && <Link className="slh-link" to={href}>{action} →</Link>}</div> }
function OfferCard({title, category, description, facts, href, photo, alt, action, status}: {title:string; category:string; description?:string; facts:string[]; href:string; photo:string; alt:string; action:string; status?:string}) {
  const [failed,setFailed]=useState(false)
  return <article className="slh-offer"><div className="slh-cover"><img src={failed?desk:photo} onError={()=>setFailed(true)} alt={failed?"Illustrative study workspace":alt} loading="lazy" decoding="async" width="800" height="450"/></div><div className="slh-offer-body"><span className="slh-label">{category}</span><h3>{title}</h3>{description && <p className="slh-desc">{description}</p>}<div className="slh-facts">{facts.filter(Boolean).map((fact,i)=><span key={i}>{fact}</span>)}</div><div className="slh-offer-bottom">{status && <span>{status}</span>}<Link className="slh-btn slh-outline" to={href}>{action} <span aria-hidden="true">→</span></Link></div></div></article>
}
function cover(row: CatalogueCardRow) { if(row.coverUrl)return row.coverUrl; const kind=catalogueCoverKind(row); return kind==="analytics"?analytics:kind==="business"||kind==="marketing"||kind==="design"?product:desk }
function Film() {
  const ref=useRef<HTMLVideoElement>(null), [motion,setMotion]=useState(true)
  useEffect(()=>{
    const video=ref.current;if(!video)return
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)")
    let visible=false
    function sync(){ if(!video)return; if(visible&&motion&&!reduced.matches&&document.visibilityState==="visible")void video.play().catch(()=>{});else video.pause() }
    const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.intersectionRatio>=.35);sync()},{threshold:[0,.35]})
    observer.observe(video); reduced.addEventListener("change",sync);document.addEventListener("visibilitychange",sync)
    return ()=>{observer.disconnect();reduced.removeEventListener("change",sync);document.removeEventListener("visibilitychange",sync);video.pause()}
  },[motion])
  return <section className="slh-section slh-film-section" id="journey"><div className="slh-wrap"><Heading title="Why we’re building Skylent." text="Learning is only the beginning."/><div className="slh-film">{purposeFilmSrc?<video ref={ref} src={purposeFilmSrc} poster={desk} muted playsInline preload="none" loop aria-label="The Skylent story"/>:<div className="slh-film-still"><img src={desk} alt="Illustrative photograph of a study workspace" loading="lazy"/><div><span className="slh-label">THE SKYLENT STORY</span><h3>What if learning went further?</h3><p>Final founder film awaiting upload.</p></div></div>}</div>{purposeFilmSrc&&<button className="slh-motion" type="button" onClick={()=>setMotion(v=>!v)}>{motion?"Pause motion":"Enable motion"}</button>}</div></section>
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
  const lab=content.labPreview, ai=content.aiPreview,max=Math.max(1,...lab.chartRows.map(row=>row.value))
  return <div className="slh">
    <header className="slh-header"><div className="slh-wrap slh-nav"><Brand/><button type="button" className="slh-menu" aria-expanded={menu} aria-controls="slh-navigation" onClick={()=>setMenu(v=>!v)}>Menu</button><nav id="slh-navigation" className={menu?"slh-links slh-open":"slh-links"} aria-label="Main navigation">{nav.map(([name,id])=><a key={id} href={"#"+id} onClick={()=>setMenu(false)}>{name}</a>)}</nav><div className="slh-nav-actions"><Link to="/login">Sign in</Link><Link className="slh-btn" to="/signup">Get started</Link></div></div></header>
    <main>
      <section className="slh-hero"><div className="slh-wrap"><h1>Build skills.<br/><span>Put them to work.</span></h1><p>Courses and notes. Guided practice. Real-world tasks.</p><div className="slh-actions"><a className="slh-btn" href="#programmes">Explore programmes →</a><a className="slh-btn slh-outline" href="#journey">See how it works ↓</a></div></div></section>
      <Film/>
      <section className="slh-section" id="programmes"><div className="slh-wrap"><Heading title="Find your programme." text="Build knowledge, practice and work in your chosen field." href="/programmes" action="All programmes"/>
      {subjects.length>1&&<div className="slh-filters" role="group" aria-label="Filter programmes by subject"><button aria-pressed={!selection} type="button" onClick={()=>setSubject("")}>All</button>{subjects.map(s=><button type="button" aria-pressed={selection===s.value} key={s.value} onClick={()=>setSubject(s.value)}>{s.label}</button>)}</div>}
      {programs.loading||courses.loading?<p className="slh-state" role="status">Loading published programmes…</p>:programs.offline||courses.offline?<div className="slh-state" role="status">The current catalogue could not be confirmed. <button type="button" onClick={()=>{void programs.reload();void courses.reload()}}>Try again</button></div>:displayed.length?<div className="slh-offers">{displayed.map(row=><OfferCard key={row.key} title={row.title} category={[row.subject,row.type].filter(Boolean).join(" · ")} description={row.line} facts={[row.duration,row.format,row.level]} href={row.href} photo={cover(row)} alt="Illustrative learning photograph" action={row.selection.kind==="course"?"View course":"View programme"} status={row.open?"Open for enrolment":"View details"}/>)}</div>:<p className="slh-state">No published programmes are available right now.</p>}
      </div></section>
      <section className="slh-section" id="degrees"><div className="slh-wrap"><Heading title="Explore degree pathways." text="Find an academic route for your next stage of education." href="/education" action="All degrees"/>
      {!degreeCatalogue.settled?<p className="slh-state" role="status">Loading published degree listings…</p>:degreeCatalogue.unavailable?<div className="slh-state" role="status">Degree availability could not be confirmed. <button type="button" onClick={degreeCatalogue.reload}>Try again</button></div>:realDegrees.length?<div className="slh-offers">{realDegrees.slice(0,6).map(degree=><OfferCard key={degree.slug} title={degree.title} category={degreeLevelName(degree.level)} description={degree.description} facts={[degree.duration??"",deliveryModeLabel(degree.deliveryMode),degree.institution?.verified?degree.institution.name:""]} href={degreePath(degree)} photo={degree.heroAsset?.src||campus} alt={degree.heroAsset?.alt||"Illustrative campus photograph"} action="View degree pathway" status={degree.status==="open"?"Open listing":degree.status==="waitlist"?"Waitlist":"Coming soon"}/>)}</div>:<><p className="slh-note">Browse by study level. No individual degree listing is confirmed.</p><div className="slh-offers">{([{level:"UNDERGRADUATE",title:"Undergraduate pathways",photo:campus},{level:"POSTGRADUATE",title:"Postgraduate pathways",photo:library}] as const).map(item=><OfferCard key={item.level} title={item.title} category="Degree pathway" description="Browse published options and eligibility requirements." facts={[]} href={degreeListingPath(null,item.level)} photo={item.photo} alt="Illustrative academic photograph" action="Explore pathways"/>)}</div></>}
      </div></section>
      <section className="slh-section" id="skylab"><div className="slh-wrap slh-feature"><div className="slh-feature-copy"><span className="slh-label">Skylab</span><h2>From prototype to product.</h2><p>Start with a problem. Make a first version, test your idea and improve it into something useful.</p><ol><li>Understand the brief</li><li>Practise and build</li><li>Review your work</li></ol><Link className="slh-btn" to="/labs">Explore Skylab →</Link></div><div className="slh-workspace"><header><strong>{lab.title}</strong><small>Learning example</small></header><div className="slh-work-body"><p>{lab.description}</p><h3>{lab.chartTitle}</h3><div className="slh-chart">{lab.chartRows.map(row=><div key={row.name}><span>{row.name}</span><span className="slh-track"><i style={{width:(row.value/max*100)+"%"}}/></span><b>{row.value.toLocaleString()}</b></div>)}</div><p className="slh-note">{lab.chartCaption} · Learning example, not learner outcomes.</p></div></div></div></section>
      <section className="slh-section" id="skyai"><div className="slh-wrap slh-feature slh-reverse"><div className="slh-feature-copy"><span className="slh-label">SkyAI</span><h2>Help when you need it.</h2><p>Ask a question, understand the next step and improve your own work. Guidance belongs inside learning.</p><Link className="slh-btn" to="/labs/sql-practice?task=returns">See a guided practice →</Link></div><div className="slh-workspace"><header><strong>SkyAI</strong><small>Guidance example</small></header><div className="slh-work-body"><p className="slh-question">{ai.question}</p><h3>{ai.conceptTitle}</h3><p>{ai.summary||ai.concept}</p><ol>{ai.planSteps.slice(0,3).map((step,i)=><li key={i}>{step}</li>)}</ol><p className="slh-note">Prepared example; not a live AI conversation.</p></div></div></div></section>
      <section className="slh-section" id="mentors"><div className="slh-wrap"><Heading title="Meet your mentors." text="Subject expertise. Thoughtful feedback. A human perspective on your work."/>
      {mentors.length?<div className="slh-people">{mentors.map(person=><article className="slh-person" key={person.id}>{person.image&&<img src={person.image.src} alt={person.image.alt} loading="lazy"/>}<h3>{person.name}</h3><p>{person.role}</p><p>{person.bio}</p></article>)}</div>:<div className="slh-editorial"><img src={group} alt="Illustrative photograph of adults learning together" loading="lazy"/><div><h3>Support through your learning journey.</h3><p>Published mentor profiles will appear here when confirmed.</p><p className="slh-note">Illustrative stock photograph; not Skylent mentors.</p></div></div>}</div></section>
      <section className="slh-section" id="companies"><div className="slh-wrap"><Heading title="Industry relationships."/>{companies.length?<div className="slh-people" aria-label={content.companyLogos.label}>{companies.map(company=><article key={company.id} className="slh-company"><img src={company.src} alt={company.name} loading="lazy"/><span>{company.name}</span></article>)}</div>:<p className="slh-state">Verified relationships will appear here when published.</p>}</div></section>
      <section className="slh-section" id="testimonials"><div className="slh-wrap"><Heading title="What learners say."/>{stories.length?<div className="slh-people">{stories.map(story=><article className="slh-person" key={story.id}><blockquote>{story.quote}</blockquote><h3>{story.name}</h3><p>{story.role||story.course}</p></article>)}</div>:<p className="slh-state">Learner stories will appear after publication with consent.</p>}</div></section>
    </main>
    <footer className="slh-footer"><div className="slh-wrap"><div className="slh-footgrid"><div><Brand/><p>{content.footer.description}</p><a href={"mailto:"+content.footer.supportEmail}>{content.footer.supportEmail}</a></div>{content.footer.columns.map((column,i)=><div key={i}><h3>{column.title}</h3>{column.links.map((link,j)=><a key={j} href={link.href}>{link.label}</a>)}</div>)}</div><div className="slh-footbottom"><span>{content.footer.copyright}</span><span>Homepage design preview · not the live website</span></div></div></footer>
  </div>
}
