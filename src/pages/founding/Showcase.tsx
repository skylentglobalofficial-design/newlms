import { programmeTools } from "./programme-tools"
import { SkyLab, Dialog } from "./PortalPreviews"
import { CoursePreview, previewFor } from "./CoursePreview"
import { ProgrammeIcon } from "./ProgrammeIcon"
import { VisitorEnquiry } from "@/components/VisitorEnquiry"
import { useState } from "react"
import { useSiteContent } from "@/hooks/useSiteContent"
import type { Programme } from "../../../server/src/lib/programme-schema"
import "./Showcase.css"

const tools = [
  ["PostgreSQL / SQL", "postgresql", /sql|postgres/i],
  ["Power BI", "microsoft-power-bi", /power\s?bi|dax/i],
  ["Microsoft Excel", "excel", /excel/i],
  ["Python", "python", /python/i],
  ["React", "react", /react/i],
  ["Node.js", "nodejs-icon", /node\b/i],
  ["GitHub", "github-icon", /\bgit(?:hub)?\b|pull request/i],
  ["Figma", "figma", /figma/i],
] as const

export function ToolStrip({ stack }: { stack?: string[] }) {
  const visible = tools.filter(([, , pattern]) => !stack || stack.some(value => pattern.test(value)))
  if (!visible.length) return null
  return <div className="skill-strip">
    <h2>{stack ? "Tools in these programmes" : "Tools & Technologies You Master"}</h2>
    <ul>{visible.map(([label, icon]) =>
      <li key={label}><img width="36" height="36" src={"/images/tools/"+icon+".svg"} alt="" aria-hidden="true"/>{label}</li>
    )}</ul>
  </div>
}

function SprintTools({workshop}: {workshop: boolean}) {
  const items = [
    {label:"PostgreSQL / SQL", icon:<img src="/images/tools/postgresql.svg" alt=""/>, note:workshop ? "Calculate net sales." : "Check your project data."},
    {label:"GitHub", icon:<img src="/images/tools/github-icon.svg" alt=""/>, note:workshop ? "Share your mini-app." : "Submit a pull request."},
    {label:"SkyLab Workspace", icon:<ProgrammeIcon name="workspace"/>, note:workshop ? "Run queries online." : "Test your build online."},
    workshop
      ? {label:"Retail Datasets", icon:<ProgrammeIcon name="dataset"/>, note:"Match orders to returns."}
      : {label:"Test Cases", icon:<ProgrammeIcon name="review"/>, note:"Check the project brief."},
  ]
  return <div className="skill-strip sprint-tools">
    <h2>Tools &amp; Technologies You Master</h2>
    <ul>{items.map(({label,icon,note})=>
      <li key={label}>{icon}<strong>{label}</strong><span>{note}</span></li>
    )}</ul>
  </div>
}

type Work = { title: string; detail: string; skills: string[] }
const analytics: Work[] = [
  { title:"Retail sales & returns audit", detail:"Reconcile the orders table with returns and explain how refunds change net sales.", skills:["SQL", "Aggregation"] },
  { title:"Executive Power BI dashboard", detail:"Build measures for the sales team and check the totals against your workbook.", skills:["Power BI", "DAX"] },
  { title:"HR trend report", detail:"Compare departments, flag gaps in the data and present a recommendation.", skills:["Excel", "Pivot tables"] },
]

function workFor(item: Programme): Work[] {
  if (item.tuition_slot === "workshop") return [
    { title:"Retail sales SQL & returns audit", detail:"Reconcile orders with refunds and trace a revenue total back to the original transactions.", skills:["SQL", "Data validation"] },
    { title:item.capstone_project.title, detail:item.capstone_project.description, skills:["SkyLab", "Mentor review"] },
  ]
  if (item.tuition_slot === "full" || item.tuition_slot === "builder") return [
    { title:"Working prototype", detail:"Turn a project brief into a working build with a repeatable test case.", skills:["SkyLab", "Testing"] },
    { title:"Shareable project portfolio", detail:"Show the first version, a review comment and the change that addresses it.", skills:["SkyLab", "Mentor review"] },
    { title:item.capstone_project.title, detail:item.capstone_project.description, skills:["Documentation", "Project demo"] },
  ]
  const modules = item.curriculum_modules
  if(item.course)return modules.filter(m=>!/^complete\b.*(?:check|quiz|assessment)/i.test(m.deliverable))
    .slice(-3).map(m=>({title:m.deliverable,detail:m.title,skills:m.topics.slice(0,2)}))
  const selected = modules.length > 3 ? [modules[0], modules[Math.floor(modules.length / 2)], modules[modules.length-1]] : modules
  return selected.map(m => ({ title:m.title, detail:m.deliverable, skills:m.topics.slice(0, 2) }))
}

export function BuildShowcase({ item }: { item?: Programme }) {
  const projects = item ? workFor(item) : analytics
  const stack = item
    ? [...programmeTools(item), ...item.curriculum_modules.flatMap(m => m.topics)]
    : ["SQL", "Excel", "Power BI"]
  return <div className="store-block">
    {item?.tuition_slot==="workshop" || item?.tuition_slot==="builder"
      ? <SprintTools workshop={item.tuition_slot==="workshop"}/>
      : <ToolStrip stack={stack}/>}
    {projects.length > 0 && <section className="build-examples">
      <p className="store-label">Capstone project showcase</p>
      <h2>What You Build</h2>
      <div className="work-cards">{projects.map(({ title, detail, skills }, i) =>
        <article key={i}>
          <small>0{i + 1} / {String(projects.length).padStart(2, "0")}</small>
          <h3>{title}</h3>
          <p>{detail}</p>
          <div>{skills.map((skill, j) => <span key={j}>{skill}</span>)}</div>
        </article>
      )}</div>
    </section>}
  </div>
}

function Identity({ name, src, logo = false }: { name: string; src?: string; logo?: boolean }) {
  const [failed, setFailed] = useState("")
  if (src && src !== failed)
    return <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(src)}/>
  if (logo) return null
  const parts = name.split(/\s+/)
  const initials = (Array.from(parts[0])[0] + (parts.length > 1 ? Array.from(parts[parts.length-1])[0] : "")).toUpperCase()
  return <span className="learner-monogram" aria-hidden="true">{initials}</span>
}

const categories = { hiring:"Hiring Partner", community:"Mentor / Community Network", campus:"Campus Partner" }
export function PublishedProof({ campus = false }: { campus?: boolean }) {
  const { content, source, unavailable } = useSiteContent()
  if (source !== "published" || unavailable) return null
  const stories = campus ? [] : content.testimonials.entries.filter(s => s.published && s.consentConfirmed)
  const partners = content.companyLogos.entries.filter(p =>
    p.verified && p.published && p.category && (p.category === "campus") === campus)
  if (!stories.length && !partners.length) return null
  return <div className="store-block proof-wall">
    {!!stories.length && <section id="learner-stories">
      <p className="store-label">Learner &amp; Outcomes Wall</p>
      <h2>{content.testimonials.title}</h2>
      <div className="work-cards">{stories.map(s =>
        <article key={s.id}>
          <div className="learner-id">
            <Identity name={s.name} src={s.image?.src}/>
            <div><h3>{s.name}</h3><p>{s.course}</p></div>
          </div>
          {s.outcome && <strong>{s.outcome}</strong>}
          {s.quote && <blockquote>“{s.quote}”</blockquote>}
          {s.sourceUrl && <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer">View source ↗</a>}
        </article>
      )}</div>
    </section>}
    {!!partners.length && <section className="network">
      <h2>{campus ? "Partner Colleges" : "Companies & Community Network"}</h2>
      <ul>{partners.map(p => {
        const mark = <><Identity name={p.name} src={p.src} logo/><div><strong>{p.name}</strong><small>{categories[p.category!]}</small></div></>
        return <li key={p.id}>{p.href ? <a href={p.href} target="_blank" rel="noopener noreferrer">{mark}</a> : mark}</li>
      })}</ul>
    </section>}
  </div>
}

export function CourseShowcase({ slug, title, waitlist, close }: {
  slug: string; title: string; waitlist: boolean; close: () => void
}) {
  const preview = previewFor(slug)
  return <>
    {slug === "data-analytics" && <BuildShowcase/>}
    {preview && <div className="lesson-screen fl portal">
      {preview.kind === "sql" ? <SkyLab/> : <div className="portal-width legacy-sample">
        <CoursePreview key={slug} preview={preview}/>
      </div>}
    </div>}
    <PublishedProof/>
    {waitlist && <div className="fl portal"><Dialog enquiry title={title} close={close}>
      <VisitorEnquiry interest={title} intent="access"/>
    </Dialog></div>}
  </>
}
