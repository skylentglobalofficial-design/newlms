import { useState, type FormEvent } from "react"
import { CertificateCheck } from "./CertificateCheck"
import { AuthDashboardShell } from "../AuthDashboardShell"
import { apiV1 } from "../../lib/api-base"
import { ensureCsrfToken } from "../../lib/auth-api"
import { Masthead, Metric, useWorkspace, Waiting } from "./Workspace"

type Department = {
  name: string
  learners: number
  enrolled: number
  completed: number
  marked: number
  attended: number
  certificates: number
  workshopLinked: number
  workshopCompleted: number
}
type Report = {
  college?: { name: string; sample: boolean }
  organisation?: { name: string }
  departments: Department[]
  members?: Array<{ id: string; name: string }>
  enrolments?: Array<{ id: string; userId: string; status: string; courseTitle: string | null; programName: string | null }>
  courses?: Array<{ slug: string; title: string; category: string }>
  programs?: Array<{ slug: string; name: string; enrollmentCount: number }>
}

const percent = (n: number, d: number) => (d ? Math.round((100 * n) / d) + "%" : "—")
const headings = [
  "Department",
  "Learners",
  "Enrolled",
  "Completed",
  "Attended",
  "Marked",
  "Attendance",
  "Workshop completion rate",
  "Verified certificates",
  "Workshop completions",
  "Linked attendances",
]
function values(r: Department) {
  return [
    r.name,
    r.learners,
    r.enrolled,
    r.completed,
    r.attended,
    r.marked,
    percent(r.attended, r.marked),
    percent(r.workshopCompleted, r.workshopLinked),
    r.certificates,
    r.workshopCompleted,
    r.workshopLinked,
  ]
}
function download(rows: Department[], scope: string) {
  // All row names come from a closed department list. No PII or free-text cells.
  const csv = [headings, ...rows.map(values)].map((row) => row.join(",")).join("\r\n")
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = scope + "-cohort-" + new Date().toISOString().slice(0, 10) + ".csv"
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Setup({ endpoint, reload }: { endpoint: string; reload: () => void }) {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get("name")).trim()
    if (busy || name.length < 2) return
    setBusy(true)
    setFailure(false)
    try {
      const token = await ensureCsrfToken()
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
        body: JSON.stringify({ name }),
      })
      if (!response.ok) throw Error()
      reload()
    } catch {
      setFailure(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="folio-panel" onSubmit={submit}>
      <h2>Set up your institution</h2>
      <p>No institution is linked yet. Use the registered name to create its workspace.</p>
      <label>
        Institution name
        <input name="name" minLength={2} maxLength={120} required />
      </label>
      <button disabled={busy} className="folio-button">
        {busy ? "Creating…" : "Create workspace"}
      </button>
      {failure && <p role="alert">Couldn’t create the workspace. Please try again.</p>}
    </form>
  )
}

export function InstitutionDashboard({ scope }: { scope: "college" | "organisation" }) {
  const college = scope === "college"
  const nav = [
    { id: "overview", label: "Readiness", short: "Home" },
    { id: "cohort", label: college ? "Enrolments" : "Programmes", short: "Cohort" },
    ...(college ? [{ id: "roster", label: "Members" }] : []),
    { id: "reports", label: "Reports" },
  ]
  const [active, setActive] = useState("overview")
  const { data, setup, ...request } = useWorkspace<Report>("/" + scope + "/dashboard")
  const rows = data?.departments ?? []
  const memberNames = new Map(data?.members?.map(member => [member.id, member.name]))
  const sum = (k: Exclude<keyof Department, "name">) => rows.reduce((a, r) => a + r[k], 0)
  return (
    <AuthDashboardShell
      themeId="institution"
      workspaceLabel={college ? "Placement cell" : "Institution"}
      roleLabel={college ? "College" : "Organisation"}
      navItems={nav}
      activeNav={active}
      onNavChange={setActive}
      renderNavIcon={(id) => (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path
            d={
              {
                overview: "M4 20V9h4v11zM10 20V4h4v16zM16 20v-7h4v7z",
                reports: "M5 3h10l4 4v14H5zM8 12h8M8 16h6",
                roster: "M4 20c0-8 16-8 16 0M16 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0",
                cohort: "M2 8l10-5 10 5-10 5zM6 10v7q6 5 12 0v-7",
              }[id]
            }
          />
        </svg>
      )}
    >
      <div className="folio-stack">
        <Masthead
          label={data?.college?.name ?? data?.organisation?.name ?? "Institutional reporting"}
          title={college ? "TPO" : "Team"}
          accent={
            active === "overview"
              ? college
                ? "dashboard"
                : "skills"
              : nav.find((n) => n.id === active)!.label.toLowerCase()
          }
        >
          {data && (
            <button className="folio-button" onClick={() => download(rows, scope)}>
              Export cohort CSV ↓
            </button>
          )}
        </Masthead>
        {setup ? (
          <Setup endpoint={apiV1() + "/" + scope + "/onboarding"} reload={request.reload} />
        ) : !data ? (
          <Waiting {...request} />
        ) : (
          <>
            {data.college?.sample && <p className="folio-kicker">Sample college</p>}
            {(active === "overview" || active === "reports") && (
              <>
                <section className="folio-metrics">
                  <Metric
                    label="Learners"
                    value={sum("learners")}
                    note={sum("enrolled") + " with enrolments"}
                  />
                  <Metric
                    label="Workshop attendance"
                    value={percent(sum("attended"), sum("marked"))}
                    note={
                      sum("marked")
                        ? sum("attended") + " of " + sum("marked") + " marks"
                        : "No attendance marked"
                    }
                  />
                  <Metric
                    label="Workshop completion"
                    value={percent(sum("workshopCompleted"), sum("workshopLinked"))}
                    note={
                      sum("workshopLinked")
                        ? sum("workshopCompleted") + " of " + sum("workshopLinked") + " linked attendances"
                        : "No linked workshop records"
                    }
                  />
                </section>
                <section className="folio-panel">
                  <span className="folio-kicker">
                    {college ? "Placement cell" : "Cohort report"} · {sum("certificates")} valid certificates
                  </span>
                  <h2>
                    Department <em>skill readiness</em>
                  </h2>
                  <p>Attendance covers recorded workshop sessions. Completion covers attendees with a linked course.
                    A dash means there are no records to compare yet.</p>
                  <table className="folio-table">
                    <thead>
                      <tr>
                        {headings.slice(0, 9).map((h) => (
                          <th key={h} scope="col">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.name}>
                          {values(row)
                            .slice(0, 9)
                            .map((v, i) =>
                              i === 0 ? (
                                <th key={i} scope="row">
                                  {v}
                                </th>
                              ) : (
                                <td key={i} data-label={headings[i]}>
                                  {v}
                                </td>
                              ),
                            )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!sum("learners") && (
                    <p>No students are linked yet. Results will appear as students join.</p>
                  )}
                </section>
                <div className="folio-grid">
                  <CertificateCheck />
                  <section className="folio-panel">
                    <span className="folio-kicker">{college ? "NAAC records" : "Reporting notes"}</span>
                    <h2>How to read the report</h2>
                    <p>
                      Each learner appears once, under the degree listed publicly for this institution.
                      Private and unmatched records appear as Unassigned. Completed counts learners with at
                      least one completed enrolment.
                    </p>
                    <p>
                      Attendance covers workshops hosted by members of your institution. Completion counts
                      attended workshops with a completed linked course. Unlinked attendance is excluded from
                      that rate. A dash means there’s no data. Revoked certificates are excluded.
                    </p>
                    {college && (
                      <a className="folio-link" href={apiV1() + "/college/dashboard/export.csv"}>
                        Download detailed enrolments ↓
                      </a>
                    )}
                  </section>
                </div>
              </>
            )}
            {active === "roster" && (
              <section className="folio-panel">
                <h2>College members</h2>
                {!data.members?.length && <p>No members yet.</p>}
                {data.members?.map((m) => (
                  <div className="folio-row" key={m.id}>
                    {m.name}
                  </div>
                ))}
              </section>
            )}
            {active === "cohort" && (
              <section className="folio-panel">
                <h2>{college ? "Enrolments" : "Programmes and courses"}</h2>
                {data.enrolments?.map((e) => (
                  <div className="folio-row" key={e.id}>
                    <div style={{ overflowWrap: "anywhere" }}>
                      <strong>{memberNames.get(e.userId) ?? "Learner"}</strong>
                      <div>{e.courseTitle ?? e.programName}</div>
                      <small>Member ID {e.userId}</small>
                    </div>
                    <small>{e.status}</small>
                  </div>
                ))}
                {data.programs?.map((p) => (
                  <div className="folio-row" key={p.slug}>
                    {p.name}
                    <code>{p.enrollmentCount} enrolled</code>
                  </div>
                ))}
                {data.courses?.map((c) => (
                  <div className="folio-row" key={c.slug}>
                    {c.title}
                    <small>{c.category}</small>
                  </div>
                ))}
                {!data.enrolments?.length && !data.programs?.length && !data.courses?.length && (
                  <p>No enrolments recorded for this institution.</p>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </AuthDashboardShell>
  )
}
