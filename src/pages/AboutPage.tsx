import { useState } from "react"
import { Link } from "react-router-dom"
import { useSiteContent } from "@/hooks/useSiteContent"
import { PortalShell } from "./founding/PublicCatalogue"

type TeamMember = { id:string; name:string; role:string; bio:string; image:{src:string;alt:string}|null }

// The corresponding published mentor cards can supply profiles without a code release.
// Leave unconfirmed fields empty rather than attributing them to a real person.
const team:TeamMember[] = [
  {
    id:"founder-tarini", name:"Tarini Prasad Tripathy", role:"Founder & Managing Director", image:null,
    bio:"Tarini leads Skylent’s work with learners and colleges. His focus is helping students turn classroom learning into projects they can build, test and explain.",
  },
  { id:"co-founder", name:"", role:"Co-Founder", image:null, bio:"" },
]

function Profile({member}:{member:TeamMember}) {
  const [failed,setFailed]=useState("")
  const {name,role,image,bio}=member
  const initials=name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join("")
  return <article>
    {image?.src && failed!==image.src
      ? <img className="team-avatar" src={image.src} alt={image.alt} width={80} height={80} onError={()=>setFailed(image.src)}/>
      : <span className="team-avatar" aria-hidden="true">{initials||<svg viewBox="0 0 24 24" width="36" height="36" stroke="currentColor" strokeWidth="1.5" fill="none"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>}</span>}
    {name&&<p className="portal-label">{role}</p>}
    <h2>{name||role}</h2>
    <p>{bio||"Profile coming soon."}</p>
  </article>
}

export default function AboutPage(){
  const {content,source,unavailable}=useSiteContent()
  const cards=source==="published"&&!unavailable ? content.mentors.cards : []
  return <PortalShell>
    <section className="pc-heading stone"><div className="portal-width">
      <p className="portal-label">Skylent Global</p>
      <h1>Our <em>Team</em></h1>
      <p>We help learners write their first queries, review code with engineers and present their work to employers.</p>
    </div></section>
    <section aria-label="Leadership"><div className="portal-width">
      <div className="team-profiles">
        {team.map(person=>{
          const profile=cards.find(card=>card.id===person.id && card.name.trim() && (!person.name||card.name===person.name))
          return <Profile key={person.id} member={profile?{
            ...person,name:profile.name,role:profile.role.trim()||person.role,
            image:profile.image??person.image,bio:profile.bio.trim()||person.bio,
          }:person}/>
        })}
      </div>
      <div className="pc-browse"><Link to="/#programmes">Explore programmes →</Link><Link to="/colleges">College partnerships →</Link></div>
    </div></section>
  </PortalShell>
}
