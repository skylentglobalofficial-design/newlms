import { BuildShowcase, PublishedProof } from "./Showcase"
import { Syllabus } from "./PrintSheet"
import { SkyLab } from "./PortalPreviews"
import { useAuth } from "@/context/AuthContext"
import { TermsConsent } from "@/components/legal/TermsConsent"
import { weeklyEffort } from "@/lib/catalog-api"
import { enrollInCourse } from "@/lib/lms-api"
import { useNavigate } from "react-router-dom"
import { useState } from "react"
import { Link } from "react-router-dom"
import type { Programme } from "../../../server/src/lib/programme-schema"
import { siteMedia } from "@/config/site-media"
import { Callback, VisitorEnquiry } from "@/components/VisitorEnquiry"
import { whatsappUrl } from "@/components/CareerPublicChrome"
import { CoursePhoto, Photo, Tools } from "./CourseMedia"
import { MentorRoster } from "./MentorRoster"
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
  const course = item.course
  const workshop = item.tuition_slot === "workshop" || item.tuition_slot === "campus"
  const project = item.capstone_project
  const modules = item.curriculum_modules
  const contact = whatsappUrl("Hi Skylent, please confirm the dates and fee for " + item.title + " (" + fee + ").")
  const tools = [
    ...new Set([...item.tools_stack, ...(item.slug === "product-management-foundations" ? ["Figma"] : [])]),
  ]
  const effort = course
    ? weeklyEffort(course.weekly_hours) ?? "Ask for hours"
    : workshop
      ? "2 live days"
      : item.tuition_slot === "full"
        ? "Project + review"
        : "Weekly build + review"
  const outcomes = [...new Set([...item.key_outcomes, ...modules.map((m) => m.deliverable), project.title])].slice(
    0,
    3,
  )
  const free = Boolean(course && item.fee_inr === 0)
  const cta = checking ? (
    <button type="button" className="portal-button" disabled aria-busy="true">Checking availability…</button>
  ) : retryOffer ? (
    <button type="button" className="portal-button" onClick={retryOffer}>Check availability again</button>
  ) : checkout ? (
    <Link className="portal-button" data-track-enrol to={checkout}>
      {course && !item.checkoutBatch ? "Enrol Now" : "Enroll Now"} · {fee} →
    </Link>
  ) : (
    <button type="button" className="portal-button" data-track-enrol onClick={() => setRequest(true)}>
      {free ? "Start free course" : "Join Waitlist"} →
    </button>
  )
  const ask = (
    <a className="portal-button secondary" href={contact} target="_blank" rel="noopener noreferrer">
      Ask on WhatsApp ↗
    </a>
  )
  const status =
    !free && !checkout && !checking && !retryOffer ? (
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
          <Link
            className="pc-link"
            to={
              item.type === "skill_course" && !item.tuition_slot && weeklyTools[item.slug]
                ? "/?pathway=1#programmes"
                : "/#programmes"
            }
          >
            ← Back to Programmes
          </Link>
          <div className="portal-split">
            <div>
              <p className="portal-label">
                {item.category} · {item.duration_label}
              </p>
              <h1>{item.title}</h1>
              <p>{item.short_summary}</p>
              <Tools items={tools} />
              <ul className="programme-outcomes">
                {outcomes.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
              <div className="portal-actions">
                {cta}
                <a className="pc-link" href="#curriculum">
                  See curriculum ↓
                </a>
              </div>
              <Syllabus item={item}/>
              {status}
            </div>
            <CoursePhoto item={item} eager />
          </div>
          <dl className="decision-strip">
            {[
              ["Duration", item.duration_label],
              ["Study format", course?.mode ?? "Live online"],
              ["Weekly effort", effort],
              ["Flat fee", fee],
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
            <p className="portal-label">Hands-on project · SkyLab</p>
            <h2 className="course-project-title">{project.title}</h2>
            <p>{project.description}</p>
            <p>
              {course?.hasLab
                ? "Your course workspace opens with the project set by your instructor."
                : "Try a real query in your browser from day one. Run it, inspect the results and explain what changed."}
            </p>
            <Link
              to={course?.hasLab ? "/labs?course=" + item.slug : "/labs/sql-practice"}
              className="fl-text-link"
            >
              {course?.hasLab ? "Open enrolled SkyLab" : "Try the free SQL lab"} →
            </Link>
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
            <p className="portal-label">02 / Schedule &amp; enrolment</p>
            <h2>
              Plan your <em>sessions.</em>
            </h2>
            <p>
              {date} · {item.duration_label}
            </p>
            {!course ? (
              <>
                <div className="studio-tools">
                  <span>Working Pros · Sat–Sun</span>
                  <span>Students &amp; Freshers · {workshop ? "Sat–Sun" : "Weekday evenings + Sat–Sun"}</span>
                </div>
                <p className="refund-note">100% full refund within 24 hours of Session 1</p>
              </>
            ) : (
              <p>
                {course.mode} · {course.level}
              </p>
            )}
            <p className="course-note">
              Confirm your schedule before you pay. College credit needs institutional approval. Employment is not
              guaranteed.
            </p>
            <Link className="pc-link" to="/terms#enrolment">
              Payment and refund terms
            </Link>
          </div>
          <aside className="pricing-card">
            <p className="programme-fee">{fee}</p>
            <p>{item.fee_inr ? "One-time fee · Zero hidden EMI" : "Free course"}</p>
            <ul className="programme-outcomes">
              {(course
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
            {ask}
            {status}
            <Callback interest={item.title} />
          </aside>
        </div>
      </section>
      <BuildShowcase item={item}/>
      <SkyLab standalone/>
      <PublishedProof/>
      {item.tuition_slot === "full" && <MentorRoster />}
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
        <Dialog title={item.title} close={() => setRequest(false)}>
          <div className="enrol-closed">
            <p className="portal-label">
              {fee} · {item.duration_label}
            </p>
            {free ? (
              <FreeCourse slug={item.slug} hasLab={Boolean(course?.hasLab)} />
            ) : (
              <>
                <p>Get free updates when enrolment opens. No payment or seat reservation.</p>
                <VisitorEnquiry waitlist interest={item.title} />
                {ask}
              </>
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
      <Link className="portal-button" to={"/login?returnTo=" + encodeURIComponent("/courses/" + slug)}>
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
            navigate(hasLab ? "/labs?course=" + slug : "/learn/" + slug)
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
