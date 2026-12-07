import { useEffect } from "react"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { PageShell } from "../components/shared"
import { useDegreeCatalogue } from "../hooks/useDegreeCatalogue"
import { useSiteContent } from "../hooks/useSiteContent"
import { degreeLevelName, degreePath, deliveryModeFromParam, deliveryModeLabel, type Degree, type DegreeLevel } from "../lib/degrees"
import { EDUCATION_HASH_REDIRECTS } from "../lib/product-architecture"
import { DegreeArtwork } from "./education/ApprovedDegreeHero"
import "./EducationRepolish.css"

function DegreeCard({ degree }: { degree: Degree }) {
  return (
    <article className="edx-card">
      <Link to={degreePath(degree)} className="edx-card__image" tabIndex={-1} aria-hidden="true"><DegreeArtwork degree={degree} compact /></Link>
      <div className="edx-card__body">
        <div className="edx-card__labels"><span>{degreeLevelName(degree.level)}</span><span>{deliveryModeLabel(degree.deliveryMode)}</span></div>
        <h2><Link to={degreePath(degree)}>{degree.title}</Link></h2>
        {degree.description ? <p>{degree.description}</p> : <p>{degree.discipline}</p>}
        {degree.sample ? <span className="edx-card__planned">Proposed pathway</span> : degree.institution ? <p className="edx-card__institution">{degree.institution.name}</p> : null}
        {degree.skills?.length ? <ul className="edx-card__skills">{degree.skills.slice(0, 3).map(skill => <li key={skill}>{skill}</li>)}</ul> : null}
        <div className="edx-card__foot"><span>{degree.duration || degree.discipline}</span><Link to={degreePath(degree)}>View pathway <span aria-hidden="true">→</span></Link></div>
      </div>
    </article>
  )
}
export default function EducationPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const mode = deliveryModeFromParam(params.get("mode"))
  const level: DegreeLevel | null = params.get("level") === "ug" ? "UNDERGRADUATE" : params.get("level") === "pg" ? "POSTGRADUATE" : null
  const { degrees: all, settled, unavailable, reload } = useDegreeCatalogue()
  const { content } = useSiteContent()
  const copy = content.sections.degrees
  const degrees = all.filter(degree => (!mode || degree.deliveryMode === mode) && (!level || degree.level === level))

  useEffect(() => {
    const target = EDUCATION_HASH_REDIRECTS[location.hash.replace("#", "")]
    if (target) navigate(target, { replace: true })
  }, [location.hash, navigate])
  useEffect(() => { document.title = "Degree pathways · Skylent" }, [])

  const href = (key: "level" | "mode", value: string | null) => {
    const query = new URLSearchParams(params)
    if (value) query.set(key, value)
    else query.delete(key)
    return "/education" + (query.toString() ? "?" + query.toString() : "")
  }
  return (
    <PageShell aurora={false}>
      <div className="site-light edx">
        <section className="edx-hero" aria-labelledby="edx-title">
          <div className="edx-wrap">
            {copy.eyebrow ? <p className="edx-eyebrow">{copy.eyebrow}</p> : null}
            <h1 id="edx-title">{copy.title}</h1>
            {copy.description ? <p className="edx-lede">{copy.description}</p> : null}
            <nav className="edx-filters" aria-label="Filter degrees">
              <div role="group" aria-label="Degree level"><span>Level</span>
                {[{ label: "All", value: null, level: null }, { label: "Undergraduate", value: "ug", level: "UNDERGRADUATE" }, { label: "Postgraduate", value: "pg", level: "POSTGRADUATE" }].map(item => <Link key={item.label} to={href("level", item.value)} aria-current={level === item.level ? "true" : undefined}>{item.label}</Link>)}
              </div>
              <div role="group" aria-label="Delivery mode"><span>Study</span>
                {[{ label: "All", value: null, mode: null }, { label: "Online", value: "online", mode: "ONLINE" }, { label: "On campus", value: "campus", mode: "CAMPUS" }].map(item => <Link key={item.label} to={href("mode", item.value)} aria-current={mode === item.mode ? "true" : undefined}>{item.label}</Link>)}
              </div>
            </nav>
          </div>
        </section>
        <section className="edx-wrap edx-listing" id="degrees" aria-labelledby="edx-list-title">
          <div className="edx-listing__head"><h2 id="edx-list-title">Explore degree pathways</h2>{settled && !unavailable ? <p>{degrees.length} {degrees.length === 1 ? "pathway" : "pathways"}</p> : null}</div>
          {!settled ? <div role="status" aria-busy="true" aria-label="Loading degree pathways"><span className="edx-loading-label">Loading degree pathways…</span><div className="edx-cards" aria-hidden="true">{[0, 1, 2].map(index => <div className="edx-skeleton" key={index}><span /><div><i /><i /><i /></div></div>)}</div></div> : unavailable ? (
            <div className="edx-state" role="status"><h3>The catalogue could not be loaded.</h3><p>Please try again to see the latest published pathways.</p><button className="edx-button" type="button" onClick={reload}>Try again</button></div>
          ) : degrees.length ? <div className="edx-cards">{degrees.map(degree => <DegreeCard key={degree.slug} degree={degree} />)}</div> : (
            <div className="edx-state"><span className="edx-state__icon" aria-hidden="true">✧</span><h3>{all.length ? "No pathways match these filters." : "New degree pathways are being prepared."}</h3><p>{all.length ? "Choose another level or study mode to explore the catalogue." : "Published curriculum and admissions information will appear here when available."}</p><Link className="edx-button" to={all.length ? "/education" : "/contact"}>{all.length ? "Clear filters" : "Ask about degree pathways"} →</Link></div>
          )}
        </section>
      </div>
    </PageShell>
  )
}
