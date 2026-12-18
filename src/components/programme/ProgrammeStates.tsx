import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import CourseArrow from "./CourseArrow"
import "./PublicLearningDetail.css"

export function ProgrammeSkeleton() {
  return <div className="pld pld-state" aria-busy="true" role="status"><div className="pld-container"><span className="pld-label">Loading course details</span><div className="pld-state__skeleton" aria-hidden="true"><span/><span/><span/><span/></div></div></div>
}

export function ProgrammeMessage({ title, children, actions, alert = false }: { title: string; children: ReactNode; actions: ReactNode; alert?: boolean }) {
  return <div className="pld pld-state"><section className="pld-container" role={alert ? "alert" : undefined}><Link className="pld-back" to="/programmes"><CourseArrow direction="left" /> All courses</Link><h1>{title}</h1><div className="pld-state__copy">{children}</div><div className="pld-state__actions">{actions}</div></section></div>
}
