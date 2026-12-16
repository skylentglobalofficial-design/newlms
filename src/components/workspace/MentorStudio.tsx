import { Masthead, Metric, sessionTime, useWorkspace, Waiting, type Session } from "./Workspace"

type Teaching = { cohorts: Array<{ title: string; learners: number; slug: string }>; sessions: Session[] }
export function MentorStudio({ pending, select }: { pending: number; select: (value: string) => void }) {
  const { data, ...request } = useWorkspace<Teaching>("/workspace/mentor")
  return (
    <>
      <Masthead label="Faculty / teaching" title="Mentor" accent="Studio">
        <button className="folio-button" onClick={() => select("curriculum")}>
          Upload material →
        </button>
      </Masthead>
      {!data ? (
        <Waiting {...request} />
      ) : (
        <>
          <div className="folio-metrics">
            <Metric
              label="Active cohorts"
              value={data.cohorts.length}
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
              <h2>Active cohorts</h2>
              {data.cohorts.length ? (
                data.cohorts.map((c) => (
                  <div className="folio-row" key={c.slug}>
                    <strong>{c.title}</strong>
                    <code>{c.learners} enrolled</code>
                  </div>
                ))
              ) : (
                <p>No cohorts have been assigned yet.</p>
              )}
              <div className="campus-tools"><button className="folio-link" onClick={()=>select("cohorts")}>Classes & attendance →</button>
              <button className="folio-link" onClick={() => select("classes")}>
                View assigned courses →
              </button></div>
            </section>
            <section className="folio-panel">
              <span className="folio-kicker">Calendar / IST</span>
              <h2>Session schedule</h2>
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
              <button className="folio-link" onClick={() => select("curriculum")}>
                Manage session materials →
              </button>
            </section>
          </div>
        </>
      )}
    </>
  )
}
