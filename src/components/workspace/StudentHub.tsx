import { Link } from "react-router-dom"
import { projectStatusLabel, type ProjectSummary } from "../../lib/projects-api"
import { useWorkspace, Waiting, sessionTime, type Session } from "./Workspace"

type StudentSchedule = {
  batch: {title:string} | null
  next: Session | null
  review: { status: string; gradedAt: string | null; node: { title: string } } | null
  interview: { title: string; scheduledAt: string } | null
}
export function StudentHub({
  projects,
  course,
}: {
  projects: { status: string; data?: ProjectSummary[] }
  course?: string
}) {
  const { data, ...request } = useWorkspace<StudentSchedule>("/workspace/student")
  const lab = "/dashboard/student#student-projects"
  return (
    <div className="folio-grid student-hub">
      <section className="folio-feature">
        <img alt="" src="/images/full-stack-dev.jpg" />
        <div>
          <span className="folio-kicker">SkyLab / SQL</span>
          <h2>Start with a query.</h2>
          <Link className="folio-button" to={lab}>
            Open SkyLab →
          </Link>
        </div>
      </section>
      <section className="folio-panel">
        <span className="folio-kicker">Active batch</span>
        {data ? (
          <>
            <h2>{data.batch?.title ?? "No batch booked"}</h2>
            {course && <p>Current course · {course}</p>}
            <div className="folio-row">
              <div>
                <strong>Next live class</strong>
                {data.next ? (
                  <p>
                    <Link to={"/events/" + data.next.slug}>{data.next.title}</Link> ·{" "}
                    <time>{sessionTime(data.next.startTime)}</time>
                  </p>
                ) : (
                  <p>No upcoming class on your calendar.</p>
                )}
              </div>
              <Link className="folio-link" to="/events">
                Schedule →
              </Link>
            </div>
            <div className="folio-row">
              <div>
                <strong>Mock interview slot</strong>
                <p>
                  {data.interview ? sessionTime(data.interview.scheduledAt) : "No mock interview scheduled."}
                </p>
              </div>
              <Link className="folio-link" to="/career-os">
                Career prep →
              </Link>
            </div>
          </>
        ) : (
          <Waiting {...request} />
        )}
      </section>
      <section className="folio-panel">
        <span className="folio-kicker">Portfolio</span>
        <h2>Project milestones</h2>
        {projects.status !== "ready" ? (
          <p>{projects.status === "error" ? "Project progress is unavailable." : "Loading projects…"}</p>
        ) : projects.data?.length ? (
          projects.data.slice(0, 3).map((p) => (
            <div key={p.id} className="folio-row">
              <div>
                <strong>{p.title}</strong>
                <p>{projectStatusLabel(p.status)}</p>
              </div>
              <code>
                {p.progress.complete}/{p.progress.total} tasks
              </code>
            </div>
          ))
        ) : (
          <p>Open a project in SkyLab to track completed tasks here.</p>
        )}
        <Link className="folio-link" to={lab}>
          View projects →
        </Link>
      </section>
      <section className="folio-panel">
        <span className="folio-kicker">Code review</span>
        <h2>Senior PR review</h2>
        {data ? (
          <p>
            {data.review
              ? data.review.node.title +
                " · " +
                (data.review.gradedAt ? "Feedback received" : "Awaiting mentor review")
              : "No pull request submitted. Include your pull request link with your assignment."}
          </p>
        ) : (
          <Waiting {...request} />
        )}
        <Link className="folio-link" to="/dashboard/student#sh-my-learning">
          My coursework →
        </Link>
      </section>
    </div>
  )
}
