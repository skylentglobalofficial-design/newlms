import { Masthead, Metric, sessionTime, useWorkspace, type Session } from "./Workspace"

type Roster = { title: string; learners: number; slug: string; roster: string[] }
type Teaching = { cohorts: Roster[]; groups: Roster[]; sessions: Session[] }
export function MentorStudio({
  pending,
  select,
  upload,
}: {
  pending: number
  select: (value: string) => void
  upload: () => void
}) {
  const { data, ...request } = useWorkspace<Teaching>("/workspace/mentor", 12_000)
  return (
    <>
      <Masthead label="Faculty / teaching" title="Mentor" accent="Studio">
        <button className="folio-button" onClick={upload}>
          Upload material →
        </button>
      </Masthead>
      {!data ? (
        <p role="status">
          {request.error ? <>Cohorts and sessions could not be loaded. <button className="folio-link" onClick={request.reload}>Try again</button></>
            : "Checking assigned cohorts and sessions…"}
        </p>
      ) : (
        <>
          <div className="folio-metrics">
            <Metric
              label="Active cohorts"
              value={data.groups.length}
              note="Current teaching allocations"
            />
            <Metric label="Reviews pending" value={pending} note="PR and assignment submissions" />
            <Metric
              label="Next session"
              value={data.sessions[0] ? sessionTime(data.sessions[0].startTime) : "—"}
              note={data.sessions[0]?.title ?? "No sessions scheduled"}
            />
          </div>
          <div className="folio-grid">
            <section className="folio-panel">
              <span className="folio-kicker">Teaching</span>
              <h2>
                Assigned <em>cohorts and courses</em>
              </h2>
              {data.groups.length || data.cohorts.length ? (
                [...data.groups, ...data.cohorts].map((c) => (
                  <details className="course-roster" key={c.slug}>
                    <summary><strong>{c.title}</strong> <code>{c.learners} enrolled</code></summary>
                    {c.learners ? <ol aria-label={c.title + " roster"}>
                      {c.roster.map((name, i) => <li key={i}>{name}</li>)}
                    </ol> : <p>No active enrolments yet.</p>}
                  </details>
                ))
              ) : (
                <p>No cohorts or courses assigned yet.</p>
              )}
              <div className="campus-tools"><button className="folio-link" onClick={()=>select("cohorts")}>Classes & attendance →</button>
              <button className="folio-link" onClick={() => select("classes")}>
                View assigned courses →
              </button></div>
            </section>
            <section className="folio-panel">
              <span className="folio-kicker">Calendar / IST</span>
              <h2>
                Upcoming <em>live sessions</em>
              </h2>
              {data.sessions.length ? (
                data.sessions.map((s) => (
                  <div className="folio-row" key={s.slug}>
                    <strong>{s.title}</strong>
                    <time>{sessionTime(s.startTime)}</time>
                  </div>
                ))
              ) : (
                <p>No upcoming published sessions assigned to you.</p>
              )}
              <button className="folio-link" onClick={upload}>
                Upload a lecture or PDF →
              </button>
            </section>
          </div>
        </>
      )}
    </>
  )
}
