import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { useSiteContent } from "@/hooks/useSiteContent"
import { STAGES, type StageIndex } from "./journey-data"
import { useJourneyLink } from "./JourneyContext"
import { initialJourney } from "./HeroV4"

const STAGE_LINES = [
  "Read a short brief from a real-world scenario and decide what matters.",
  "Make the change in SkyLab and watch the numbers respond.",
  "A mentor reviews your work and you revise it.",
  "Turn the project into a case study and a resume line.",
  "Practise explaining your decisions the way interviewers ask.",
]

const REVIEW_STAGES = ["Reviews your Brief.", "Reviews your Build.", "Reviews your Review.", "Reviews your Portfolio.", "Reviews your Interview."]

export function ProofStripV4({ partners }: { partners?: string[] }) {
  const { content, source, unavailable } = useSiteContent()
  const published = source === "published" && !unavailable
  const logos = published ? content.companyLogos.entries : []
  const campuses = partners?.filter(Boolean) ?? []
  return <section id="proof" className="v4-proof" aria-label="Proof">
    <div className={"portal-width v4-proof-row" + (logos.length ? "" : " is-pair")}>
      {logos.length > 0 && <div className="v4-proof-group">
        <p className="portal-label">Mentor companies</p>
        <ul className="v4-logo-row">{logos.map(logo => <li key={logo.id}>{logo.src ? <img src={logo.src} alt={logo.name} height={28}/> : logo.name}</li>)}</ul>
      </div>}
      <div className="v4-proof-group">
        <p className="portal-label">Campus partners</p>
        <p>{campuses.length ? campuses.join(" · ") : "SSU and JKU"}</p>
      </div>
      <div className="v4-proof-group">
        <p className="portal-label">Outcome</p>
        <p><strong>1,000+</strong> live student tech demos across SSU and JKU, Jan–Apr 2026</p>
      </div>
    </div>
  </section>
}

export function HowItWorksV4() {
  const { openWorkspace } = useJourneyLink()
  return <section id="how-it-works" className="v4-band" aria-labelledby="five-stages-title">
    <div className="portal-width">
      <p className="portal-label">How it works</p>
      <h2 id="five-stages-title">Five stages, <em>one project.</em></h2>
      <ol className="v4-stage-cards">
        {STAGES.map((name, i) => <li key={name}>
          <span className="v4-step">{String(i + 1).padStart(2, "0")}</span>
          <h3>{name}</h3>
          <p>{STAGE_LINES[i]}</p>
          <button type="button" className="v4-open" onClick={() => openWorkspace(initialJourney(), i as StageIndex)}>
            Try this stage <span aria-hidden="true">→</span>
          </button>
        </li>)}
      </ol>
    </div>
  </section>
}

export function MentorsV4() {
  const { content, source, unavailable } = useSiteContent()
  const published = source === "published" && !unavailable
  const cards = published ? content.mentors.cards : []
  const mentors = content.sections.mentors.visible
    ? cards.filter(card => card.id.startsWith("industry-mentor-") && card.image && card.role.trim() && card.bio.trim()).slice(0, 6)
    : []
  if (!mentors.length) return null
  return <section id="mentors" className="v4-band" aria-labelledby="mentors-title">
    <div className="portal-width">
      <p className="portal-label">Mentors</p>
      <h2 id="mentors-title">People who <em>review the work.</em></h2>
      <div className="v4-mentors">{mentors.map((mentor, i) => <article key={mentor.id}>
        {mentor.image && <img src={mentor.image.src} alt={mentor.image.alt} width={88} height={88} loading="lazy"/>}
        <h3>{mentor.name}</h3>
        <p className="v4-mentor-role">{mentor.role}</p>
        <p>{REVIEW_STAGES[i % REVIEW_STAGES.length]}</p>
        <p>{mentor.bio}</p>
      </article>)}</div>
    </div>
  </section>
}

export function OutcomesV4() {
  const { content, source, unavailable } = useSiteContent()
  const published = source === "published" && !unavailable
  const stories = published ? content.testimonials.entries.filter(entry => entry.published && entry.consentConfirmed) : []
  return <section id="outcomes" className="v4-band stone" aria-labelledby="outcomes-title">
    <div className="portal-width">
      <p className="portal-label">Outcomes</p>
      <h2 id="outcomes-title">What learners <em>take with them.</em></h2>
      <p className="v4-outcome-figure"><strong>1,000+</strong> live student tech demos delivered across SSU and JKU, January–April 2026. Source: Skylent campus delivery record.</p>
      {stories.length > 0 && <div className="v4-quotes">{stories.map(story => <blockquote key={story.id}>
        <p>{story.quote}</p>
        <footer>{story.name}{story.course ? ` · ${story.course}` : ""}</footer>
      </blockquote>)}</div>}
    </div>
  </section>
}

export function FinalCtaV4() {
  const { openWorkspace } = useJourneyLink()
  return <section id="start" className="v4-final" aria-labelledby="start-title">
    <div className="portal-width">
      <h2 id="start-title">Start with one project.</h2>
      <p>No sign-in needed. Do the brief, and see what a mentor would say.</p>
      <div className="portal-actions">
        <button type="button" className="portal-button" onClick={() => openWorkspace(initialJourney(), 0)}>Try a project</button>
        <Link className="portal-button secondary" to="/#programmes">See programmes</Link>
      </div>
    </div>
  </section>
}

export function MobileTryBar() {
  const { openWorkspace } = useJourneyLink()
  const [heroAway, setHeroAway] = useState(false)
  const [labVisible, setLabVisible] = useState(false)
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return
    let lab: HTMLElement | null = null
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target.id === "hero") setHeroAway(!entry.isIntersecting)
        if (entry.target.id === "try-a-project") setLabVisible(entry.isIntersecting)
      }
    }, { threshold: 0.15 })
    const hero = document.getElementById("hero")
    if (hero) observer.observe(hero)
    const attachLab = () => {
      const next = document.getElementById("try-a-project")
      if (next === lab) return
      if (lab) observer.unobserve(lab)
      lab = next
      if (lab) observer.observe(lab)
      else setLabVisible(false)
    }
    attachLab()
    const mutations = new MutationObserver(attachLab)
    mutations.observe(document.body, { childList: true, subtree: true })
    return () => { observer.disconnect(); mutations.disconnect() }
  }, [])
  if (!heroAway || labVisible) return null
  return <div className="v4-mobile-bar">
    <button type="button" className="portal-button v4-try" onClick={() => openWorkspace(initialJourney(), 0)}>Try a project</button>
  </div>
}

