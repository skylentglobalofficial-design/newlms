import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { PortalShell, money } from "./founding/PublicCatalogue"
import { foundingOfferForKey } from "../../server/src/lib/founding-offers"
import "./Discovery.css"

type EventData = {
  id: string
  slug: string
  title: string
  description: string
  eventType: string
  status: string
  hostName: string | null
  startTime: string
  endTime: string
  timezone: string
  capacity: number | null
  isOnline: boolean
  location: string | null
  registrationCount: number
  spotsRemaining: number | null
  feeRupees?: number | null
  foundingFee?: number
}

const weekend = foundingOfferForKey("applied")

const CASE_STUDIES = [
  {
    kind: "Case study · Data Analytics",
    title: "Retail Sales Margin & Discount Leakage Case Study",
    desc: "Full SQL solution queries, cohort margin breakdown tables, and exemplar executive memo.",
    to: "/dashboard/student",
  },
  {
    kind: "Case study · Product Management",
    title: "Operations Inbox Weekend Exception Queue PRD Case",
    desc: "Complete 18-interview synthesis matrix, trade-off rubric, and 6-week engineering PRD.",
    to: "/dashboard/student",
  },
  {
    kind: "Flagship case · SaaS Retention",
    title: "Enterprise B2B SaaS Onboarding & Churn Case Study",
    desc: "End-to-end 90-day activation bottleneck teardown.",
    to: "/dashboard/student",
  },
  {
    kind: "Playbook notes · SQL",
    title: "E-Commerce SQL Cohort & Retention Playbook",
    desc: "Reusable window-function patterns, repeat-purchase SQL templates, and grain-fanout checks.",
    to: "/dashboard/student",
  },
]

export default function EventsPage() {
  const [events, setEvents] = useState<EventData[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filter, setFilter] = useState<"upcoming" | "past" | "all">("upcoming")
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const params = new URLSearchParams()
    if (filter === "upcoming") params.set("upcoming", "true")
    else if (filter === "past") params.set("upcoming", "false")
    const controller = new AbortController()
    setLoading(true)
    setLoadError(null)

    fetch(`/api/v1/events?${params}`, { signal: controller.signal })
      .then(async (res) => {
        const json = await res.json().catch(() => null)
        if (!res.ok) {
          const message = json && typeof json.error === "string" ? json.error : "Events could not be loaded."
          throw new Error(message)
        }
        if (!controller.signal.aborted) {
          const apiRows = Array.isArray(json?.data) ? json.data : []
          setEvents(apiRows)
          setLoading(false)
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setEvents([])
        setLoadError(error instanceof Error ? error.message : "Events could not be loaded.")
        setLoading(false)
      })
    return () => controller.abort()
  }, [filter, reloadKey])

  const formatDate = (iso: string) => {
    const d = new Date(iso)
    return d.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  }

  const formatTime = (iso: string) => {
    const d = new Date(iso)
    return d.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
  }

  return <PortalShell>
    <section className="pc-heading stone"><div className="portal-width">
      <p className="portal-label">For individuals / Events</p>
      <h1>Live schedule</h1>
      <p>Only scheduled sessions appear here. Check a session for its date, format and registration status.</p>
    </div></section>
    <section className="discovery" aria-labelledby="events-launch-tracks-title"><div className="portal-width">
      <h2 id="events-launch-tracks-title">Workshop topics</h2>
      <div className="portal-actions">
        <Link className="portal-button" to="/sprint">Retail SQL Weekend Workshop · {money(weekend.fee)} · Check availability →</Link>
        <Link className="pc-link" to="/workshop#topics">Request a topic for your institution →</Link>
      </div>
    </div></section>
    <section className="discovery" aria-labelledby="events-list-title"><div className="portal-width">
      <h2 id="events-list-title">Scheduled events</h2>
      <label className="discovery-filter">Show events
        <select value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}>
          <option value="upcoming">Upcoming</option><option value="past">Past</option><option value="all">All events</option>
        </select>
      </label>
      {loading?<p role="status">Loading events…</p>:loadError?<p role="alert">{loadError} <button className="pc-link" onClick={()=>setReloadKey(n=>n+1)}>Try again</button></p>:
        !events.length?<p role="status">{filter==="upcoming"?"No upcoming events are scheduled.":"No events match this filter."}</p>:
        <div className="discovery-grid">{events.map(event=>{
          const fee=event.foundingFee??event.feeRupees
          return <article key={event.id}>
            <p className="portal-label">{formatDate(event.startTime)} · {formatTime(event.startTime)} IST</p>
            <h3>{event.title}</h3><p>{event.description}</p>
            <p>{event.location||(event.isOnline?"Online":"In person")} · {fee==null?"See event details":money(fee)}
              {event.spotsRemaining===0?" · Full":null}</p>
            <Link className="pc-link" to={"/events/"+event.slug}>Event details →</Link>
          </article>
        })}</div>}
    </div></section>
    <section className="stone discovery" aria-labelledby="events-practice-title"><div className="portal-width">
      <h2 id="events-practice-title">Practise between sessions</h2>
      <Link className="fl-text-link" to="/labs/sql-practice">Run SQL free →</Link>
      <div className="discovery-grid">{CASE_STUDIES.map(item=><article key={item.title}>
        <p className="portal-label">{item.kind}</p><h3>{item.title}</h3><p>{item.desc}</p>
        <Link className="pc-link" to={item.to}>Student dashboard · Sign in required →</Link>
      </article>)}</div>
    </div></section>
  </PortalShell>
}
