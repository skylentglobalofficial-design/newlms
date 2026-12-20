import { useState } from "react"
import { useSiteContent } from "@/hooks/useSiteContent"
import { reviewRubric } from "@/config/review-rubric"

export type TeamMember = { id:string; name:string; role:string; bio?:string; image:{src:string;alt:string}|null; link?:{href:string}|null }

export function Profile({member}:{member:TeamMember}) {
  const [failed,setFailed]=useState("")
  const {name,role,image,bio,link}=member
  const linkedin=link?.href && /^https:\/\/(?:www\.)?linkedin\.com\/in\/[\w%-]+\/?$/i.test(link.href) ? link.href : null
  const initials=name.trim().split(/\s+/).slice(0,3).map(word=>word[0]).join("").toUpperCase()
  return <article>
    {image?.src && failed!==image.src
      ? <img className="team-avatar" src={image.src} alt={image.alt} width={80} height={80} onError={()=>setFailed(image.src)}/>
      : <span className="team-avatar" aria-hidden="true">{initials}</span>}
    {bio && name && <p className="portal-label">{role}</p>}
    <h3>{name}</h3>
    <p>{bio || role}</p>
    {linkedin && <a className="fl-text-link" href={linkedin} rel="noopener noreferrer" target="_blank">LinkedIn ↗</a>}
  </article>
}

// Use only named, explicitly published industry profiles. Generic advice cards are never people.
export function MentorRoster({workshop=false}:{workshop?:boolean}={}) {
  const {content, source, unavailable} = useSiteContent()
  const profiles = source === "published" && !unavailable && content.sections.mentors.visible
    ? content.mentors.cards.filter(card => (card.id.startsWith("industry-mentor-") || (workshop && card.id==="founder-tarini" && card.name.trim()==="Tarini Prasad Tripathy")) &&
        card.name.trim() && card.role.trim() && card.bio.trim())
    : []
  if (!profiles.length) return null
  return <section id="industry-mentors" className={"mentor-roster"+(workshop?" sprint-mentors":"")} aria-labelledby="mentor-roster-title">
    <div className={workshop?undefined:"portal-width"}>
      <h2 id="mentor-roster-title">Mentors &amp; Senior Reviewers</h2>
      <div className="team-profiles" aria-label="Mentor roster">
        {profiles.map(card=><Profile key={card.id} member={{...card,image:card.image??null}}/>)}
      </div>
    </div>
  </section>
}

export function ReviewStandards(){
  return <section className="mentor-roster" aria-labelledby="review-standards">
    <div className="portal-width">
      <p className="portal-label">How reviews &amp; mentorship work</p>
      <h2 id="review-standards">Industry reviewers &amp; mentor standards</h2>
      <div className="review-grid">
        <article>
          <h3>Project review checklist</h3>
          <ol>
            <li>Link the brief and describe your decision in the project write-up.</li>
            <li>Show how a reviewer can reproduce your result, with the expected output and an edge case.</li>
            <li>Respond to each review comment. Share the revised work with evidence and explain what changed.</li>
          </ol>
          <h3>Who can review</h3>
          <p>Applicants should show relevant industry work, a project they can walk through and a sample review with specific, actionable feedback.</p>
          <a className="fl-button" href="mailto:support@skylent.live?subject=Apply%20to%20Mentor">Apply to Mentor →</a>
        </article>
        <article>
          <h3>Capstone review rubric</h3>
          <dl>{reviewRubric.map(([label, detail]) =>
            <div key={label}><dt>{label}</dt><dd>{detail}</dd></div>
          )}</dl>
          <p>Use this as a guide. The criteria published with your assignment determine your grade.</p>
        </article>
      </div>
    </div>
  </section>
}
