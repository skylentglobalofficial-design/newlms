import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { apiV1 } from "../../lib/api-base"
import { ensureCsrfToken } from "../../lib/auth-api"

export type RiseRow = {
  kind: "course" | "program"
  slug: string
  title: string
  percent: number
  eligible: boolean
  enrolled: boolean
  completedModules: number
  totalModules: number
  thresholdPercent: number
  mockDefenseHref?: string
}

export default function CareerRiseCard() {
  const [rows, setRows] = useState<RiseRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setRows(null)
    setError(null)
    void fetch(`${apiV1()}/career-rise`, { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { data?: RiseRow[]; error?: string }
        if (!response.ok) throw new Error(body.error || "Unable to load milestones")
        if (!Array.isArray(body.data)) throw new Error("Invalid milestones response")
        if (!controller.signal.aborted) setRows(body.data)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setError("Could not load your milestones.")
      })
    return () => controller.abort()
  }, [attempt])

  async function enrol(row: RiseRow) {
    setPending(`${row.kind}:${row.slug}`)
    setError(null)
    try {
      const token = await ensureCsrfToken()
      const response = await fetch(`${apiV1()}/career-rise/enrolments`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
        body: JSON.stringify(row.kind === "course" ? { courseSlug: row.slug } : { programSlug: row.slug }),
      })
      const body = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(body.error || "Unable to activate interview prep")
      setRows((current) => {
        const updated =
          current?.map((item) => (item.slug === row.slug && item.kind === row.kind ? { ...item, enrolled: true } : item)) ?? null
        return updated
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to activate interview prep")
    } finally {
      setPending(null)
    }
  }

  return (
    <section className="sh-card" aria-labelledby="career-rise-title">
      <header className="sh-card-head">
        <h2 id="career-rise-title">Mock Interview &amp; Portfolio Milestones</h2>
        <span style={{ fontSize: 11.5, fontWeight: 700, padding: "3px 10px", borderRadius: 999, background: "var(--sk-public-tint,#f3f0ff)", color: "var(--sk-public-brand,#5142b5)" }}>
          Career Prep
        </span>
      </header>
      <p className="sh-empty" style={{ paddingBottom: 8 }}>
        Track your completed curriculum modules and activate Career Rise when eligible. Career Portfolio access is separate.
      </p>
      {error ? <div role="alert" className="sh-empty">{error} <button type="button" className="os-btn" onClick={() => setAttempt(n => n + 1)}>Retry</button></div> : null}
      {rows == null && error ? null : rows == null ? (
        <div className="sh-row" aria-busy="true">
          <span className="os-skeleton" style={{ width: "55%", height: 18 }} />
        </div>
      ) : rows.length === 0 ? (
        <p className="sh-empty">Enrol in a course to track your mock interview and portfolio readiness.</p>
      ) : (
        <ul className="sh-rows">
          {rows.map((row) => (
            <li key={`${row.kind}:${row.slug}`} className="sh-row">
              <div className="sh-row-main">
                <strong>{row.title}</strong>
                <span className="sh-note">{row.kind === "program" ? "Programme" : "Course"}</span>
                <span className="sh-note">
                  {row.completedModules} of {row.totalModules} modules completed · {row.percent}% progress
                </span>
                <div
                  className="os-progress-bar sh-row-bar"
                  role="progressbar"
                  aria-label={`${row.title} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={row.percent}
                >
                  <span style={{ width: `${row.percent}%` }} />
                </div>
                {row.enrolled ? (
                  <span className="sh-note" style={{ display: "block", marginTop: 4, color: "#047857", fontWeight: 600 }}>
                    Career Rise activated · portfolio access is checked separately
                  </span>
                ) : null}
              </div>
              {row.enrolled ? (
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span className="os-status is-done">Active</span>
                  <Link
                    className="os-link"
                    to="/career-os"
                  >
                    Check Career Portfolio →
                  </Link>
                  <Link className="os-link" to="/career-os/interviews">Interview preparation (access required) →</Link>
                </div>
              ) : row.eligible ? (
                <button
                  type="button"
                  className="os-btn os-btn-primary"
                  disabled={pending !== null}
                  onClick={() => void enrol(row)}
                >
                  {pending === `${row.kind}:${row.slug}` ? "Activating…" : "Activate Career Rise →"}
                </button>
              ) : (
                <span style={{ fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "var(--sk-public-subtle,#f1f5f9)", color: "var(--sk-public-muted,#475569)" }}>
                  {row.percent}% / {row.thresholdPercent}%
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
