import { useState } from "react"
import { Link } from "react-router-dom"
import type { useDegreeCatalogue } from "../../hooks/useDegreeCatalogue"
import { useSiteContent } from "../../hooks/useSiteContent"
import { degreeLevelName, degreePath, deliveryModeLabel, type DegreeLevel } from "../../lib/degrees"
import { homepageDegreeState } from "../../lib/homepage-degrees"
import CourseArrow from "../../components/programme/CourseArrow"
import "./HomepageDegrees.css"

function DegreeArtwork() {
  return <svg viewBox="0 0 360 164" fill="none" aria-hidden="true" focusable="false">
    <rect x="96" y="29" width="168" height="112" rx="14" fill="white" fillOpacity=".88" />
    <path d="m133 69 47-23 47 23-47 24-47-24Z" fill="var(--sk-public-art,#d9c7fa)" stroke="var(--sk-public-brand,#8a56d9)" strokeWidth="3" strokeLinejoin="round" />
    <path d="M151 80v21c19 14 39 14 58 0V80m18-11v31" stroke="var(--sk-public-brand,#8a56d9)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M144 125h72" stroke="var(--sk-public-art,#d9c7fa)" strokeWidth="6" strokeLinecap="round" />
    <circle cx="268" cy="38" r="19" fill="var(--sk-public-brand,#a477e5)" />
    <path d="m259 38 6 6 12-13" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

export default function HomepageDegrees({ degrees, settled, unavailable }: ReturnType<typeof useDegreeCatalogue>) {
  const { content } = useSiteContent()
  const copy = content.sections.degrees
  const [preferredLevel, setPreferredLevel] = useState<DegreeLevel>("UNDERGRADUATE")
  const state = homepageDegreeState(degrees, settled, unavailable, preferredLevel)

  if (state.phase === "hidden") return null
  if (state.phase === "loading") return <section className="se-section se-wash hp-degrees hp-degrees--loading" aria-label="Degree pathways" aria-busy="true">
    <div className="se-wrap" role="status"><span className="se-sr">Loading degree pathways…</span><div className="hp-degree-grid" aria-hidden="true">{[0, 1, 2].map(index => <div className="hp-degree-skeleton" key={index}><span className="hp-degree-skeleton__cover"/><div><i/><i/><i/></div></div>)}</div></div>
  </section>

  return <section id="degrees" className="se-section se-wash hp-degrees" aria-labelledby="hp-degree-heading"><div className="se-wrap">
    <header className="se-heading"><div><p className="se-eyebrow">{copy.eyebrow}</p><h2 id="hp-degree-heading">{copy.title}</h2><p>{copy.description}</p></div>
      <div className="hp-degree-actions">{state.levels.length > 1 && <div className="se-segments" role="group" aria-label="Degree level">{state.levels.map(level => <button type="button" key={level} aria-pressed={state.selectedLevel === level} onClick={() => setPreferredLevel(level)}>{degreeLevelName(level)}</button>)}</div>}<Link className="hp-degree-browse" to="/education">Explore all degrees <CourseArrow /></Link></div>
    </header>
    <div className="hp-degree-grid">{state.items.map(degree => <Link className="hp-degree-card" key={degree.slug} to={degreePath(degree)}>
      <div className="hp-degree-art">{degree.heroAsset ? <img src={degree.heroAsset.src} alt={degree.heroAsset.alt} loading="lazy" draggable={false}/> : <DegreeArtwork/>}<span className="hp-degree-level">{degreeLevelName(degree.level)}</span></div>
      <div className="hp-degree-body"><p className="hp-degree-institution">{degree.institution?.name || degree.discipline}</p><h3>{degree.title}</h3>{degree.description && <p className="hp-degree-description">{degree.description}</p>}
        <ul className="hp-degree-facts" aria-label="Degree facts">{degree.duration && <li>{degree.duration}</li>}<li>{deliveryModeLabel(degree.deliveryMode)}</li></ul>
        <span className="hp-degree-footer">Explore degree pathway <span><CourseArrow direction="up-right" /></span></span>
      </div>
    </Link>)}</div>
  </div></section>
}
