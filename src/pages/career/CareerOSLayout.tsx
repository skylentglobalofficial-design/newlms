import { useEffect, useState } from "react"
import { Link, Outlet, useLocation } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import { apiV1 } from "../../lib/api-base"
import type { RiseRow } from "../../components/learner/CareerRiseCard"
import CareerOSShell from "../../components/career/CareerOSShell"
import CareerOSPublicPage from "./CareerOSPublicPage"
import CareerOSPublicAreaPage from "./CareerOSPublicAreaPage"
import "./CareerOS.css"

type Access = "loading" | "open" | "locked" | "unavailable"
type Milestones = { status: "loading" } | { status: "error" } | { status: "ready"; rows: RiseRow[] }

function CareerOsLocked({ retry }: { retry: () => void }) {
  const [milestones, setMilestones] = useState<Milestones>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setMilestones({ status: "loading" })
    void fetch(`${apiV1()}/career-rise`, { credentials: "include", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Career Rise unavailable")
        const body = await response.json() as { data?: RiseRow[] }
        if (!Array.isArray(body.data)) throw new Error("Invalid milestones")
        if (!controller.signal.aborted) setMilestones({ status: "ready", rows: body.data })
      })
      .catch(() => { if (!controller.signal.aborted) setMilestones({ status: "error" }) })
    return () => controller.abort()
  }, [attempt])

  return (
    <CareerOSShell hideSubnav>
      <div className="cos-page cos-access">
        <header className="cos-head">
          <span className="cos-eyebrow">Your career workspace</span>
          <h1>Career Portfolio</h1>
          <p>Keep building evidence from your learning. Career Rise milestones and Career Portfolio access are checked separately.</p>
        </header>
        <section className="cos-access-intro" aria-labelledby="cos-access-title">
          <span className="cos-access-tag">Access not enabled</span>
          <h2 id="cos-access-title">Prepare for your next step.</h2>
          <p>Your Career Portfolio requires an explicit entitlement. Course progress and Career Rise activation do not by themselves grant that access.</p>
          <div className="cos-access-actions">
            <button type="button" className="cos-access-primary" onClick={retry}>Check access again</button>
            <Link className="cos-access-secondary" to="/dashboard/student#sh-my-learning">My courses</Link>
          </div>
        </section>
        <section className="cos-access-panel" aria-labelledby="cos-rise-title">
          <h2 id="cos-rise-title">Your Career Rise milestones</h2>
          <p>Progress below comes from completed curriculum modules, not estimated lesson or project counts.</p>
          {milestones.status === "loading" ? <p role="status">Loading milestones…</p>
            : milestones.status === "error" ? <div role="alert"><p>We could not load your milestones.</p><button type="button" className="cos-access-secondary" onClick={() => setAttempt(n => n + 1)}>Retry milestones</button></div>
            : milestones.rows.length === 0 ? <div><p>No eligible learning records yet. Explore the current catalogue to find your next course.</p><Link className="cos-access-primary" to="/dashboard/student#explore-programmes">Explore programmes</Link></div>
            : <ul className="cos-access-list">{milestones.rows.map(row => (
              <li key={`${row.kind}:${row.slug}`}>
                <div className="cos-access-row">
                  <div><strong>{row.title}</strong><p>{row.kind === "program" ? "Programme" : "Course"} · {row.completedModules} of {row.totalModules} modules completed</p></div>
                  <span>{row.percent}%</span>
                </div>
                <progress max={100} value={row.percent} aria-label={`${row.title} module progress`} />
                <p>{row.enrolled ? "Career Rise activated" : row.eligible ? "Eligible for Career Rise activation" : `Career Rise threshold: ${row.thresholdPercent}%`}</p>
              </li>
            ))}</ul>}
          <div className="cos-access-actions">
            <Link className="cos-access-secondary" to="/dashboard/student">Open learner dashboard</Link>
            <Link className="cos-access-secondary" to="/dashboard/student#student-projects">Open SkyLab</Link>
          </div>
        </section>
      </div>
    </CareerOSShell>
  )
}

/** The server is authoritative. No role, browser flag or previous account can unlock this view. */
function CareerSession({ userId }: { userId: string }) {
  const [access, setAccess] = useState<Access>("loading")
  const [attempt, setAttempt] = useState(0)
  const retry = () => setAttempt(n => n + 1)
  useEffect(() => {
    const controller = new AbortController()
    setAccess("loading")
    void fetch(`${apiV1()}/career/access`, { credentials: "include", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Access check unavailable")
        const body = await response.json() as { data?: { entitled?: boolean; locked?: boolean } }
        if (typeof body.data?.entitled !== "boolean" || body.data.locked !== !body.data.entitled) {
          throw new Error("Invalid access response")
        }
        if (!controller.signal.aborted) setAccess(body.data.entitled ? "open" : "locked")
      })
      .catch(() => { if (!controller.signal.aborted) setAccess("unavailable") })
    return () => controller.abort()
  }, [userId, attempt])

  if (access === "open") return <CareerOSShell><Outlet /></CareerOSShell>
  if (access === "locked") return <CareerOsLocked retry={retry} />
  return (
    <CareerOSShell hideSubnav>
      <section className="cos-page cos-access cos-access-panel" aria-live="polite">
        <h1>Career Portfolio</h1>
        {access === "loading" ? <p role="status">Checking your access…</p> : <><p role="alert">Career Portfolio access could not be checked. Your access has not been changed.</p><button className="cos-access-primary" type="button" onClick={retry}>Try again</button></>}
      </section>
    </CareerOSShell>
  )
}

export default function CareerOSLayout() {
  const { user, ready } = useAuth()
  const { pathname } = useLocation()
  if (!ready) return <CareerOSShell hideSubnav><p role="status">Loading Career Portfolio…</p></CareerOSShell>
  if (!user) return /^\/career-os\/?$/.test(pathname) ? <CareerOSPublicPage /> : <CareerOSPublicAreaPage />
  return <CareerSession key={user.id} userId={user.id} />
}
