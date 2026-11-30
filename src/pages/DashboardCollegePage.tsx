import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { AuthDashboardShell, type AuthNavItem } from "../components/AuthDashboardShell"
import { useAuth } from "../context/AuthContext"
import CampusCohortForm from "../components/CampusCohortForm"
import { apiV1 } from "../lib/api-base"
import { ensureCsrfToken } from "../lib/auth-api"

type CollegeDashboard = {
  college: { id: string; slug: string; name: string; sample: boolean }
  members: Array<{ id: string; name: string; roles: string[] }>
  enrolments: Array<{ id: string; status: string; outcome: string; courseTitle: string | null; programName: string | null }>
  cohortSummary?: {
    totalMembers: number
    totalEnrolments: number
    activeEnrolments: number
    completedEnrolments: number
    completionRatePercent: number
  }
  note: string
}

const COLLEGE_NAV: AuthNavItem[] = [
  { id: "overview", label: "Overview", short: "Home" },
  { id: "cohort", label: "Enrolments", short: "Cohort" },
  { id: "roster", label: "College members", short: "Roster" },
  { id: "compliance", label: "Reports", short: "Reports" },
]

const cardStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderTop: "1px solid #e2e8f0",
  borderRadius: 16,
  padding: "22px 24px",
  boxShadow: "0 10px 28px -12px rgba(15, 23, 42, 0.08)",
} as const

export default function DashboardCollegePage() {
  const { user, ready } = useAuth()
  const [activeNav, setActiveNav] = useState<string>("overview")
  const [data, setData] = useState<CollegeDashboard | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [setupRequired, setSetupRequired] = useState(false)
  const [collegeNameInput, setCollegeNameInput] = useState("")
  const [activatingCollege, setActivatingCollege] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (!ready || !user) return
    const controller = new AbortController()
    setData(null)
    setError(null)
    setSetupRequired(false)
    void fetch(`${apiV1()}/college/dashboard`, { credentials: "include", signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { code?: string; error?: string; data?: CollegeDashboard }
        if (controller.signal.aborted) return
        if (response.status === 403 && body.code === "COLLEGE_MEMBERSHIP_REQUIRED") {
          setSetupRequired(true)
          return
        }
        if (!response.ok) throw new Error(body.error || "The college dashboard could not be loaded")
        setData(body.data ?? null)
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted)
          setError(err instanceof Error ? err.message : "The college dashboard could not be loaded")
      })
    return () => controller.abort()
  }, [ready, user, reloadTick])

  if (!ready || !user) return null

  return (
    <AuthDashboardShell
      themeId="institution"
      workspace="learning"
      workspaceLabel="College"
      roleLabel="College"
      navItems={COLLEGE_NAV}
      bottomNavItems={COLLEGE_NAV}
      activeNav={activeNav}
      onNavChange={setActiveNav}
      renderNavIcon={() => null}
    >
      <div className="sh" style={{ display: "grid", gap: 20, maxWidth: 1120 }}>
        <section
          style={{
            background: "linear-gradient(135deg, #f5f3ff 0%, #ffffff 65%)",
            border: "1px solid #ddd6fe",
            borderTop: "3px solid #5142b5",
            borderRadius: 16,
            padding: "20px 24px",
            boxShadow: "0 4px 16px -8px rgba(15, 23, 42, 0.06)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <div>
              <h1 style={{ margin: "0 0 4px", fontSize: 22, color: "#0f172a", fontFamily: "var(--font-display)" }}>
                {data?.college.name ?? "College Dashboard"}
              </h1>
              <p style={{ margin: 0, color: "#475569", fontSize: 13.5 }}>
                {data?.note ?? "View enrolled students, course progress, and export cohort reports."}
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {data && <a
                className="os-btn os-btn-primary"
                href={`${apiV1()}/college/dashboard/export.csv`}
                download
                style={{
                  background: "#5142b5",
                  color: "#ffffff",
                  fontWeight: 600,
                  borderColor: "#5142b5",
                  textDecoration: "none",
                }}
              >
                Export Cohort CSV
              </a>}
              <Link
                className="os-btn os-btn-ghost"
                to="/verify"
                style={{ textDecoration: "none" }}
              >
                Verify Certificates
              </Link>
            </div>
          </div>
        </section>

        {error && <div role="alert" style={cardStyle}>{error} <button onClick={() => setReloadTick(t => t + 1)}>Retry</button></div>}
        {setupRequired ? (
          <div style={cardStyle}>
            <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 700, color: "#5142b5", display: "block", marginBottom: 4 }}>
              College Workspace Setup
            </span>
            <h2 style={{ margin: "0 0 6px", fontSize: 18, color: "#0f172a" }}>Create your college workspace</h2>
            <p role="alert" style={{ color: "#475569", fontSize: 13.5, margin: "0 0 12px" }}>
              Enter the name of your college or university.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <input
                value={collegeNameInput}
                onChange={(e) => setCollegeNameInput(e.target.value)}
                aria-label="College name" placeholder="College or university name" maxLength={120}
                style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13.5, minWidth: 280 }}
              />
              <button
                type="button"
                disabled={activatingCollege || collegeNameInput.trim().length < 2}
                className="os-btn os-btn-primary"
                style={{ background: "#5142b5", color: "#ffffff", borderColor: "#5142b5", fontWeight: 700, cursor: activatingCollege ? "wait" : "pointer" }}
                onClick={async () => {
                  setActivatingCollege(true)
                  try {
                    const token = await ensureCsrfToken()
                    const res = await fetch(`${apiV1()}/college/onboarding`, {
                      method: "POST",
                      credentials: "include",
                      headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
                      body: JSON.stringify({ name: collegeNameInput.trim() }),
                    })
                    if (!res.ok) throw new Error((await res.json()).error || "Could not create college workspace")
                    setError(null)
                    setReloadTick((t) => t + 1)
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not create college workspace")
                  } finally {
                    setActivatingCollege(false)
                  }
                }}
              >
                {activatingCollege ? "Activating College Tenant…" : "Create college workspace"}
              </button>
            </div>
          </div>
        ) : null}

        {data ? (
          <>
            {(activeNav === "overview" || activeNav === "cohort") && <CampusCohortForm collegeId={data.college.id} members={data.members} onSaved={() => setReloadTick(t => t+1)} />}
            {(activeNav === "overview" || activeNav === "compliance") && data.cohortSummary ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14 }} aria-label="College cohort summary">
                <div style={cardStyle}>
                  <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", color: "#5142b5", fontWeight: 700, display: "block" }}>Members</span>
                  <strong style={{ fontSize: 28, color: "#0f172a", display: "block", marginTop: 4 }}>{data.cohortSummary.totalMembers}</strong>
                  <span style={{ fontSize: 12, color: "#10b981", fontWeight: 600 }}>College memberships</span>
                </div>
                <div style={cardStyle}>
                  <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", color: "#5142b5", fontWeight: 700, display: "block" }}>Active enrolments</span>
                  <strong style={{ fontSize: 28, color: "#0f172a", display: "block", marginTop: 4 }}>{data.cohortSummary.activeEnrolments}</strong>
                  <span style={{ fontSize: 12, color: "#475569" }}>Assigned work awaiting a pass</span>
                </div>
                <div style={cardStyle}>
                  <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", color: "#5142b5", fontWeight: 700, display: "block" }}>Completed</span>
                  <strong style={{ fontSize: 28, color: "#0f172a", display: "block", marginTop: 4 }}>{data.cohortSummary.completedEnrolments}</strong>
                  <span style={{ fontSize: 12, color: "#10b981", fontWeight: 600 }}>Completed enrolments</span>
                </div>
                <div style={cardStyle}>
                  <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.08em", color: "#5142b5", fontWeight: 700, display: "block" }}>Completion rate</span>
                  <strong style={{ fontSize: 28, color: "#5142b5", display: "block", marginTop: 4 }}>{data.cohortSummary.completionRatePercent}%</strong>
                  <span style={{ fontSize: 12, color: "#475569" }}>Share of assigned cases passed</span>
                </div>
              </div>
            ) : null}

            {activeNav === "overview" || activeNav === "cohort" ? (
              <section style={cardStyle}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
                  <div>
                    <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 700, color: "#5142b5" }}>
                      LEARNING RECORDS
                    </span>
                    <h2 style={{ margin: "2px 0 0", fontSize: 18, color: "#0f172a", fontFamily: "var(--font-display)" }}>
                      Assigned SQL work
                    </h2>
                    <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#475569" }}>
                      {data.members.length} {data.members.length === 1 ? "person" : "people"} linked to this institution.
                    </p>
                  </div>
                  <span style={{ padding: "5px 12px", borderRadius: 999, background: "#f5f3ff", border: "1px solid #ddd6fe", fontSize: 12, fontWeight: 700, color: "#5142b5" }}>
                    {data.enrolments.length} enrolments
                  </span>
                </div>

                {data.enrolments.length === 0 ? (
                  <p style={{ margin: 0, color: "#64748b" }}>No enrolments are recorded for this college yet.</p>
                ) : (
                  <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 10 }}>
                    {data.enrolments.map((row) => (
                      <li
                        key={row.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "12px 16px",
                          borderRadius: 10,
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          fontSize: 14,
                          fontWeight: 600,
                          color: "#0f172a",
                        }}
                      >
                        <span>{row.courseTitle ?? row.programName ?? "Enrolment"}</span>
                        <span style={{ fontSize: 12, color: "#059669", fontWeight: 600 }}>{row.outcome}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}

            {activeNav === "roster" ? (
              <section style={cardStyle}>
                <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 700, color: "#5142b5" }}>
                  ENROLLED CAMPUS MEMBERS ({data.members.length})
                </span>
                <h2 style={{ margin: "2px 0 12px", fontSize: 18, color: "#0f172a" }}>College members</h2>
                {data.members.length === 0 ? (
                  <p style={{ margin: 0, color: "#64748b" }}>No students linked to this college tenant yet.</p>
                ) : (
                  <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                    {data.members.map((m) => (
                      <li key={m.id} style={{ padding: "12px 14px", borderRadius: 10, background: "#f8fafc", border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong style={{ color: "#0f172a", fontSize: 14 }}>{m.name}</strong>
                        <span style={{ fontSize: 11.5, fontFamily: "var(--font-mono)", color: "#5142b5" }}>ID: {m.id}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}

            {activeNav === "compliance" ? (
              <section style={cardStyle}>
                <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 700, color: "#5142b5" }}>
                  COLLEGE REPORTING
                </span>
                <h2 style={{ margin: "2px 0 8px", fontSize: 18, color: "#0f172a" }}>Download assessment records</h2>
                <p style={{ margin: "0 0 14px", fontSize: 13.5, color: "#475569", lineHeight: 1.6 }}>
                  The CSV lists each campus assignment, its latest attempt, rubric scores and faculty feedback.
                </p>
                <a
                  className="os-btn os-btn-primary"
                  href={`${apiV1()}/college/dashboard/export.csv`}
                  download
                  style={{ background: "#5142b5", color: "#ffffff", borderColor: "#5142b5", fontWeight: 700, textDecoration: "none" }}
                >
                  Download assessment CSV
                </a>
              </section>
            ) : null}
          </>
        ) : error || setupRequired ? null : (
          <p>Loading college records…</p>
        )}
      </div>
    </AuthDashboardShell>
  )
}
