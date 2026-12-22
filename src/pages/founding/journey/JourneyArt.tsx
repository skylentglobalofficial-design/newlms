import type { ReactNode } from "react"
import {
  type Journey, type ProjectState, type StageIndex, draftProject, revisedProject,
  metric, money, sales, profit, recovered24, metroFare, OTHER_COSTS, summary, isComplete,
} from "./journey-data"

export type ArtActions = {
  ticket?: () => void
  riders?: () => void
  group?: () => void
  test?: () => void
}

function Row({ label, value, tone }: { label: string; value: ReactNode; tone?: "warn" | "ok" }) {
  return <div className={"jx-row" + (tone ? " is-" + tone : "")}><span>{label}</span><b>{value}</b></div>
}

function Choice({ label, value, onClick }: { label: string; value: string; onClick?: () => void }) {
  return onClick
    ? <button type="button" className="jx-choice" onClick={onClick}>{label}<b>{value}</b></button>
    : <span className="jx-choice">{label}<b>{value}</b></span>
}

export function MetroArt({ journey, s, act }: { journey: Journey; s: ProjectState; act?: ArtActions }) {
  const ticket = s.returning ? "Return" : "Single"
  const riders = s.group ? "2 riders" : "1 rider"
  const showTicket = !s.a || s.edit
  const showRiders = !s.b || s.edit
  const summaryChip = !s.edit && (s.a || s.b)
    ? (s.a && s.b ? `${ticket} · ${riders}` : s.a ? ticket : riders)
    : null
  return <div className="jx-phone" aria-label="Metro ticket checkout prototype">
    <div className="jx-phone-top"><span>Metro</span><small>{metric(journey, s)}</small></div>
    <div className="jx-stations"><span>Rajiv Chowk</span><span>Hauz Khas</span></div>
    <div className="jx-options">
      {s.edit && <Choice label="Edit choices" value="Done" onClick={act?.group}/>}
      {summaryChip && <Choice label={summaryChip} value="Edit" onClick={act?.group}/>}
      {showTicket && <Choice label="Ticket type" value={ticket + " ↕"} onClick={act?.ticket}/>}
      {showRiders && <Choice label="Passengers" value={(s.group ? 2 : 1) + " ↕"} onClick={act?.riders}/>}
    </div>
    {act?.test
      ? <button type="button" className="jx-primary" onClick={act.test}>{s.trial ? "Ticket ready · " : "Preview ticket · "}{money(metroFare(s))}</button>
      : <span className="jx-primary">{s.trial ? "Ticket ready · " : "Preview ticket · "}{money(metroFare(s))}</span>}
    <small className="jx-fine">Sample fare · No charge</small>
  </div>
}

export function ClinicArt({ s, act }: { s: ProjectState; act?: ArtActions }) {
  const booked = s.a ? ["Priya"] : ["Priya", "Rohan"]
  const offered = s.a && s.b
  const result = booked.length > 1 ? "Conflict · 2 bookings at 10:30" : offered ? "No overlap · 1 alternative offered" : "Rohan still needs a slot."
  return <div className="jx-sheet jx-clinic" aria-label="Clinic booking simulator">
    <div className="jx-sheet-head"><b>Dr Rao</b><span>Morning clinic</span></div>
    <Row label="10:00" value="Reserved"/>
    <Row label="10:30" value={booked.join(" + ")} tone={s.a ? "ok" : "warn"}/>
    <Row label="11:00" value={offered ? "Offered to Rohan" : "Available"}/>
    <p className={"jx-result" + (booked.length > 1 ? " is-warn" : offered ? " is-ok" : "")}>{result}</p>
    {act?.test
      ? <button type="button" className="jx-primary" onClick={act.test}>{s.trial ? "2 requests tested ✓" : "Run both requests →"}</button>
      : <span className="jx-primary">{s.trial ? "2 requests tested ✓" : "Run both requests →"}</span>}
  </div>
}

export function CafeArt({ journey, s }: { journey: Journey; s: ProjectState }) {
  const pct = recovered24(s)
  return <div className="jx-sheet jx-cafe" aria-label="Café payback model">
    <div className="jx-sheet-head"><b>Outlet 04</b><span>Monthly · INR</span></div>
    <Row label="Sales" value={money(sales(s))}/>
    <Row label="Other costs" value={money(OTHER_COSTS)}/>
    <Row label="Rent" value={s.a ? "₹1,20,000" : "Missing"} tone={s.a ? undefined : "warn"}/>
    <Row label="Monthly profit" value={money(profit(s))}/>
    <div className="jx-payback"><small>Payback</small><b>{metric(journey, s)}</b></div>
    <div className="jx-bar" role="img" aria-label={`${pct}% recovered in 24 months`}><i style={{ width: pct + "%" }}/></div>
    <small className="jx-fine">{pct}% recovered in 24 months{s.a ? "" : " · rent excluded"}</small>
  </div>
}

export function CampaignArt({ s }: { s: ProjectState }) {
  return <div className="jx-sheet jx-campaign" aria-label="Campus campaign plan">
    <div className="jx-ad">
      <small>CHAKNA · ₹20</small>
      <b>{s.a ? "A crunch for the 4 pm break." : "Snacks for everyone!"}</b>
      <span>{s.b ? "Try it at the canteen · CRUNCH4" : "Find us on campus"}</span>
    </div>
    <Row label="Sampling" value={money(s.budget * 100)}/>
    <Row label="Promotion" value={money(10000 - s.budget * 100)}/>
    <div className="jx-bar" role="img" aria-label={`${s.budget}% of budget on sampling`}><i style={{ width: s.budget + "%" }}/></div>
  </div>
}

export function BuildArt({ journey, s, act }: { journey: Journey; s: ProjectState; act?: ArtActions }) {
  switch (journey.kind) {
    case "metro": return <MetroArt journey={journey} s={s} act={act}/>
    case "clinic": return <ClinicArt s={s} act={act}/>
    case "cafe": return <CafeArt journey={journey} s={s}/>
    case "campaign": return <CampaignArt s={s}/>
  }
}

export function BriefArt({ journey, quiz = true }: { journey: Journey; quiz?: boolean }) {
  return <div className="jx-sheet jx-brief">
    <small className="jx-eyebrow">{journey.subject} · Brief</small>
    <b className="jx-title">{journey.title}</b>
    <p>{journey.goal}</p>
    {quiz ? <>
      <p className="jx-q">{journey.lesson}</p>
      <ul className="jx-answers">{journey.answers.map((answer, i) =>
        <li key={answer} className={i === journey.right ? "is-right" : undefined}>{answer}</li>)}</ul>
    </> : <>
      <p className="jx-q">First draft</p>
      <p className="jx-note">{journey.draft}</p>
    </>}
  </div>
}

export function ReviewArt({ journey }: { journey: Journey }) {
  return <div className="jx-sheet jx-review">
    <div className="jx-sheet-head"><b>Reviewed by {journey.workspace.mentor}</b><span>Illustrative</span></div>
    <p className="jx-note">{journey.note}</p>
    <div className="jx-compare"><s>{journey.before}</s><span aria-hidden="true">→</span><b>{journey.after}</b></div>
    <span className="jx-tag">{journey.change}</span>
  </div>
}

export function FolioArt({ journey, s, label }: { journey: Journey; s: ProjectState; label?: string }) {
  return <div className="jx-sheet jx-folio">
    <small className="jx-eyebrow">{journey.subject} · {label ?? (isComplete(journey, s) ? "Case study" : "Working draft")}</small>
    <b className="jx-title">{journey.title}</b>
    <div className="jx-folio-art" aria-hidden="true"><BuildArt journey={journey} s={s}/></div>
    <p>{summary(journey, s)}</p>
    <div className="jx-tags">{journey.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
  </div>
}

export function InterviewArt({ journey }: { journey: Journey }) {
  return <div className="jx-sheet jx-interview">
    <div className="jx-sheet-head"><b>Mock interview</b><span>{journey.role}</span></div>
    <p className="jx-bubble is-ask">{journey.ask}</p>
    <p className="jx-bubble is-reply">{journey.reply}</p>
  </div>
}

export function StageArt({ journey, stage }: { journey: Journey; stage: StageIndex }) {
  switch (stage) {
    case 0: return <BriefArt journey={journey}/>
    case 1: return <BuildArt journey={journey} s={draftProject}/>
    case 2: return <ReviewArt journey={journey}/>
    case 3: return <FolioArt journey={journey} s={revisedProject}/>
    case 4: return <InterviewArt journey={journey}/>
  }
}