import { useState } from "react"
import { Link } from "react-router-dom"
import { apiV1 } from "@/lib/api-base"
import { useWorkspace, Waiting } from "./Workspace"
import { Action, time, instant } from "./CampusActions"

type Lesson = {
  id: string
  title: string
  nodeType: string
  dueAt?: string
  summary?: string
  referenceUrl?: string
  lessonMaterials: { id: string; fileName: string; mimeType: string }[]
}
type Enrolment = {
  id: string
  status: string
  course: { title: string; slug: string; curriculum: { id: string; title: string; nodes: Lesson[] }[] }
  cohortSeats: { cohort: { code: string; title: string } }[]
  lessonProgress: { nodeId: string }[]
  assignmentProgress: {
    nodeId: string
    decision: string
    feedback?: string
    grade?: number
    status: string
    responseText?: string
  }[]
}
type StudyData = {
  courses: Enrolment[]
  sessions: { title: string; startTime: string; meetingUrl?: string }[]
  certificates: { code: string; courseTitle: string }[]
  tracks: {
    id: string
    title: string
    interview_slots: number
    mockBookings: { id: string; status: string; link?: string; requested: string }[]
  }[]
}
export function Study() {
  const { data, ...request } = useWorkspace<StudyData>("/campus/study")
  const [selected, setSelected] = useState("")
  const [message, setMessage] = useState("")
  const [opened, setOpened] = useState("")
  function reload() {
    setMessage("Your records have been updated.")
    request.reload()
  }
  if (!data) return <Waiting {...request} />
  const e = data.courses.find((c) => c.id === selected) ?? data.courses[0]
  const tasks = e?.course.curriculum.flatMap((m) => m.nodes) ?? []
  const work = (node: Lesson) => e?.assignmentProgress.find((a) => a.nodeId === node.id)
  const done = (n: Lesson) =>
    n.nodeType === "ASSIGNMENT"
      ? work(n)?.status === "graded" && work(n)?.decision !== "changes"
      : e.lessonProgress.some((p) => p.nodeId === n.id)
  const next = tasks
    .filter((n) => n.nodeType === "ASSIGNMENT" && n.dueAt && !done(n) && work(n)?.status !== "submitted")
    .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))[0]
  const reviews = tasks.filter((n) => n.nodeType === "ASSIGNMENT")
  const issued = data.certificates.length > 0
  const milestones = [
    ["Learn live", tasks.some(done)],
    ["Build in SkyLab", reviews.some((n) => !!work(n)?.responseText)],
    ["Senior review", reviews.length > 0 && reviews.every(done)],
    [
      "Interview readiness",
      issued || data.tracks.some((t) => t.mockBookings.some((b) => b.status === "confirmed")),
    ],
  ] as const
  return (
    <div className="folio-stack campus">
      <section className="folio-panel">
        <span className="folio-kicker">My learning</span>
        <h2>Course workspace</h2>
        <button className="folio-link" onClick={request.reload}>
          Refresh progress ↻
        </button>
        {message && <p role="status">{message}</p>}
        <details>
          <summary>Join with a cohort code</summary>
          <Action label="Join cohort" path="/join" onSaved={reload}>
            <label>
              Private invitation code
              <input name="invite" required minLength={24} maxLength={24} />
            </label>
          </Action>
        </details>
        {data.sessions.map((s) => (
          <div key={s.title + s.startTime} className="folio-row">
            <div>
              <strong>{s.title}</strong>
              <p>{time(s.startTime)}</p>
            </div>
            {s.meetingUrl && /^https:\/\//.test(s.meetingUrl) && (
              <a className="folio-button" href={s.meetingUrl} target="_blank" rel="noreferrer">
                Join class ↗
              </a>
            )}
          </div>
        ))}
        {!e ? (
          <p>
            Join a cohort or <Link to="/courses">explore programmes</Link> to start learning.
          </p>
        ) : (
          <>
            <label>
              Enrolled programme
              <select value={e.id} onChange={(event) => setSelected(event.target.value)}>
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.course.title}
                  </option>
                ))}
              </select>
            </label>
            {e.cohortSeats.map(({ cohort: c }) => (
              <p key={c.code}>
                {c.title} · <code>{c.code}</code>
              </p>
            ))}
            <ol className="journey-steps">
              {milestones.map(([label, reached], i) => (
                <li key={label} data-reached={reached}>
                  <span>{reached ? "✓" : "0" + (i + 1)}</span> {label}
                </li>
              ))}
            </ol>
            {next && (
              <p>
                Next assignment · <strong>{next.title}</strong> due {time(next.dueAt!)}
              </p>
            )}
            <div className="campus-tools">
              <Link className="folio-button" to={"/learn/" + e.course.slug}>
                Open lesson player →
              </Link>
              <Link className="folio-link" to="/labs/sql-practice">
                Run SQL in SkyLab ↗
              </Link>
            </div>
            {e.course.curriculum.map((m) => (
              <div key={m.id}>
                <h3>{m.title}</h3>
                {m.nodes.map((n) => {
                  const a = work(n)
                  const assignment = n.nodeType === "ASSIGNMENT"
                  const finished = done(n)
                  return (
                    <details
                      key={n.id}
                      open={opened === n.id}
                      onToggle={(event) => {
                        if (event.currentTarget.open) setOpened(n.id)
                        else setOpened((id) => (id === n.id ? "" : id))
                      }}
                    >
                      <summary>
                        {finished ? "✓ " : ""}
                        {n.title} ·{" "}
                        {assignment
                          ? a?.decision === "changes"
                            ? "Changes requested"
                            : finished
                              ? "Approved"
                              : a?.status === "submitted"
                                ? "In review"
                                : "Assignment"
                          : n.nodeType.toLowerCase()}
                      </summary>
                      {n.dueAt && <small>Due {time(n.dueAt)}</small>}
                      <p className="campus-text">{n.summary}</p>
                      {n.referenceUrl && /^https:\/\//.test(n.referenceUrl) && (
                        <a href={n.referenceUrl} target="_blank" rel="noreferrer">
                          Open lesson resource ↗
                        </a>
                      )}
                      {n.lessonMaterials.map((file) => {
                        const url = apiV1() + "/lms/materials/" + file.id
                        return (
                          <div key={file.id}>
                            {file.mimeType.startsWith("video/") && (
                              <video src={url} preload="none" controls />
                            )}
                            <a href={url} target="_blank" rel="noreferrer">
                              {file.fileName} ↗
                            </a>
                          </div>
                        )
                      })}
                      {a?.responseText && <pre>{a.responseText}</pre>}
                      {a?.grade != null && (
                        <p className="campus-text">
                          <strong>Mentor review · {a.grade}/100</strong>
                          {"\n"}
                          {a.feedback}
                        </p>
                      )}
                      {!finished &&
                        e.status !== "completed" &&
                        a?.status !== "submitted" &&
                        (n.nodeType === "QUIZ" ? (
                          <Link to={"/learn/" + e.course.slug}>Take quiz in the lesson player →</Link>
                        ) : (
                          <Action
                            path={"/study/" + e.id}
                            label={assignment ? "Submit for review" : "Mark complete"}
                            onSaved={reload}
                          >
                            <input type="hidden" name="nodeId" value={n.id} />
                            {assignment && (
                              <label>
                                SQL, code or GitHub pull request
                                <textarea
                                  name="answer"
                                  rows={7}
                                  minLength={3}
                                  maxLength={16000}
                                  required
                                  defaultValue={a?.responseText}
                                />
                              </label>
                            )}
                          </Action>
                        ))}
                    </details>
                  )
                })}
              </div>
            ))}
          </>
        )}
      </section>
      {(issued || !!data.tracks.length) && (
        <section className="folio-panel">
          <h2>Interviews & credentials</h2>
          {data.tracks.map((t) => (
            <div key={t.id}>
              <p>
                {t.title} · {t.mockBookings.length}/{t.interview_slots} requested
              </p>
              {t.mockBookings.map((b) => (
                <p key={b.id}>
                  {time(b.requested)} ·{" "}
                  {b.link ? (
                    <a href={b.link} target="_blank" rel="noreferrer">
                      Join mock interview ↗
                    </a>
                  ) : (
                    b.status
                  )}
                </p>
              ))}
              {t.mockBookings.length < t.interview_slots && (
                <Action
                  label="Request interview"
                  path="/interviews"
                  payload={(f) => ({ programmeId: t.id, requested: instant(f, "requested") })}
                  onSaved={reload}
                >
                  <label>
                    Preferred time · local time
                    <input type="datetime-local" required name="requested" />
                  </label>
                </Action>
              )}
            </div>
          ))}
          {data.certificates.map((c) => (
            <div key={c.code} className="folio-row">
              <strong>{c.courseTitle}</strong>
              <Link className="folio-link" to={"/verify/" + c.code}>
                Verify or save PDF · {c.code} ↗
              </Link>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
