import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { listCareerEvidenceProjects, type CareerEvidenceSummary } from "../../lib/career-api"
import { workspaceErrorMessage } from "../../lib/http"
import CareerEvidenceCard from "../../components/career/CareerEvidenceCard"
import { FeedbackBanner, LoadingBlock } from "../../components/career/section-ui"

export default function CareerOSProjectsPage() {
  const [projects, setProjects] = useState<CareerEvidenceSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [filter, setFilter] = useState<"all" | "eligible" | "incomplete">("all")

  useEffect(() => {
    const controller = new AbortController()
    setProjects(null)
    setError(null)
    void listCareerEvidenceProjects(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        setProjects(data)
        setError(null)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setError(workspaceErrorMessage(err) || "Could not load projects.")
      })
    return () => controller.abort()
  }, [attempt])

  if (!projects && !error) {
    return <LoadingBlock label="Loading your projects…" />
  }

  const head = (
    <header className="cos-head">
      <span className="cos-eyebrow">Career Portfolio · Projects</span>
      <h1>Projects</h1>
      <p>Learner work you chose to keep as Career Portfolio evidence. Keeping a record does not automatically publish it.</p>
    </header>
  )

  if (error) {
    return (
      <div className="cos-page">
        {head}
        <div className="cos-state">
          <FeedbackBanner tone="error" message={error} />
          <div className="cos-access-actions"><button type="button" className="cos-access-primary" onClick={() => setAttempt(value => value + 1)}>Try again</button><Link to="/career-os">Back to Career Portfolio overview</Link></div>
        </div>
      </div>
    )
  }

  const visibleProjects = (projects ?? []).filter(project => filter === "all" || project.eligible === (filter === "eligible"))
  return (
    <div className="cos-page">
      {head}
      {projects && projects.length > 0 ? <div className="cos-access-actions" role="group" aria-label="Filter kept project evidence">{(["all", "eligible", "incomplete"] as const).map(value => <button key={value} type="button" className={filter === value ? "cos-access-primary" : "cos-access-secondary"} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === "all" ? "All kept work" : value === "eligible" ? "Eligible evidence" : "Needs more work"}</button>)}</div> : null}
      {projects && projects.length === 0 ? (
        <div>
          <section className="cos-keep" aria-labelledby="cos-keep-title">
            <div className="cos-keep__head">
              <h2 id="cos-keep-title">Nothing kept yet</h2>
              <span className="cos-eyebrow" style={{ margin: 0 }}>0 kept</span>
            </div>
            <p className="cos-keep__note">Keep evidence from your own completed learning projects. No work is shown until you add it.</p>
          </section>
          <Link className="cos-empty-cta" to="/dashboard/student#student-projects">Open SkyLab</Link>
        </div>
      ) : visibleProjects.length === 0 ? (
        <p role="status">No kept projects match this filter.</p>
      ) : (
        <div className="cos-grid">
          {visibleProjects.map((project) => (
            <CareerEvidenceCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  )
}
