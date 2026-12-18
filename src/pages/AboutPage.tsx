import { Link } from "react-router-dom"
import { CONTACT } from "@/components/CareerPublicChrome"
import { reviewRubric } from "@/config/review-rubric"
import { useSiteContent } from "@/hooks/useSiteContent"
import { MentorRoster, Profile, type TeamMember } from "./founding/MentorRoster"
import { PortalShell } from "./founding/PublicCatalogue"
import "./founding/Pathways.css"

const founder:TeamMember = {
  id:"founder-tarini", name:"Tarini Prasad Tripathy", role:"Founder & Managing Director", image:null,
  bio:"Tarini leads Skylent’s work with learners and colleges. His focus is helping students turn classroom learning into projects they can build, test and explain.",
}

export default function AboutPage(){
  const {content,source,unavailable}=useSiteContent()
  const cards=source==="published" && !unavailable && content.sections.mentors.visible ? content.mentors.cards : []
  const portrait=source==="published"&&!unavailable?content.mentors.founderPhoto:undefined
  const profile=cards.find(card=>card.id===founder.id && card.name.trim()===founder.name)
  const coFounder=cards.find(card=>card.id==="co-founder" && card.name.trim() && card.role.trim() && card.bio.trim() && card.image?.src)
  return <PortalShell>
    <section className="stone about-intro"><div className="portal-width portal-split">
      <div>
        <p className="portal-label">Bhubaneswar · India</p>
        <h1>About Skylent</h1>
        <p>{CONTACT.company} helps students and working professionals turn what they learn into projects they can test, share and explain.</p>
        <p>We work with colleges to bring the same hands-on approach into the classroom, from the first SQL query to a reviewed project.</p>
        <div className="portal-actions">
          <Link className="portal-button" to="/programmes">Explore programmes →</Link>
          <Link className="portal-button secondary" to="/colleges">For colleges →</Link>
        </div>
      </div>
      <div className="team-profiles leadership" aria-label="Leadership">
        <Profile member={{...founder,image:portrait??profile?.image??null,bio:profile?.bio.trim()||founder.bio,link:profile?.link}}/>
        {coFounder && <Profile member={{...coFounder,image:coFounder.image??null}}/>}
        <address><strong>Headquarters</strong>{CONTACT.address}</address>
      </div>
    </div></section>
    <section><div className="portal-width portal-split about-method">
      <div>
        <p className="portal-label">Our method</p><h2>How Skylent teaches</h2>
        <h3>Practise in the browser</h3><p>Open SkyLab and run a query on a practice dataset. Check what happens to your sales total when you exclude returned orders.</p>
        <h3>Get a senior engineer’s review</h3><p>Submit a pull request with your code, test results and a short explanation. Use the feedback to improve the project and show what changed.</p>
        <Link className="fl-text-link" to="/labs/sql-practice">Try the SQL lab →</Link>
      </div>
      <div className="rubric-panel">
        <h3>Capstone Review Rubric</h3>
        <p>Five criteria guide the review. Each assignment lists its specific requirements.</p>
        <dl>{reviewRubric.map(([label,description])=><div key={label}><dt>{label}</dt><dd>{description}</dd></div>)}</dl>
      </div>
    </div></section>
    <MentorRoster/>
  </PortalShell>
}
