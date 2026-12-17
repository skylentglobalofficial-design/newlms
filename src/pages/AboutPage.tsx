import { MentorRoster, Profile, type TeamMember } from "./founding/MentorRoster"
import { Link } from "react-router-dom"
import { useSiteContent } from "@/hooks/useSiteContent"
import { PortalShell } from "./founding/PublicCatalogue"

// The corresponding published mentor cards can supply profiles without a code release.
// Leave unconfirmed fields empty rather than attributing them to a real person.
const team:TeamMember[] = [
  {
    id:"founder-tarini", name:"Tarini Prasad Tripathy", role:"Founder & Managing Director", image:null,
    bio:"Tarini leads Skylent’s work with learners and colleges. His focus is helping students turn classroom learning into projects they can build, test and explain.",
  },
]

export default function AboutPage(){
  const {content,source,unavailable}=useSiteContent()
  const cards=source==="published"&&!unavailable ? content.mentors.cards : []
  const coFounder=content.sections.mentors.visible&&cards.find(card=>
    card.id==="co-founder"&&card.name.trim()&&card.role.trim()&&card.bio.trim()&&card.image?.src)
  return <PortalShell>
    <section className="pc-heading stone"><div className="portal-width">
      <p className="portal-label">Skylent Global</p>
      <h1>Our <em>Team</em></h1>
      <p>We help learners write their first queries, review code with engineers and present their work to employers.</p>
    </div></section>
    <section aria-label="Leadership"><div className="portal-width">
      <h2>Leadership</h2>
      <div className="team-profiles leadership">
        {team.map(person=>{
          const profile=cards.find(card=>card.id===person.id && card.name.trim() && card.name===person.name)
          return <Profile key={person.id} member={profile?{
            ...person,
            image:profile.image??person.image,bio:profile.bio.trim()||person.bio,
          }:person}/>
        })}
        {coFounder&&<Profile member={{...coFounder,image:coFounder.image??null}}/>}
      </div>
      <div className="pc-browse"><Link to="/#programmes">Explore programmes →</Link><Link to="/colleges">College partnerships →</Link></div>
    </div></section>
    <MentorRoster/>
  </PortalShell>
}
