import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import type { Degree, DegreeSection } from "../../lib/degrees"
import { degreeLevelName, deliveryModeLabel } from "../../lib/degrees"
import { DegreeCrumb, ListingChips } from "./DegreeParts"
import "./DegreeContent.css"

export const DEGREE_SECTION_LABELS: Record<DegreeSection, string> = {
  overview: "Overview",
  curriculum: "Curriculum",
  outcomes: "Outcomes",
  admissions: "Admissions",
}
export function degreeSectionLabel(degree: Degree, section: DegreeSection) {
  return degree.content?.sectionTitles?.[section] || DEGREE_SECTION_LABELS[section]
}

/** The record supplies imagery. Unconfigured listings use a crisp, neutral academic graphic. */
export function DegreeArtwork({ degree, compact = false }: { degree: Degree; compact?: boolean }) {
  const asset = degree.heroAsset
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [asset?.src])
  return (
    <figure className={"dg-artwork" + (compact ? " dg-artwork--compact" : "")}>
      {asset && !failed ? (
        <>
          <img src={asset.src} alt={asset.alt} loading={compact ? "lazy" : "eager"} decoding="async" draggable={false} onError={() => setFailed(true)} />
          {asset.caption || asset.standIn ? <figcaption>{asset.standIn ? "Illustrative image" : ""}{asset.standIn && asset.caption ? " · " : ""}{asset.caption}</figcaption> : null}
        </>
      ) : (
        <div className="dg-academic-art" aria-label="Academic pathway illustration" role="img">
          <span className="dg-art-orbit dg-art-orbit--one" aria-hidden="true" />
          <span className="dg-art-orbit dg-art-orbit--two" aria-hidden="true" />
          <svg viewBox="0 0 240 180" fill="none" aria-hidden="true">
            <path d="M40 89C67 78 93 80 120 94C147 80 173 78 200 89V152C173 142 147 145 120 159C93 145 67 142 40 152V89Z" fill="white" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" />
            <path d="M120 94V159M56 108C75 104 93 107 106 113M56 124C75 120 93 123 106 129M134 113C149 107 166 104 184 108M134 129C149 123 166 120 184 124" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            <path d="M60 50L120 23L180 50L120 77L60 50Z" fill="var(--sk-public-art,#9e7be8)" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
            <path d="M86 64V80C103 92 137 92 154 80V64M180 50V82" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <circle cx="180" cy="88" r="6" fill="currentColor" />
          </svg>
          <span className="dg-art-label">{degree.discipline}</span>
        </div>
      )}
    </figure>
  )
}

export function ApprovedDegreeHero({ degree, overviewAnchor = "#overview" }: { degree: Degree; overviewAnchor?: string }) {
  const content = degree.content
  return (
    <section className="dg-ref-hero">
      <div className="dg-content-wrap">
        <DegreeCrumb mode={degree.deliveryMode} level={degree.level} />
        <div className="dg-ref-hero__grid">
          <div className="dg-ref-hero__copy">
            <div className="dg-chips"><ListingChips degree={degree} /></div>
            <h1>{degree.title}</h1>
            <p>{degree.description || (degree.sample
              ? "Explore this proposed pathway. Academic and admissions details will be published as they are confirmed."
              : "Explore the published curriculum, outcomes and admissions information for this degree.")}</p>
            <div className="dg-ref-actions">
              <a className="dg-ref-button dg-ref-button--primary" href="#ask">{content?.enquiryLabel || "Ask about this degree"} <span aria-hidden="true">→</span></a>
              {content?.brochureUrl
                ? <a className="dg-ref-button" href={content.brochureUrl} target="_blank" rel="noopener noreferrer">{content.brochureLabel || "View brochure"} <span aria-hidden="true">↗</span></a>
                : <a className="dg-ref-button" href="#curriculum">Explore curriculum <span aria-hidden="true">↓</span></a>}
            </div>
            <ul className="dg-ref-meta">
              <li>{degreeLevelName(degree.level)}</li><li>{deliveryModeLabel(degree.deliveryMode)}</li>
              {degree.duration ? <li>{degree.duration}</li> : null}
            </ul>
          </div>
          <DegreeArtwork degree={degree} />
        </div>
        <nav className="dg-ref-nav" aria-label="Degree sections">
          <a href={overviewAnchor}>{degreeSectionLabel(degree, "overview")}</a>
          <a href="#curriculum">{degreeSectionLabel(degree, "curriculum")}</a>
          <a href="#outcomes">{degreeSectionLabel(degree, "outcomes")}</a>
          <a href="#admissions">{degreeSectionLabel(degree, "admissions")}</a>
          <Link to="/education">All degrees <span aria-hidden="true">↗</span></Link>
        </nav>
      </div>
    </section>
  )
}
