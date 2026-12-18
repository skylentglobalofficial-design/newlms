import { useState, type FormEvent } from "react"
import { memberRows, memberCsv, programmeBreakdown, type Enrolment, type Member, type Readiness } from "../../../server/src/lib/institution-rows"
import { ProgressTable } from "./ProgressTable"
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
  college?: { id: string; name: string; sample: boolean }
  organisation?: { id: string; name: string }
  departments: Department[]
  members: Member[]
  enrolments: Enrolment[]
  readiness: Readiness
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
function downloadDepartments(rows: Department[], scope: string) {
  // All row names come from a closed department list. No PII or free-text cells.
  const csv = [headings, ...rows.map(values)].map((row) => row.join(",")).join("\r\n")
  download(csv, scope + "-cohort")
}

function download(csv: string, name: string) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = name + "-" + new Date().toISOString().slice(0, 10) + ".csv"
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Breakdown({ enrolments }: { enrolments: Enrolment[] }) {
  return (
    <section className="folio-panel">
      <h2>Programme progress</h2>
      <ProgressTable
        title="Programme progress"
        headings={["Programme or course", "Learners", "Completed", "Average progress"]}
        rows={programmeBreakdown(enrolments).map(row => [row.name, row.learners, row.completed, row.averageProgress + "%"])}
        empty="No programme or course enrolments yet."
      />
    </section>
  )
}

function Roster({ data, members }: { data: Report; members: boolean }) {
  const [query, setQuery] = useState("")
  const [course, setCourse] = useState("")
  const [status, setStatus] = useState("")
  const title = members ? "Members" : data.college ? "Enrolments" : "Learner progress"
  const rows = memberRows(data.members, data.enrolments, members)
  const search = query.trim().toLowerCase()
  const filtered = rows.filter(row =>
    (!course || row.course === course) && (!status || row.status === status) &&
    (row.name.toLowerCase().includes(search) || row.id.toLowerCase().includes(search)),
  )
  function exportRows() {
    const name = data.college?.name ?? data.organisation!.name
    download(memberCsv(data.college ? "College" : "Organisation", name, filtered), title.toLowerCase().replace(" ", "-"))
  }
  return (
    <section className="folio-panel">
      <div className="report-actions">
        <strong role="status">{filtered.length} {filtered.length === 1 ? "record" : "records"}</strong>
        <button className="folio-link" disabled={!filtered.length} onClick={exportRows}>Export {title.toLowerCase()} CSV</button>
      </div>
      <div className="report-filters">
        <label>Search learners
          <input type="search" placeholder="Name or member ID" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <label>Course or programme
          <select value={course} onChange={event => setCourse(event.target.value)}>
            <option value="">All courses and programmes</option>
            {[...new Set(rows.map(row => row.course))].sort().map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>Status
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            {members && <option value="not_enrolled">Not enrolled</option>}
          </select>
        </label>
      </div>
      <ProgressTable
        title={title}
        headings={["Learner Name", "Member ID", "Course", "Completion %", "Status"]}
        rows={filtered.map(row => [
          row.name, <code>{row.id}</code>, row.course, row.completion,
          row.status === "not_enrolled" ? "Not enrolled" : row.status === "completed" ? "Completed" : "Active",
        ])}
        empty={rows.length ? "No results match these filters." : members ? "No members yet." : "No enrolments yet."}
      />
    </section>
  )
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
    { id: "cohort", label: college ? "Enrolments" : "Programmes" },
    ...(college ? [{ id: "roster", label: "Members" }] : []),
    { id: "reports", label: "Reports" },
  ]
  const [active, setActive] = useState("overview")
  const { data, setup, ...request } = useWorkspace<Report>("/" + scope + "/dashboard")
  const rows = data?.departments ?? []
  const institution = data?.college ?? data?.organisation
  const exportPath = apiV1() + (college
    ? "/college/dashboard/export.csv?collegeId="
    : "/organisation/dashboard/export.csv?organisationId=") + institution?.id
  const showReport = active === "reports" || active === "overview"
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
      <div className={showReport ? "folio-stack institution-report" : "folio-stack"}>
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
          {data && showReport && (
            <div className="report-actions">
              <button className="folio-link" onClick={() => window.print()}>Print report</button>
              <a className="folio-button" href={exportPath + "&view=readiness"}>
                {college ? "Export readiness CSV" : "Export team readiness CSV"}
              </a>
            </div>
          )}
        </Masthead>
        {setup ? (
          <Setup endpoint={apiV1() + "/" + scope + "/onboarding"} reload={request.reload} />
        ) : !data ? (
          <Waiting {...request} />
        ) : (
          <>
            {data.college?.sample && <p className="folio-kicker">Sample college</p>}
            {showReport && (
              <>
                <section className="folio-metrics readiness-metrics" aria-label="Readiness summary">
                  <Metric label="Enrolled learners" value={data.readiness.enrolledLearners} note="Distinct members" />
                  <Metric label="Active courses" value={data.readiness.activeCourses} note="Including linked courses" />
                  <Metric label="Completion rate"
                    value={data.readiness.completionRatePercent == null ? "—" : data.readiness.completionRatePercent + "%"}
                    note={data.readiness.completedEnrolments + " of " + data.readiness.totalEnrolments + " enrolments"} />
                  <Metric label="Issued certificates" value={data.readiness.issuedCertificates} note="Excludes revoked certificates" />
                </section>
                {active === "reports" && <Breakdown enrolments={data.enrolments} />}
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
                    <div className="report-actions">
                      <button className="folio-link" onClick={() => downloadDepartments(rows, scope)}>Export cohort CSV</button>
                      <a className="folio-link" href={exportPath + "&view=enrolments"}>Download detailed enrolments</a>
                    </div>
                  </section>
                </div>
              </>
            )}
            {active === "cohort" && !college && <Breakdown enrolments={data.enrolments} />}
            {!showReport && <Roster key={active} data={data} members={active === "roster"} />}
          </>
        )}
      </div>
    </AuthDashboardShell>
  )
}
