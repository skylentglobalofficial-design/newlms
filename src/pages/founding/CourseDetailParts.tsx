import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { Link } from "react-router-dom"
import type { Programme } from "../../../server/src/lib/programme-schema"
import { CERTIFICATE_CODE_PATTERN, verifyCertificate } from "@/lib/skylent-api"
import { CoursePhoto } from "./CourseMedia"
import { dedupeText, money, oneLine, programmeHref } from "./course-detail-data"
import "./CourseDetailParts.css"

/* ── Sticky section navigation ────────────────────────────────────────────────── */

export type SectionLink = { id: string; label: string }

export function SectionNav({ sections }: { sections: readonly SectionLink[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? "")
  const key = sections.map(section => section.id).join()
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      // The last section whose top has passed the sticky bars is the one being read.
      let current = sections[0]?.id ?? ""
      for (const { id } of sections) {
        const top = document.getElementById(id)?.getBoundingClientRect().top
        if (top !== undefined && top <= 170) current = id
      }
      setActive(current)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => { window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); cancelAnimationFrame(frame) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return <nav className="cd-subnav" aria-label="Course sections">
    <div className="portal-width">
      <ul>
        {sections.map(({ id, label }) => <li key={id}>
          <a href={"#" + id} aria-current={active === id ? "location" : undefined} onClick={event => {
            const target = document.getElementById(id)
            if (!target) return
            event.preventDefault()
            const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
            target.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" })
            history.replaceState(null, "", "#" + id)
            setActive(id)
          }}>{label}</a>
        </li>)}
      </ul>
    </div>
  </nav>
}

/* ── Overview: what you'll complete ───────────────────────────────────────────── */

export type SummaryRow = { label: string; value: number }

export function CompletionCard({ rows, capstone }: { rows: readonly SummaryRow[]; capstone?: { title: string; description?: string } }) {
  const shown = rows.filter(row => row.value > 0)
  if (!shown.length && !capstone) return null
  return <aside className="cd-summary" aria-labelledby="cd-summary-title">
    <h3 id="cd-summary-title">What you’ll complete</h3>
    {shown.length > 0 && <dl>
      {shown.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
    </dl>}
    {capstone && <div className="cd-capstone">
      <span className="portal-label">Capstone project</span>
      <strong>{capstone.title}</strong>
      {capstone.description && <p>{capstone.description}</p>}
    </div>}
  </aside>
}

/* ── What you'll learn ────────────────────────────────────────────────────────── */

export function LearnGrid({ outcomes }: { outcomes: readonly string[] }) {
  const items = dedupeText(outcomes)
  if (!items.length) return null
  return <ol className="cd-learn">
    {items.map((text, index) => <li key={text}>
      <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
      <p>{text}</p>
    </li>)}
  </ol>
}

/* ── Curriculum timeline ──────────────────────────────────────────────────────── */

export type TimelineItem = { title: string; kind?: string }
export type TimelineModule = { eyebrow: string; title: string; summary: string; items: TimelineItem[]; footer?: ReactNode }

export function CurriculumTimeline({ modules }: { modules: readonly TimelineModule[] }) {
  return <ol className="cd-timeline">
    {modules.map((module, index) => <li key={index}>
      <span className="cd-step" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
      <details id={"module-" + (index + 1)} open={index === 0}>
        <summary>
          <span className="cd-module-head">
            <small>{module.eyebrow}</small>
            <b>{module.title}</b>
            {module.summary && <em>{module.summary}</em>}
          </span>
          <span className="cd-pill" data-kind={index === 0 ? "preview" : "enrolled"}>{index === 0 ? "Preview" : "Enrolled learners"}</span>
        </summary>
        <ul>
          {module.items.map((item, position) => <li key={position}>
            {item.kind && <small>{item.kind}</small>}
            {item.title}
          </li>)}
        </ul>
        {module.footer}
      </details>
    </li>)}
  </ol>
}

/* ── Evidence and certificate honesty ─────────────────────────────────────────── */

type VerifyState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "malformed" }
  | { kind: "notfound" }
  | { kind: "failed" }
  | { kind: "valid"; code: string; title: string; issued: string }

const issuedOn = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" })

export function VerifyWidget() {
  const [code, setCode] = useState("")
  const [state, setState] = useState<VerifyState>({ kind: "idle" })
  async function submit(event: FormEvent) {
    event.preventDefault()
    const clean = code.trim().toUpperCase()
    if (!CERTIFICATE_CODE_PATTERN.test(clean)) return setState({ kind: "malformed" })
    setState({ kind: "checking" })
    try {
      const result = await verifyCertificate(clean)
      if (!result.valid) return setState({ kind: "notfound" })
      const date = new Date(result.issuedAt)
      setState({ kind: "valid", code: result.code, title: result.courseTitle, issued: Number.isNaN(date.getTime()) ? result.issuedAt : issuedOn.format(date) })
    } catch {
      setState({ kind: "failed" })
    }
  }
  return <form className="cd-verify" onSubmit={submit} aria-label="Verify a certificate">
    <label>
      <span>Certificate ID</span>
      <input value={code} onChange={event => setCode(event.target.value)} placeholder="SKL-2026-DA-1A2B3C" autoComplete="off" spellCheck={false} maxLength={40} />
    </label>
    <button type="submit" className="portal-button" disabled={state.kind === "checking" || !code.trim()}>{state.kind === "checking" ? "Checking…" : "Verify"}</button>
    <p role="status" aria-live="polite">
      {state.kind === "malformed" && "Certificate IDs look like SKL-2026-DA-1A2B3C."}
      {state.kind === "notfound" && "No certificate matches that ID. Check it and try again."}
      {state.kind === "failed" && <>Verification could not be reached. <Link to={"/verify/" + encodeURIComponent(code.trim().toUpperCase())}>Open the full verify page →</Link></>}
      {state.kind === "valid" && <>Valid · {state.title} · issued {state.issued}. <Link to={"/verify/" + encodeURIComponent(state.code)}>View the full record →</Link></>}
    </p>
  </form>
}

export const CERTIFICATE_STATEMENT = "A certificate is a verifiable record of completion — not project evidence, and not a job guarantee."

/* ── Other programmes ─────────────────────────────────────────────────────────── */

export function OtherProgrammes({ items }: { items: readonly Programme[] }) {
  if (!items.length) return null
  const [featured, ...rest] = items
  return <section id="more" className="cd-more stone" aria-labelledby="cd-more-title">
    <div className="portal-width">
      <p className="portal-label">More from Skylent</p>
      <h2 id="cd-more-title">Other <em>programmes.</em></h2>
      <div className="cd-more-grid">
        <article className="cd-more-feature">
          <CoursePhoto item={featured} />
          <div>
            <small>{featured.course?.mode ?? "Live online"} · {featured.duration_label}</small>
            <h3>{featured.title}</h3>
            <p>{oneLine(featured.short_summary, 120)}</p>
            <div className="cd-more-meta"><strong>{featured.fee_inr ? money(featured.fee_inr) : "Free"}</strong></div>
            <Link className="portal-button" to={programmeHref(featured)}>See what you’ll build →</Link>
          </div>
        </article>
        {rest.length > 0 && <ul className="cd-more-list">
          {rest.map(item => <li key={item.id}>
            <Link to={programmeHref(item)}>
              <span><small>{item.course?.mode ?? "Live online"} · {item.duration_label}</small><b>{item.title}</b></span>
              <strong>{item.fee_inr ? money(item.fee_inr) : "Free"}</strong>
            </Link>
          </li>)}
        </ul>}
      </div>
    </div>
  </section>
}
