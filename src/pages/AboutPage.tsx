import { Link } from "react-router-dom"
import { CONTACT } from "@/components/CareerPublicChrome"
import { reviewRubric } from "@/config/review-rubric"
import { useSiteContent } from "@/hooks/useSiteContent"
import { MentorRoster, Profile } from "./founding/MentorRoster"
import { ProgrammeIcon } from "./founding/ProgrammeIcon"
import { PortalShell } from "./founding/PublicCatalogue"
import "./founding/Pathways.css"

const leadership = [
  { id: "founder-tarini", name: "Tarini Prasad Tripathy", role: "Founder & Managing Director" },
  { id: "co-founder", name: "Durga Prasad Tripathy", role: "Co-Founder & Director" },
]

export default function AboutPage() {
  const { content, source, unavailable } = useSiteContent()
  const published = source === "published" && !unavailable
  const cards = published && content.sections.mentors.visible ? content.mentors.cards : []
  return <PortalShell>
    <section className="about-intro stone">
      <div className="portal-width about-grid">
        <div>
          <p className="portal-label">Our mission</p>
          <h1>About Skylent</h1>
          <p>We help learners turn a lesson into work they can show and explain.</p>
          <p>A video can show you how to write a query. In <Link to="/skylab">SkyLab</Link>, you run it yourself, check how returns affect sales and explain the numbers. You can then use feedback to improve the project and share it on GitHub.</p>
          <details className="rubric-panel">
            <summary>How we review a capstone</summary>
            <dl>{reviewRubric.map(([label, description]) =>
              <div key={label}><dt>{label}</dt><dd>{description}</dd></div>
            )}</dl>
          </details>
        </div>
        <nav className="about-portals" aria-label="Skylent portals">
          <Link to="/programmes">
            <ProgrammeIcon name="workspace"/>
            <span><strong>For Individuals</strong>Compare workshops, live sprints and self-paced programmes by the project you want to build.</span>
            <span aria-hidden="true">→</span>
          </Link>
          <Link to="/colleges">
            <ProgrammeIcon name="campus"/>
            <span><strong>For Colleges &amp; Universities</strong>Plan an on-campus bootcamp and see how departments can track student work.</span>
            <span aria-hidden="true">→</span>
          </Link>
        </nav>
      </div>
    </section>
    <section className="about-company">
      <div className="portal-width">
        <div className="about-grid">
          <div>
            <h2>Leadership</h2>
            <div className="team-profiles leadership">
              {leadership.map(person => {
                const card = cards.find(c => c.id === person.id && c.name.trim() === person.name)
                const portrait = published && person.id === "founder-tarini" ? content.mentors.founderPhoto : null
                return <Profile key={person.id} member={{ ...person, image: portrait ?? card?.image ?? null, link: card?.link }}/>
              })}
            </div>
          </div>
          <div>
            <h2>Company &amp; contact</h2>
            <address>
              <strong>{CONTACT.company}</strong>
              <span>{CONTACT.address}</span>
              <a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a>
              <a href={"tel:+91"+CONTACT.phone}>+91 {CONTACT.phone}</a>
            </address>
          </div>
        </div>
        <div className="portal-actions">
          <Link className="portal-button" to="/programmes">Explore Programmes →</Link>
          <Link className="portal-button secondary" to="/colleges">Campus Partnerships →</Link>
        </div>
      </div>
    </section>
    <MentorRoster/>
  </PortalShell>
}
