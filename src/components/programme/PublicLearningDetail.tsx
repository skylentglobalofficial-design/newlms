import { Syllabus } from "../../pages/founding/PrintSheet"
import { Link } from "react-router-dom"
import { weeklyEffort, type CatalogCurriculumModule } from "../../lib/catalog-api"
import { usePublicOffer } from "../../hooks/usePublicOffer"
import CatalogueCover from "./CatalogueCover"
import CourseArrow from "./CourseArrow"
import "./PublicLearningDetail.css"

export type LearningDetailRecord = {
  kind: "course" | "program"
  slug: string
  title: string
  description: string
  longDescription?: string
  coverUrl?: string
  category?: string
  level?: string
  duration?: string
  weekly_hours?: number | null
  format?: string
  outcomes: readonly string[]
  audience: readonly string[]
  curriculum: readonly CatalogCurriculumModule[]
  projectCurriculum?: readonly CatalogCurriculumModule[]
  linkedCourses?: readonly { slug: string; title: string }[]
}

type Props = {
  record: LearningDetailRecord
  confirmed: boolean
  canEnrol: boolean
  availability: string
  onEnrol?: () => void
  enrolTo?: string
  waitlist?: () => void
}

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })
const sectionNames = ["Overview", "Curriculum", "Projects", "Enrolment", "FAQs"] as const

/** One factual presentation, shared by the catalogue drawer and the full page. */
export default function PublicLearningDetail({ record, confirmed, canEnrol, availability, onEnrol, enrolTo, waitlist }: Props) {
  const analytics = record.kind === "course" && record.slug === "data-analytics"
  // The five published modules supersede the older marketing copy on both page and drawer.
  if (analytics && !record.curriculum.some(module => /\bPython\b/i.test(module.title))) {
    const topics = record.curriculum.map(module => module.title)
    const shipped = ["Foundations", "Excel", "SQL", "Power BI", "Capstone"].every(
      topic => topics.some(title => title.includes(topic)),
    )
    record = {
      ...record,
      description: shipped
        ? "Learn to analyse data with Excel and SQL, then build Power BI dashboards for your capstone."
        : topics.join(" · "),
      longDescription: shipped ? "Start with a business question and work from a spreadsheet to a dashboard." : undefined,
      outcomes: shipped ? [
        "Frame an analysis question and identify the data you need.",
        "Summarise data with Excel pivot tables and charts.",
        "Query datasets using SQL.",
        "Use DAX formulas in a Power BI dashboard.",
        "Complete a sales analysis and an HR dashboard for your capstone.",
      ] : topics,
    }
  }
  const offer = usePublicOffer(record.kind, record.slug, confirmed && canEnrol)
  const id = (section: string) => `learning-${record.kind}-${record.slug}-${section.toLowerCase()}`
  const nodes = record.curriculum.flatMap(module => module.nodes)
  const projects = (record.projectCurriculum ?? record.curriculum).flatMap(module => module.nodes
    .filter(node => ["PROJECT", "ASSIGNMENT"].includes(node.nodeType.toUpperCase()))
    .map(node => ({ ...node, module: module.title })))
  const lessons = nodes.filter(node => node.nodeType.toUpperCase() !== "TOPIC").length
  const ready = confirmed && canEnrol && offer.status === "open"
  const canRetryOffer = confirmed && canEnrol && offer.status === "unavailable"
  const status = !confirmed ? "Availability could not be confirmed. Please try again."
    : !canEnrol ? availability
    : offer.status === "loading" ? "Checking the current enrolment offer…"
    : offer.status === "unavailable" ? "The current fee could not be confirmed. Please try again before enrolling."
    : offer.status === "closed" ? "Enrolment is not available at the moment."
    : availability
  const facts = [
    { label: "Duration", value: record.duration },
    { label: "Weekly effort", value: weeklyEffort(record.weekly_hours) },
    { label: "Level", value: record.level },
    { label: "Study format", value: record.format },
  ].filter(fact => Boolean(fact.value?.trim()))
  const faqs = [
    ...(record.audience.length ? [{ question: "Who is this for?", answer: record.audience.join(" · ") }] : []),
    ...(record.duration ? [{ question: "How long is the course?", answer: record.duration }] : []),
    ...(record.format ? [{ question: "How will I study?", answer: record.format }] : []),
    { question: "Can I enrol now?", answer: status },
  ]

  const primaryAction = canRetryOffer ? (
    <button className="pld-button pld-button--primary" type="button" onClick={offer.retry} data-clear-launcher>Check fee again</button>
  ) : ready ? enrolTo ? (
    <Link className="pld-button pld-button--primary" to={enrolTo} data-clear-launcher>{waitlist ? "Enroll Now · " + money.format(offer.price) + " →" : "Review enrolment"}</Link>
  ) : (
    <button className="pld-button pld-button--primary" type="button" onClick={onEnrol} data-clear-launcher>Review enrolment <CourseArrow direction="up-right" /></button>
  ) : waitlist && confirmed && offer.status !== "loading" ? (
    <button className="pld-button pld-button--primary" type="button" data-track-enrol onClick={waitlist}>Join Waitlist →</button>
  ) : (
    <Link className="pld-button pld-button--primary" to={"/contact?for=enrolment&programme="+encodeURIComponent(record.title)} data-clear-launcher>Notify me <CourseArrow direction="up-right" /></Link>
  )

  return (
    <article className="pld" aria-labelledby={id("title")}>
      <section className="pld-hero">
        <div className="pld-container pld-hero__grid">
          <div className="pld-hero__copy">
            <Link className="pld-back" to="/courses"><CourseArrow direction="left" /> All courses</Link>
            <div className="pld-eyebrow">{record.kind === "program" ? "Programme" : "Course"}{record.category ? ` · ${record.category}` : ""}</div>
            <h1 id={id("title")}>{record.title}</h1>
            {record.description ? <p className="pld-lead">{record.description}</p> : null}
            <div className="pld-actions">
              {primaryAction}
              <a className="pld-button pld-button--secondary" href={`#${id(ready || canRetryOffer ? "curriculum" : "enrolment")}`} data-clear-launcher>{ready || canRetryOffer ? "View curriculum" : "Check availability"}</a>
            </div>
            <p className="pld-availability" role="status"><span className={ready ? "pld-dot pld-dot--open" : "pld-dot"} aria-hidden="true" />{status}</p>
          </div>
          <aside className="pld-at-a-glance" aria-label="Course at a glance">
            <CatalogueCover className="pld-at-a-glance__art" row={{ title: record.title, subject: record.category ?? "", coverUrl: record.coverUrl }} />
            <span className="pld-label">At a glance</span>
            <dl>{facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}{record.curriculum.length ? <div><dt>Curriculum</dt><dd>{record.curriculum.length} {record.curriculum.length === 1 ? "module" : "modules"}{lessons ? ` · ${lessons} activities` : ""}</dd></div> : null}</dl>
            {offer.status === "open" && confirmed && canEnrol ? (
              <div className="pld-price" data-clear-launcher>
                <span>Current course fee</span>
                <strong>{money.format(offer.price)}</strong>
                <small>One-time fee · Instant SkyLab access · 24-hr full refund*</small>
                <Link className="pld-fee-terms" to="/terms#enrolment">*Self-paced refunds available for 7 days with under 20% completed and no certificate claimed.</Link>
              </div>
            ) : null}
          </aside>
        </div>
      </section>

      <nav className="pld-section-nav" aria-label="Course sections"><div className="pld-container">{sectionNames.map(section => <a key={section} href={`#${id(section)}`} data-clear-launcher>{section}</a>)}</div></nav>

      <div className="pld-container pld-body">
        <section className="pld-section" id={id("overview")} aria-labelledby={id("overview-title")}>
          <div className="pld-section-heading"><span className="pld-label">01 / Overview</span><h2 id={id("overview-title")}>What you’ll learn</h2></div>
          {record.longDescription && record.longDescription !== record.description ? <p className="pld-overview-copy">{record.longDescription}</p> : null}
          {record.outcomes.length ? <ul className="pld-outcomes">{record.outcomes.map((outcome, index) => <li key={`${index}-${outcome}`}><span aria-hidden="true">✓</span>{outcome}</li>)}</ul> : <p>{record.description || "A learning overview has not been published yet."}</p>}
          {record.audience.length ? <div className="pld-audience"><h3>Who it’s for</h3><ul>{record.audience.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div> : null}
        </section>

        <section className="pld-section" id={id("curriculum")} aria-labelledby={id("curriculum-title")}>
          <div className="pld-section-heading"><span className="pld-label">02 / Curriculum</span><h2 id={id("curriculum-title")}>Your learning path</h2><p>Explore the published modules and activities.</p></div>
          {waitlist && <Syllabus course={record}/>}
          {record.curriculum.length ? <div className="pld-curriculum">{record.curriculum.map((module, index) => <details key={`${module.sourceId ?? module.order}-${index}`} open={index === 0}>
            <summary><span className="pld-module-number">{String(index + 1).padStart(2, "0")}</span><span>{module.title}<small>{module.nodes.length ? `${module.nodes.length} ${module.nodes.length === 1 ? "activity" : "activities"}` : module.topics?.length ? `${module.topics.length} topics` : module.duration || "Module outline"}</small></span><span className="pld-expand" aria-hidden="true">+</span></summary>
            {module.description ? <p className="pld-module-description">{module.description}</p> : null}
            <ol>{module.nodes.map((node, nodeIndex) => <li key={`${node.sourceId ?? node.order}-${nodeIndex}`}><span>{node.title}</span><small>{[node.nodeType.toLowerCase().replace(/_/g, " "), node.duration].filter(Boolean).join(" · ")}</small></li>)}{!module.nodes.length ? module.topics?.map((topic, topicIndex) => <li key={`${topicIndex}-${topic}`}><span>{topic}</span></li>) : null}</ol>
          </details>)}</div> : <p className="pld-empty">The detailed curriculum has not been published yet.</p>}
          {record.linkedCourses?.length ? <div className="pld-linked"><h3>Included courses</h3>{record.linkedCourses.map(course => <Link key={course.slug} to={`/course/${encodeURIComponent(course.slug)}`} data-clear-launcher>{course.title}<CourseArrow direction="up-right" /></Link>)}</div> : null}
        </section>

        <section className="pld-section" id={id("projects")} aria-labelledby={id("projects-title")}>
          <div className="pld-section-heading"><span className="pld-label">03 / Projects</span><h2 id={id("projects-title")}>Apply what you learn</h2></div>
          {projects.length ? <div className="pld-projects">{projects.map((project, index) => <article key={`${project.sourceId ?? project.order}-${index}`}><span className="pld-project-mark" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><p className="pld-label">{project.nodeType.toLowerCase()}</p><h3>{project.title}</h3><p>{project.module}{project.duration ? ` · ${project.duration}` : ""}</p></article>)}</div> : <p className="pld-empty">Project details have not been published for this course yet.</p>}
        </section>

        <section className="pld-section pld-enrolment" id={id("enrolment")} aria-labelledby={id("enrolment-title")}>
          <div><span className="pld-label">04 / Enrolment</span><h2 id={id("enrolment-title")}>{ready ? "Ready for your next step?" : "Course availability"}</h2><p>{status}</p>{ready && offer.status === "open" ? <p className="pld-enrolment__price">{money.format(offer.price)}<span>Current enrolment offer</span></p> : null}</div>
          <div className="pld-enrolment__action">{primaryAction}<Link className="pld-text-link" to="/contact" data-clear-launcher>Ask us a question <CourseArrow /></Link></div>
        </section>

        {analytics && <aside className="pld-refund" aria-label="Refund policy">
          <h3>Refund policy</h3>
          <p>Request a full refund within 7 calendar days of purchase if you’ve completed less than 20% of
            the lessons and haven’t claimed a certificate. Email <a href="mailto:support@skylent.live">support@skylent.live</a> with
            your PayU transaction ID. Refunds go to your original payment method within 5–7 business days.</p>
          <Link className="pld-text-link" to="/terms#enrolment">Read the full payment and refund terms →</Link>
        </aside>}
        <section className="pld-section" id={id("faqs")} aria-labelledby={id("faqs-title")}>
          <div className="pld-section-heading"><span className="pld-label">05 / FAQs</span><h2 id={id("faqs-title")}>A few useful details</h2></div>
          <div className="pld-faqs">{faqs.map(faq => <details key={faq.question}><summary>{faq.question}<span aria-hidden="true">+</span></summary><p>{faq.answer}</p></details>)}</div>
        </section>
      </div>
    </article>
  )
}
