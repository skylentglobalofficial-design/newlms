import { Link } from "react-router-dom"
import { projectStatusLabel, type ProjectSummary } from "../../lib/projects-api"
import { useWorkspace, Waiting, sessionTime, type Session } from "./Workspace"
import { InterviewSlot, type Booking } from "./Interviews"

import type { ApiCourseWorkspace } from "../../lib/lms-api"

type Tier = { title: string; tuition_slot: string; fee_inr: number }
type StudentSchedule = {
  tiers: Tier[]
  activeTier: Tier | null
  batch: Pick<Session, "title"> | null
  next: Session | null
  reviews: Array<{
    id: string
    status: string
    pullRequest: { url: string; number: string } | null
    feedback: string | null
    node: { id: string; title: string; module: { course: { slug: string } | null } }
  }>
  interview: { title: string; scheduledAt: string } | null
  booking: Booking | null
  eligible: boolean
  practiced: boolean
}

const lab = "/dashboard/student#student-projects"
const courses = "/dashboard/student#sh-my-learning"
export function StudentHub({
  projects,
  course,
  lessons = 0,
  workspace,
}: {
  projects: { status: string; data?: ProjectSummary[] }
  course?: string
  lessons?: number
  workspace?: ApiCourseWorkspace
}) {
  const { data, ...request } = useWorkspace<StudentSchedule>("/workspace/student")
  const queue = data?.reviews.filter((r) => r.status === "submitted") ?? []
  const reviewed = data?.reviews.filter((r) => r.status === "graded") ?? []
  const steps = [
    { name: "Learn", done: lessons > 0, href: courses },
    { name: "Practise", done: data?.practiced, href: lab },
    {
      name: "Build",
      done: projects.data?.some(
        (p) =>
          p.status === "ready_to_review" ||
          (p.progress.total > 0 && p.progress.complete === p.progress.total),
      ),
      href: lab,
    },
    { name: "Review", done: reviewed.length > 0, href: "#mentor-feedback" },
  ]
  const count = steps.filter((s) => s.done).length
  return (
    <div className="folio-grid student-hub">
      <section className="folio-panel track-panel">
        <span className="folio-kicker">{data?.batch || data?.activeTier ? "Active batch" : "Active track"}</span>
        {data ? (
          <>
            <h2>{data.batch?.title ?? data.activeTier?.title ?? course ?? "Choose your first course"}</h2>
            {data.activeTier && <span className="folio-status">
              ₹{data.activeTier.fee_inr.toLocaleString("en-IN")} · programme fee
            </span>}
            {(data.batch || data.activeTier) && course && <p>{course}</p>}
            {!data.batch && !data.activeTier && !course && data.tiers.length > 0 &&
              <Link className="tier-link" to="/#programmes" aria-label="Compare programme fees">
                {data.tiers.map(t => <span key={t.tuition_slot}>
                  <code>₹{t.fee_inr.toLocaleString("en-IN")}</code>
                  {t.tuition_slot === "workshop" ? "Workshop" : t.tuition_slot === "builder" ? "Sprint" : "Career track"}
                </span>)}
              </Link>}
            <div className="folio-row">
              <div>
                <strong>Next live class</strong>
                {data.next ? (
                  <p>
                    <Link to={"/events/" + data.next.slug}>{data.next.title}</Link>
                    <br />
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
            <InterviewSlot
              booking={data.booking}
              interview={data.interview}
              eligible={data.eligible}
              reload={request.reload}
            />
          </>
        ) : (
          <Waiting {...request} />
        )}
      </section>
      <section className="folio-feature">
        <img alt="" src="/images/full-stack-dev.jpg" />
        <div>
          <span className="folio-kicker">SkyLab practice / SQL</span>
          <h2>
            Start with a <em>query.</em>
          </h2>
          <Link className="folio-button" to={lab}>
            Open SkyLab →
          </Link>
        </div>
      </section>
      {data && projects.status === "ready" && (
        <section className="study-steps">
          <div className="folio-kicker">Learning milestones · {count} / 4</div>
          <div
            className="study-bar"
            role="progressbar"
            aria-label="Learning milestones"
            aria-valuemin={0}
            aria-valuemax={4}
            aria-valuenow={count}
          >
            {steps.map((s) => (
              <span key={s.name} data-done={!!s.done} />
            ))}
          </div>
          <div>
            {steps.map((s, i) =>
              s.href.startsWith("#") ? (
                <button
                  key={s.name}
                  onClick={() =>
                    document.getElementById("mentor-feedback")?.scrollIntoView({ block: "center" })
                  }
                >
                  <code>{s.done ? "✓" : "04"}</code>
                  {s.name}
                </button>
              ) : (
                <Link key={s.name} to={s.href}>
                  <code>{s.done ? "✓" : "0" + (i + 1)}</code>
                  {s.name}
                </Link>
              ),
            )}
          </div>
        </section>
      )}
      {workspace && <ModuleChecklist workspace={workspace} />}
      <section className="folio-panel" id="mentor-feedback">
        <span className="folio-kicker">Senior PR review</span>
        <h2>
          Review <em>queue</em>
        </h2>
        {data ? (
          <>
            {queue.length === 0 && (
              <p>No work awaiting review. Add a pull request link to an assignment to share your code.</p>
            )}
            {[...queue, ...reviewed.slice(0, 3)].map((r) => (
              <div key={r.id} className="folio-row">
                <div>
                  <Link
                    to={
                      r.node.module.course
                        ? "/learn/" +
                          encodeURIComponent(r.node.module.course.slug) +
                          "/" +
                          encodeURIComponent(r.node.id)
                        : courses
                    }
                  >
                    <strong>{r.node.title}</strong>
                  </Link>
                  {r.pullRequest && <a className="pr-link" href={r.pullRequest.url} target="_blank" rel="noopener noreferrer">
                    GitHub PR #{r.pullRequest.number} ↗
                  </a>}
                  <p>{r.status === "submitted" ? "Awaiting mentor review" : r.feedback || "Reviewed"}</p>
                </div>
              </div>
            ))}
            <Link className="folio-link" to={courses}>
              My coursework →
            </Link>
          </>
        ) : (
          <Waiting {...request} />
        )}
      </section>
      <section className="folio-panel">
        <span className="folio-kicker">Portfolio</span>
        <h2>
          Project <em>milestones</em>
        </h2>
        {projects.status !== "ready" ? (
          <p>{projects.status === "error" ? "Open SkyLab to retry your projects." : "Loading projects…"}</p>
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
    </div>
  )
}

function ModuleChecklist({ workspace }: { workspace: ApiCourseWorkspace }) {
  const modules = workspace.course.modules.filter(m => m.lessons.length)
  if (!modules.length) return null
  return (
    <section className="folio-panel module-list">
      <span className="folio-kicker">{workspace.course.title}</span>
      <h2>Module <em>checklist</em></h2>
      <ol>
        {modules.map((m, index) => {
          const states = workspace.lessonStates
          const done = m.lessons.filter(l => states[l.id]?.complete).length
          const complete = done === m.lessons.length
          const next = m.lessons.find(l => !states[l.id]?.complete && !states[l.id]?.locked)
          const lesson = complete ? m.lessons[0] : next
          const content = <>
            <code aria-hidden="true">{complete ? "✓" : String(index + 1).padStart(2, "0")}</code>
            <strong>{m.title}</strong>
            <span className="folio-status">{!lesson ? "Locked" : complete ? "Complete" : done + "/" + m.lessons.length}</span>
          </>
          return <li key={m.id}>
            {lesson ? <Link to={"/learn/" + encodeURIComponent(workspace.course.slug) + "/" + encodeURIComponent(lesson.id)}>
              {content}
            </Link> : <div>{content}</div>}
          </li>
        })}
      </ol>
    </section>
  )
}
