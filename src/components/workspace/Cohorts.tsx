import { useState } from "react"
import { Metric, useWorkspace, Waiting } from "./Workspace"
import {
  Action,
  Programme,
  Mentor,
  time,
  SessionFields,
  sessionPayload,
  type Course,
  type Update,
  value,
} from "./CampusActions"
import type { Office } from "./Operations"

type Student = {
  id: string
  name: string
  department: string
  present: number
  marked: number
  submitted: number
  total: number
  readiness: number | null
  eligible: boolean
  certificate?: string
}
type Group = {
  id: string
  title: string
  code: string
  department: string
  capacity: number
  invite?: string
  mentor?: string
  programme: string
  students: Student[]
  sessions: {
    id: string
    title: string
    startTime: string
    endTime: string
    meetingUrl?: string
    registrations?: { userId: string; status: string }[]
  }[]
}
type CohortView = {
  groups: Group[]
  programmes: Course[]
  requests: { proposedTitle: string; approvedAt: string | null }[]
}
type Role = "admin" | "faculty" | "college" | "organisation"

function report(students: Student[]) {
  const ratio = (n: number, d: number) => (d ? Math.round(n / d) + "%" : "—")
  const sum = (key: keyof Pick<Student, "present" | "marked" | "submitted" | "total" | "readiness">) =>
    students.reduce((s, p) => s + (p[key] ?? 0), 0)
  return {
    attendance: ratio(100 * sum("present"), sum("marked")),
    assignments: ratio(100 * sum("submitted"), sum("total")),
    readiness: ratio(sum("readiness"), students.filter((p) => p.readiness !== null).length),
  }
}
function download(g: Group, students: Student[], certificates = false) {
  const rows = [
    [
      "Cohort",
      "Programme",
      "Student",
      "Department",
      "Present",
      "Marked",
      "Approved",
      "Assignments",
      "Readiness (%)",
      "Certificate",
      "Verification",
    ],
    ...students
      .filter((s) => !certificates || s.certificate)
      .map((s) => [
        g.code,
        g.programme,
        s.name,
        s.department,
        s.present,
        s.marked,
        s.submitted,
        s.total,
        s.readiness ?? "",
        s.certificate ?? "",
        s.certificate ? location.origin + "/verify/" + s.certificate : "",
      ]),
  ]
  const quote = (v: string | number) =>
    '"' +
    String(v)
      .replace(/^\s*[=+@-]/, "'$&")
      .replace(/"/g, '""') +
    '"'
  const csv = rows.map((r) => r.map(quote).join(",")).join("\r\n")
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }))
  link.download = g.code + (certificates ? "-certificates" : "-cohort") + ".csv"
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
async function studentsFromCsv(f: FormData) {
  const file = f.get("csv")
  if (!(file instanceof File) || !file.size || file.size > 256000)
    throw Error("Choose a CSV smaller than 256 KB.")
  const rows = (await file.text())
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
  if (!/^"?email"?(,"?department"?)?$/i.test(rows.shift()?.trim() || "") || !rows.length || rows.length > 500)
    throw Error("Use email,department headers and 1 to 500 records.")
  return rows.map((line, i) => {
    const parts = line.match(/^(?:"([^"]+)"|([^,"]+))(?:,(?:"((?:[^"]|"")*)"|([^,"]*)))?$/)
    if (!parts) throw Error("Invalid CSV row " + (i + 2))
    return {
      email: (parts[1] || parts[2]).trim(),
      department: (parts[3] || parts[4] || "").replace(/""/g, '"').trim() || undefined,
    }
  })
}
function Fields({ group }: { group?: Group }) {
  return (
    <>
      <label>
        Cohort name
        <input name="title" minLength={2} required defaultValue={group?.title} />
      </label>
      <label>
        Department or team
        <input name="department" minLength={2} required defaultValue={group?.department} list="teams" />
      </label>
      <label>
        Seat cap
        <input required min={1} max={5000} type="number" name="capacity" defaultValue={group?.capacity} />
      </label>
    </>
  )
}
const batch = (f: FormData) => ({ ...Object.fromEntries(f), capacity: Number(f.get("capacity")) })
function Allocation({ path, reload }: { path: string; reload: Update }) {
  const { data, ...request } = useWorkspace<Office>("/campus/office")
  return data ? (
    <Action label="Assign mentor" path={path + "/mentor"} onSaved={reload}>
      <Mentor mentors={data.mentors} />
    </Action>
  ) : (
    <Waiting {...request} />
  )
}
function GroupPanel({ group: g, role, reload }: { group: Group; role: Role; reload: Update }) {
  const [department, setDepartment] = useState("")
  const departments = [...new Set(g.students.map((s) => s.department))]
  const students = g.students.filter((s) => !department || s.department === department)
  const summary = report(students)
  const path = "/cohorts/" + g.id
  return (
    <>
      <section className="folio-panel">
        <span className="folio-kicker">
          {g.code} · {g.students.length} / {g.capacity} seats
        </span>
        <h2>{g.title}</h2>
        <p>
          {g.programme} · {g.mentor || "Mentor pending"}
        </p>
        {role === "admin" && <Allocation path={path} reload={reload} />}
        {role !== "faculty" && (
          <>
            <details>
              <summary>Manage enrolment & invite</summary>
              <p>
                Share this private code with invited students only. Students can enter it in their dashboard.
              </p>
              <code>{g.invite}</code>
              <Action
                compact
                label="Replace code"
                path={path}
                method="PATCH"
                payload={() => ({ rotate: true })}
                confirm="Invalidate the current invitation?"
                onSaved={reload}
              />
              <Action
                path={path + "/students"}
                label="Add student"
                payload={(f) => [
                  { email: value(f, "email"), department: value(f, "department") || undefined },
                ]}
                onSaved={reload}
              >
                <label>
                  Registered student email
                  <input type="email" name="email" required />
                </label>
                <label>
                  Department
                  <input name="department" defaultValue={g.department} list="teams" />
                </label>
              </Action>
              <Action label="Import CSV" path={path + "/students"} payload={studentsFromCsv} onSaved={reload}>
                <label>
                  CSV · email,department
                  <input required type="file" name="csv" accept=".csv,text/csv" />
                </label>
                <small>Up to 500 registered students. Leave department blank for {g.department}.</small>
              </Action>
            </details>
            <details>
              <summary>Edit cohort</summary>
              <Action path={path} label="Update cohort" method="PATCH" payload={batch} onSaved={reload}>
                <Fields group={g} />
              </Action>
              {g.students.length || g.sessions.length ? (
                <Action
                  compact
                  path={path}
                  method="PATCH"
                  label="Archive cohort"
                  confirm="Close this cohort and cancel upcoming classes? Learning records will remain."
                  payload={() => ({ archived: true })}
                  onSaved={reload}
                />
              ) : (
                <Action
                  compact
                  path={path}
                  method="DELETE"
                  label="Delete empty cohort"
                  confirm="Delete this empty cohort?"
                  onSaved={reload}
                />
              )}
            </details>
          </>
        )}
        <details open={role === "faculty"}>
          <summary>Sessions & attendance · {g.sessions.length}</summary>
          {role === "faculty" && (
            <Action label="Schedule class" path={path + "/session"} payload={sessionPayload} onSaved={reload}>
              <label>
                Class title
                <input name="title" required />
              </label>
              <SessionFields />
            </Action>
          )}
          {g.sessions.map((s) => (
            <details key={s.id}>
              <summary>
                {s.title} · {time(s.startTime)}
              </summary>
              {s.meetingUrl && (
                <a className="folio-link" href={s.meetingUrl} target="_blank" rel="noreferrer">
                  Open meeting ↗
                </a>
              )}
              {role === "faculty" && Date.parse(s.startTime) > Date.now() && (
                <>
                  <Action
                    label="Update class"
                    method="PATCH"
                    path={"/sessions/" + s.id}
                    payload={sessionPayload}
                    onSaved={reload}
                  >
                    <label>
                      Class title
                      <input name="title" defaultValue={s.title} required />
                    </label>
                    <SessionFields session={s} />
                  </Action>
                  <Action
                    compact
                    label="Cancel class"
                    method="DELETE"
                    path={"/sessions/" + s.id}
                    confirm="Cancel this class for the whole cohort?"
                    onSaved={reload}
                  />
                </>
              )}
              {role === "faculty" &&
                g.students.length > 0 &&
                (Date.parse(s.startTime) > Date.now() ? (
                  <p>Attendance opens at the scheduled start.</p>
                ) : (
                  <Action
                    label="Save attendance"
                    path={"/sessions/" + s.id + "/marks"}
                    onSaved={reload}
                    payload={(f) => g.students.map((p) => ({ userId: p.id, status: value(f, p.id) }))}
                  >
                    {g.students.map((p) => (
                      <label key={p.id}>
                        {p.name}
                        <select
                          name={p.id}
                          defaultValue={
                            s.registrations?.find((m) => m.userId === p.id)?.status ?? "REGISTERED"
                          }
                        >
                          <option value="REGISTERED">Unmarked</option>
                          <option value="ATTENDED">Present</option>
                          <option value="NO_SHOW">Absent</option>
                        </select>
                      </label>
                    ))}
                  </Action>
                ))}
            </details>
          ))}
        </details>
      </section>
      <article className="folio-panel campus-report">
        <span className="folio-kicker">Placement office / NAAC documentation</span>
        <h2>Skill readiness matrix</h2>
        <p>
          {g.title} · {g.code} · {time(new Date().toISOString())}
        </p>
        <label>
          Filter department
          <select value={department} onChange={(e) => setDepartment(e.target.value)}>
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <div className="folio-metrics">
          <Metric label="Students" value={students.length} />
          <Metric label="Attendance" value={summary.attendance} />
          <Metric label="Assignments approved" value={summary.assignments} />
          <Metric label="Readiness" value={summary.readiness} />
        </div>
        <p>
          Readiness measures completed lessons and approved assignments. Attendance covers marked sessions. A
          dash means no data.
        </p>
        {departments
          .filter((d) => !department || d === department)
          .map((d) => {
            const members = students.filter((s) => s.department === d),
              r = report(members)
            return (
              <div className="folio-row" key={d}>
                <strong>
                  {d} · {members.length}
                </strong>
                <span>
                  {r.attendance} attendance · {r.assignments} assignments
                </span>
                <code>{r.readiness} ready</code>
              </div>
            )
          })}
        <div className="campus-tools">
          <button disabled={!students.length} className="folio-button" onClick={() => download(g, students)}>
            Export Cohort CSV
          </button>
          <button className="folio-link" onClick={() => window.print()}>
            Print / save summary as PDF
          </button>
          {students.some((p) => p.certificate) && (
            <button className="folio-link" onClick={() => download(g, students, true)}>
              Download certificate list
            </button>
          )}
        </div>
        {!students.length && <p>No students in this group yet.</p>}
        {students.map((p) => (
          <details key={p.id}>
            <summary>
              {p.name} · {p.department} · {p.readiness == null ? "No progress yet" : p.readiness + "%"}{" "}
              {p.certificate && " · Verified"}
            </summary>
            <p>
              {p.present} / {p.marked} sessions · {p.submitted} / {p.total} assignments approved
            </p>
            {p.certificate && (
              <a className="folio-link" target="_blank" rel="noreferrer" href={"/verify/" + p.certificate}>
                {p.certificate} ↗
              </a>
            )}
            {role === "admin" && (p.eligible || p.certificate) && (
              <Action
                label={p.certificate ? "Revoke certificate" : "Issue certificate"}
                path={path + "/certificate"}
                payload={() => ({ userId: p.id, revoke: !!p.certificate })}
                onSaved={reload}
                confirm={"Update the public certificate for " + p.name + "?"}
              />
            )}
            {role !== "faculty" && (
              <>
                <Action
                  path={path + "/student/" + p.id}
                  label="Update department"
                  method="PATCH"
                  onSaved={reload}
                >
                  <label>
                    Department
                    <input name="department" list="teams" required defaultValue={p.department} />
                  </label>
                </Action>
                <Action
                  compact
                  path={path + "/student/" + p.id}
                  label="Remove from cohort"
                  method="DELETE"
                  onSaved={reload}
                  confirm="Remove this student from this cohort? Course enrolment and learning history remain."
                />
              </>
            )}
          </details>
        ))}
      </article>
    </>
  )
}
export function Cohorts({ role }: { role: Role }) {
  const { data, ...request } = useWorkspace<CohortView>("/campus/cohorts")
  const [selected, setSelected] = useState("")
  const [notice, setNotice] = useState("")
  function reload() {
    setNotice("Saved successfully.")
    request.reload()
  }
  if (!data) return <Waiting {...request} />
  const group = data.groups.find((g) => g.id === selected) ?? data.groups[0]
  return (
    <div className="folio-stack campus">
      <datalist id="teams">
        {["B.Tech", "BCA", "MBA"].map((d) => (
          <option key={d}>{d}</option>
        ))}
      </datalist>
      <section className="folio-panel">
        <span className="folio-kicker">{data.groups.length} active</span>
        <h2>Live cohorts</h2>
        <button
          className="folio-link"
          onClick={() => {
            setNotice("")
            request.reload()
          }}
        >
          Refresh records ↻
        </button>
        {notice && <p role="status">{notice}</p>}
        {group ? (
          <label>
            Selected cohort
            <select value={group.id} onChange={(e) => setSelected(e.target.value)}>
              {data.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} · {g.code}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>
            {role === "faculty"
              ? "Your assigned cohorts will appear here."
              : "Create a cohort from an approved programme to enrol students."}
          </p>
        )}
        {role !== "faculty" && (
          <details>
            <summary>Create cohort</summary>
            {data.programmes.length ? (
              <Action
                label="Create cohort"
                path="/cohorts"
                onSaved={() => {
                  setSelected("")
                  reload()
                }}
                payload={batch}
              >
                <Programme items={data.programmes} />
                <Fields />
              </Action>
            ) : (
              <p>
                {role === "admin"
                  ? "Link a teaching course in Public Programmes first."
                  : "No linked programmes yet. Submit a request below."}
              </p>
            )}
          </details>
        )}
        {["college", "organisation"].includes(role) && (
          <details>
            <summary>Request campus bootcamp or team track</summary>
            <p>
              After approval the title and summary will be public on the Colleges page. Omit private
              information.
            </p>
            <Action label="Submit programme request" path="/request" onSaved={reload}>
              <label>
                Public title
                <input name="proposedTitle" required maxLength={120} minLength={2} />
              </label>
              <label>
                Public summary
                <textarea name="message" required minLength={10} maxLength={1200} />
              </label>
            </Action>
            {data.requests.map((r, i) => (
              <p key={i}>
                {r.proposedTitle || "Workspace"} · {r.approvedAt ? "Approved" : "In review"}
              </p>
            ))}
          </details>
        )}
      </section>
      {group && <GroupPanel group={group} key={group.id} role={role} reload={reload} />}
    </div>
  )
}
