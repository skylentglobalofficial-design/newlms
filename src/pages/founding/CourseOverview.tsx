import { catalogueOrigin } from "@/lib/catalogue-origin"
import { courseRefund, liveRefund } from "@/lib/refund-copy"
import { BuildShowcase, PublishedProof } from "./Showcase"
import { ProgrammeIcon } from "./ProgrammeIcon"
import { Syllabus } from "./PrintSheet"
import { SkyLab } from "./PortalPreviews"
import { useAuth } from "@/context/AuthContext"
import { TermsConsent } from "@/components/legal/TermsConsent"
import { enrollInCourse } from "@/lib/lms-api"
import { useNavigate, useLocation } from "react-router-dom"
import { useState } from "react"
import { Link } from "react-router-dom"
import type { Programme } from "../../../server/src/lib/programme-schema"
import { siteMedia } from "@/config/site-media"
import { Callback, VisitorEnquiry } from "@/components/VisitorEnquiry"
import { whatsappUrl } from "@/components/CareerPublicChrome"
import { CoursePhoto, Photo, Tools } from "./CourseMedia"
import { useSiteContent } from "@/hooks/useSiteContent"
import { MentorRoster, ReviewStandards } from "./MentorRoster"
import { Dialog } from "./PortalPreviews"
import "./CourseStudio.css"

const weeklyTools: Record<string, string[]> = {
  "full-career-track": ["SkyLab", "GitHub", "Mock interviews"],
  "weekend-workshop": ["SQL", "GitHub"],
  "builder-sprint": ["Planning", "GitHub", "Deployment"],
  "analytics-sql": ["SQL", "SQL", "Python", "Power BI", "Power BI", "GitHub"],
  "analytics-generative-ai": ["JSON", "SQL", "Python", "Python", "GenAI", "GitHub"],
  "full-stack-engineering": ["React", "REST", "Node.js", "PostgreSQL", "Git", "GitHub"],
  "product-management-foundations": [
    "User research",
    "Journey mapping",
    "Figma",
    "PRD",
    "SQL",
    "Product strategy",
  ],
}

// The public curriculum owns module order and topics. Supplement short starter
// modules with a specific exercise without changing authored course content.
const exercises: Record<string, string[]> = {
  "analytics-sql": [
    "Compare totals before and after the join to catch duplicated lines.",
    "Calculate how many first-time buyers order again within 30 days.",
    "Run your cleaning script twice and compare row counts.",
    "Compare gross and net sales after applying a returns filter.",
    "Reconcile the dashboard total with an independent SQL query.",
    "Write the setup steps and record a walkthrough of one business decision.",
  ],
  "analytics-generative-ai": [
    "Quarantine responses with missing fields or invalid dates.",
    "Compare a generated total to the source rows and flag discrepancies.",
    "Handle a timed-out model call without losing the report.",
    "Schedule a run and check that the same week is never sent twice.",
    "Test what happens when the input contains no evidence.",
    "Reproduce one reported error and document your fix.",
  ],
  "full-stack-engineering": [
    "Keep the item count in sync when a row is deleted.",
    "Render loading, empty and failed request states.",
    "Reject malformed requests and return a useful validation message.",
    "Persist account changes and expire a signed-out session.",
    "Check that another account cannot edit a private record.",
    "Smoke-test sign-in and the main workflow on the deployed build.",
  ],
  "product-management-foundations": [
    "Group interview notes by recurring task and pain point.",
    "Mark the step where a first-time user is most likely to leave.",
    "Observe a user completing the primary task without hints.",
    "Write acceptance criteria for success and failure states.",
    "Measure how many visitors finish the first meaningful action.",
    "Explain which feature you cut and which user need it protects.",
  ],
  "weekend-workshop": [
    "Check the net sales figure against a returned order.",
    "Compare your live app with the source data.",
  ],
  "builder-sprint": [
    "Define a testable acceptance criterion.",
    "Fix a review comment and retest.",
    "Write a handover checklist.",
  ],
  "full-career-track": [
    "Record a baseline result for the first version.",
    "Resolve a review comment and rerun the failing test.",
    "Prepare a two-minute demo and explain one trade-off.",
  ],
}

export function CourseOverview({
  item,
  checkout,
  checking,
  retryOffer,
  date,
  fee,
}: {
  item: Programme
  checkout: string | null
  checking: boolean
  retryOffer?: () => void
  date: string
  fee: string
}) {
  const [request, setRequest] = useState(false)
  const {state}=useLocation()
  const campus=item.type==="campus_bootcamp"
  const course = item.course
  const selfPaced=course?.mode==="Self-paced"
  const back=campus?"/colleges/bootcamps":catalogueOrigin(state)??"/programmes"
  const product=item.slug==="product-management"||item.slug==="product-management-foundations"
  const liveGuarantee=!selfPaced&&(item.tuition_slot||item.checkoutBatch||item.faqs.some(f=>/24 hours of Session 1/i.test(f.answer)))
  const modules = item.curriculum_modules
  const finalProject = selfPaced && item.slug==="data-analytics" ? modules.find(m=>/capstone/i.test(m.title)) : undefined
  const project = finalProject ? {title:finalProject.deliverable,description:finalProject.topics.join(" · ")} : item.capstone_project
  const contact = whatsappUrl("Hi Skylent, please confirm the weekly workload and review support for " + item.title + " (" + fee + ").")
  const tools = [
    ...new Set([...item.tools_stack, ...(item.slug === "product-management-foundations" ? ["Figma"] : [])]),
  ]
  const {content,source,unavailable}=useSiteContent()
  const effort = item.weekly_effort?.trim() || (source==="published"&&!unavailable
    ? content.cataloguePresentation.courseEfforts?.find(row=>row.slug===item.slug)?.weekly_effort
    : undefined)
  const keyOutcomes = item.slug === "product-management"
    ? item.key_outcomes.map(text => text.replace(/\b[Pp]rioritize\b|\b[Ss]ynthesize\b/g, word => word.replace("z", "s")))
    : item.key_outcomes
  const outcomes = [...new Set([...keyOutcomes, ...modules.map((m) => m.deliverable), project.title])].slice(
    0,
    3,
  )
  const free = Boolean(course && item.fee_inr === 0)
  const cta = campus ? (
    <Link className="portal-button" to="/colleges/contact?intent=bootcamp">Plan a campus workshop →</Link>
  ) : checking ? (
    <button type="button" className="portal-button" disabled aria-busy="true">Checking availability…</button>
  ) : retryOffer ? (
    <button type="button" className="portal-button" onClick={retryOffer}>Check availability again</button>
  ) : checkout ? (
    <Link className="portal-button" data-track-enrol to={checkout}>
      Enrol Now →
    </Link>
  ) : (
    <button type="button" className="portal-button" data-track-enrol onClick={() => setRequest(true)}>
      {free ? "Start free course" : selfPaced ? "Request access" : "Request a batch"} →
    </button>
  )
  const ask = (
    <a className="portal-button secondary" href={contact} target="_blank" rel="noopener noreferrer">
      Ask about workload on WhatsApp ↗
    </a>
  )
  const status =
    campus ? <p className="course-note">₹0 cost to college · {fee} optional student registration for the project and certificate.</p>
    : selfPaced && !free && !checkout && !checking && !retryOffer ? (
      <p className="course-note">Request access · No payment or seat reservation.</p>
    ) : !free && !checkout && !checking && !retryOffer ? (
      <p className="course-note">Enrolment enquiries only. No payment or seat reservation.</p>
    ) : null
  const personas = [
    ["Freshers", "Build a first work sample and explain it in your own words."],
    ["Working pros", "Connect the project to a problem you recognise at work."],
    ["Role switchers", "Show the decisions and skills behind your move to a new role."],
  ]
  const steps = course
    ? ["Complete the published modules", "Submit the required work", "Check your course completion status"]
    : ["Build the capstone in SkyLab", "Pass the senior pull request review", "Share your verification link"]
  return (
    <div className="course-overview">
      <section className="pc-detail">
        <div className="portal-width">
          <Link className="pc-link" to={back}>
            ← Back to {campus?"Bootcamps":back.startsWith("/tracks")?"Career Tracks":back.startsWith("/certifications")?"Certifications":"Programmes"}
          </Link>
          <div className="portal-split">
            <div>
              <p className="portal-label">
                {item.category} · {item.duration_label}
              </p>
              <h1>{campus?item.title.replace("On-Campus","On‑Campus"):item.title}</h1>
              <p>{item.short_summary}</p>
              <Tools items={tools} />
              <ul className="programme-outcomes">
                {outcomes.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
              {campus&&status}
              <div className="portal-actions">
                {cta}
                <a className="pc-link" href="#curriculum">
                  See curriculum ↓
                </a>
              </div>
              <Syllabus item={item}/>
              {!campus&&status}
            </div>
            <CoursePhoto item={item} eager />
          </div>
          <dl className="decision-strip">
            {[
              ["Duration", item.duration_label],
              ["Study format", campus ? "On campus" : course?.mode ?? "Live online"],
              ...(effort ? [["Weekly effort", effort]] : modules.length ? [["Modules", String(modules.length)]] : []),
              [campus?"Optional student fee":"Flat fee", fee],
            ].map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className="stone">
        <div className="portal-width">
          <h2>
            Who is this <em>for?</em>
          </h2>
          {item.target_roles.length > 0 && <p>Roles to explore · {item.target_roles.join(" · ")}</p>}
          {course?.forWhom?.length ? (
            <ul className="programme-outcomes">
              {course.forWhom.map((audience, i) => <li key={i}>{audience}</li>)}
            </ul>
          ) : (
            <div className="persona-row">
              {personas.map(([title, body]) => (
                <article key={title}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
      <section>
        <div className="portal-width portal-split">
          <Photo src={siteMedia.steps[1]} alt="Working through a query and checking the results" />
          <div>
            <Link className="programme-meta course-workspace" to="/skylab">
              <ProgrammeIcon name="workspace"/> Explore the SkyLab workspace →
            </Link>
            <h2 className="course-project-title">{project.title}</h2>
            <p>{selfPaced ? modules.find(m=>m.deliverable===project.title)?.topics.join(" · ") || project.description : project.description}</p>
            {product ? <>
              <p>Pick one customer problem, explain the trade-off and decide how you would measure the result.</p>
              <Link className="fl-text-link" to="/labs?track=product-management">Try the Harbor Desk product case →</Link>
            </> : <Link to={course?.hasLab && item.slug!=="data-analytics" ? "/labs?track=" + item.slug : "/labs/sql-practice"} className="fl-text-link">
              {course?.hasLab && item.slug!=="data-analytics" ? "Preview the course lab" : "Try the free SQL lab"} →
            </Link>}
          </div>
        </div>
      </section>
      <section id="curriculum" className="course-plan stone">
        <div className="portal-width">
          <p className="portal-label">01 / Curriculum</p>
          <h2>
            Your learning <em>plan.</em>
          </h2>
          <div className="course-columns">
            <aside className="mastery">
              <h3>What you’ll master</h3>
              <p>
                {course
                  ? item.short_summary
                  : "Build “" +
                    project.title +
                    "” from a brief. Test your choices and explain the result in a review."}
              </p>
              <Tools items={tools} />
              <CoursePhoto item={item} />
              {cta}
            </aside>
            <div className="course-weeks">
              {modules.map((m, i) => {
                const tool = weeklyTools[item.slug]?.[i] ?? tools[i % tools.length] ?? "SkyLab"
                const exercise = exercises[item.slug]?.[i]
                const topics = [...new Set([...m.topics, ...(exercise ? [exercise] : [])])]
                return (
                  <details key={i} open={i === 0}>
                    <summary>
                      <span>
                        {m.period} · {tool}
                      </span>
                      {m.title}
                    </summary>
                    <ul>
                      {topics.slice(0, course ? topics.length : 4).map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                    <div className="ship-summary">
                      <strong>Deliverable</strong> {m.deliverable}
                    </div>
                  </details>
                )
              })}
            </div>
          </div>
        </div>
      </section>
      <section>
        <div className="portal-width portal-split">
          <div>
            <p className="portal-label">Completion criteria</p>
            <h2>
              Show what you <em>built.</em>
            </h2>
            <ul className="programme-outcomes">
              {steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <Link className="pc-link" to="/verify">
              Verify a certificate →
            </Link>
          </div>
          <article className="sample-award">
            <span className="programme-badge">Sample Credential</span>
            <h3>{item.title}</h3>
            <p>{project.title}</p>
            <strong>SKYLENT</strong>
            <small>Preview only · No certificate issued</small>
          </article>
        </div>
      </section>
      <section className="stone course-pricing">
        <div className="portal-width portal-split">
          <div>
            <p className="portal-label">02 / {selfPaced?"Access":"Schedule"} &amp; enrolment</p>
            <h2>{selfPaced?"Study at your own pace.":campus?"Plan your campus workshop.":"Plan your sessions."}</h2>
            <p>{selfPaced ? course.mode : date} · {item.duration_label}</p>
            {campus ? <p>Your institution arranges both days. Students decide whether to register for the project and certificate.</p>
              : selfPaced ? <p>{free?"Sign in to start.":checkout?"Sign in to continue. Access is linked to your account after payment is verified.":checking||retryOffer?"Check availability before starting.":"Request an email when course access opens. There is no live schedule."}</p>
              : <p>Confirm the session times with your mentor before you pay.</p>}
            {item.fee_inr>0&&<p className="refund-note">{liveGuarantee?liveRefund:courseRefund}</p>}
            <p className="course-note">College credit needs institutional approval. Employment is not guaranteed.</p>
            <Link className="pc-link" to="/terms#enrolment">
              Payment and refund terms
            </Link>
          </div>
          <aside className="pricing-card">
            <p className="programme-fee">{fee}</p>
            <p>{campus?"Optional per student · ₹0 to college":item.fee_inr ? "One-time fee" : "Free course"}</p>
            <ul className="programme-outcomes">
              {(campus ? ["On-campus workshop","Dates agreed with your department","Optional project registration"] : course
                ? [
                    course.mode,
                    course.hasLab ? "Course SkyLab project" : "SkyLab practice",
                    course.graded ? "Graded practical" : "Module exercises",
                    "Progress tracking",
                  ]
                : ["Live sessions", "SkyLab workspace", "Senior PR review", "Verifiable credential"]
              ).map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
            {cta}
            {!campus&&ask}
            {status}
            {!campus&&checkout&&<Callback interest={item.title} />}
          </aside>
        </div>
      </section>
      <BuildShowcase item={item}/>
      {!product&&<SkyLab standalone/>}
      <PublishedProof campus={campus}/>
      <MentorRoster />
      {item.tuition_slot === "full" && <ReviewStandards />}
      {item.faqs.length > 0 && (
        <section>
          <div className="portal-width fl-faq pc-faq">
            <h2>Course questions</h2>
            {item.faqs.map((f) => (
              <details key={f.question}>
                <summary>{f.question}</summary>
                <p>{f.answer}</p>
              </details>
            ))}
          </div>
        </section>
      )}
      {request && !checkout && (
        <Dialog enquiry title={item.title} close={() => setRequest(false)}>
          <div className="enrol-closed">
            <p className="portal-label">
              {fee} · {selfPaced?course.mode:date} · {item.duration_label}
            </p>
            {free ? (
              <FreeCourse slug={item.slug} hasLab={Boolean(course?.hasLab)} />
            ) : (
              <VisitorEnquiry intent={selfPaced?"access":"enrolment"} interest={item.title} />
            )}
          </div>
        </Dialog>
      )}
    </div>
  )
}

function FreeCourse({ slug, hasLab }: { slug: string; hasLab: boolean }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [accepted, setAccepted] = useState(false)
  const [state, setState] = useState("")
  if (!user)
    return (
      <Link className="portal-button" to={"/login?returnTo=" + encodeURIComponent("/programmes/" + slug)}>
        Sign in to enrol →
      </Link>
    )
  return (
    <>
      <TermsConsent action="enrolling" checked={accepted} onChange={setAccepted} />
      <button
        type="button"
        disabled={!accepted || state === "Opening…"}
        className="portal-button"
        onClick={async () => {
          setState("Opening…")
          try {
            await enrollInCourse(slug, true)
            navigate(hasLab ? "/labs?track=" + slug : "/learn/" + slug)
          } catch {
            setState("Could not open the course. Please retry.")
          }
        }}
      >
        Join free course →
      </button>
      <p role="status">{state}</p>
    </>
  )
}
