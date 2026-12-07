import { Link } from "react-router-dom"
import type { Degree } from "@/lib/degrees"
import { degreeLevelName, deliveryModeLabel } from "@/lib/degrees"
import { DegreeCrumb, ListingChips } from "./DegreeParts"
import "../home/ApprovedEcosystem.css"

/** Approved portrait treatment; factual listing and actions remain sourced from the existing degree record. */
export function ApprovedDegreeHero({degree,overviewAnchor}: {degree:Degree;overviewAnchor:string}){
  return <section className="se-degree-hero"><div className="se-wrap">
    <DegreeCrumb mode={degree.deliveryMode} level={degree.level}/>
    <div className="se-hero-grid"><div className="se-hero-copy">
      <div className="dg-chips"><ListingChips degree={degree}/></div>
      <h1>{degree.title}</h1>
      <p>{degree.sample?"Explore this planned academic pathway. Institution, intake and final course details are subject to partner confirmation.":"Explore the degree listing and published academic information."}</p>
      <div className="se-actions"><Link className="se-btn se-primary" to={overviewAnchor}>View pathway →</Link><Link className="se-btn se-outline" to="#ask">Ask about this degree</Link></div>
      <div className="se-meta"><span>{degreeLevelName(degree.level)}</span><span>{deliveryModeLabel(degree.deliveryMode)}</span></div>
    </div><img src="/images/skylent-approved-degree.webp" width="520" height="360" alt="Illustrative learner holding a backpack and headphones, from the approved design reference"/></div>
    <nav className="se-degree-nav" aria-label="Degree sections"><Link to={overviewAnchor}>Overview &amp; curriculum</Link><Link to="#ask">Admissions enquiry</Link><Link to="/education">All degree pathways</Link></nav>
  </div></section>
}
