import { Link } from "react-router-dom"
import { PageShell } from "../components/shared"
import { useSiteContent } from "../hooks/useSiteContent"
import { SkyLabShowcase } from "./home/ApprovedEcosystem"
import "./home/ApprovedEcosystem.css"

export default function OSPage() {
  const { content } = useSiteContent()
  const section = content.sections.skylab

  return <PageShell aurora={false}>
    <div className="sk-ecosystem se-lab-page">
      <header className="se-lab-intro">
        <div className="se-wrap">
          <p className="se-eyebrow">{section.eyebrow}</p>
          <h1>{section.title}</h1>
          <p>{section.description}</p>
          <div className="se-actions">
            <Link className="se-btn se-primary" to="/dashboard/student#student-projects">Open my projects <span aria-hidden="true">→</span></Link>
            <Link className="se-btn se-outline" to="/programmes">Explore courses</Link>
          </div>
        </div>
      </header>
      <SkyLabShowcase embedded />
      <div className="se-wrap se-lab-disclosure">
        <p className="se-note">This is an interactive example project. Your own course work, submissions and feedback are available in your learner dashboard after sign-in.</p>
      </div>
    </div>
  </PageShell>
}
