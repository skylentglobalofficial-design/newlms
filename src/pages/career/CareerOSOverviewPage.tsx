import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import {
  fetchCareerProfile, listCareerEvidenceProjects, searchJobs, listApplications,
  listInterviewRounds, listSupportRequests,
} from "../../lib/career-api"
import { workspaceErrorMessage } from "../../lib/http"
import { PageHead } from "../../components/career/section-ui"

type Resource<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "error"; message: string }
function useResource<T>(load: () => Promise<T>) {
  const [resource, setResource] = useState<Resource<T>>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    setResource({ status: "loading" })
    void load().then(data => {
      if (current) setResource({ status: "ready", data })
    }).catch(error => {
      if (current) setResource({ status: "error", message: workspaceErrorMessage(error) })
    })
    return () => { current = false }
  }, [load, attempt])
  return { resource, retry: () => setAttempt(n => n + 1) }
}

const loadProjects = () => listCareerEvidenceProjects()
const loadJobs = () => searchJobs({ status: "OPEN", limit: "1" })
const loadApplications = () => listApplications()
const loadInterviews = () => listInterviewRounds()
const loadSupport = () => listSupportRequests()

function CareerCard<T>({ title, route, description, data, value, retry, action }: {
  title: string; route: string; description: string; data: Resource<T>;
  value: (data: T) => string; retry: () => void; action: string
}) {
  return (
    <article className="cos-overview-card">
      <h2>{title}</h2>
      {data.status === "loading" ? <p role="status">Loading…</p>
        : data.status === "error" ? <div role="alert"><p>{data.message || "Could not load this section."}</p><button className="cos-access-secondary" type="button" onClick={retry}>Retry</button></div>
        : <strong className="cos-overview-value">{value(data.data)}</strong>}
      <p>{description}</p>
      <Link className="cos-overview-link" to={route}>{action} <span aria-hidden="true">→</span></Link>
    </article>
  )
}

export default function CareerOSOverviewPage() {
  const profile = useResource(fetchCareerProfile)
  const projects = useResource(loadProjects)
  const jobs = useResource(loadJobs)
  const applications = useResource(loadApplications)
  const interviews = useResource(loadInterviews)
  const support = useResource(loadSupport)
  const profileData = profile.resource.status === "ready" ? profile.resource.data : null
  return (
    <div className="cos-page cos-access">
      <PageHead eyebrow="My career · Overview" title="Your Career Portfolio"
        lead="Build your profile, collect evidence from your own work, practise interviews and manage real opportunities." />
      <section className="cos-access-intro">
        <span className="cos-access-tag">Career workspace active</span>
        <h2>{profileData?.preferredRole?.trim() || "Make your next move."}</h2>
        <p>{profileData?.completeness.nextRecommended ? `Next profile step: ${profileData.completeness.nextRecommended}` : "Start with your career profile and add work you can explain and demonstrate."}</p>
        <div className="cos-access-actions">
          <Link className="cos-access-primary" to="/career-os/profile">Open profile</Link>
          <Link className="cos-access-secondary" to="/career-os/interviews">Practise interviews</Link>
        </div>
      </section>
      <section aria-label="Your career activity" className="cos-overview-grid">
        <CareerCard title="Profile" route="/career-os/profile" description="Your own skills, education, experience and resume." data={profile.resource} value={p => `${p.completeness.percent}% complete`} retry={profile.retry} action="Edit profile" />
        <CareerCard title="Projects & evidence" route="/career-os/projects" description="Learning work you have chosen to keep as portfolio evidence." data={projects.resource} value={p => `${p.length} kept`} retry={projects.retry} action="View evidence" />
        <CareerCard title="Opportunities" route="/career-os/jobs" description="Published employer listings; no estimated matches or sample vacancies." data={jobs.resource} value={j => `${j.meta.total} open`} retry={jobs.retry} action="Find opportunities" />
        <CareerCard title="Applications" route="/career-os/applications" description="Your submitted and tracked applications." data={applications.resource} value={a => `${a.length} tracked`} retry={applications.retry} action="Track applications" />
        <CareerCard title="Interviews" route="/career-os/interviews" description="Real interview rounds and the question bank." data={interviews.resource} value={r => `${r.filter(i => i.status === "SCHEDULED").length} scheduled`} retry={interviews.retry} action="Open interview prep" />
        <CareerCard title="Support" route="/career-os/support" description="Request support and review your existing requests." data={support.resource} value={s => `${s.filter(r => r.status === "OPEN" || r.status === "IN_PROGRESS").length} active`} retry={support.retry} action="Get support" />
      </section>
    </div>
  )
}
