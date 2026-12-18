import { Link, useParams } from "react-router-dom"
import { PortalShell, money } from "./founding/PublicCatalogue"
import { foundingOfferForKey } from "../../server/src/lib/founding-offers"
import { workshops } from "../data"
import "./Discovery.css"

const weekend = foundingOfferForKey("applied")

export default function WorkshopDetailPage() {
  const { slug } = useParams()
  const workshop = workshops.find((item) => item.slug === slug)

  return <PortalShell>
    <section className="pc-heading stone"><div className="portal-width">
      <Link className="pc-link" to="/workshop#topics">← Workshop topics</Link>
      <h1>{workshop?.title??"Topic unavailable"}</h1>
      {workshop&&<p>{workshop.category} · {workshop.mode} · {workshop.duration} · By request</p>}
    </div></section>
    {workshop&&<section className="discovery"><div className="portal-width portal-split">
      <div><h2>What your group will cover</h2><p>{workshop.desc}</p>
        <ul className="programme-outcomes">{workshop.whatYouGet.map(point=><li key={point}>{point}</li>)}</ul>
      </div>
      <div><p className="portal-label">Institutional enquiry</p>
        <h2>Request this topic</h2>
        <p>Share your cohort size and preferred dates. We’ll confirm availability and the fee with your institution.</p>
        <div className="portal-actions">
          <Link className="portal-button" to={"/contact?for=institution&topic="+encodeURIComponent(workshop.slug)}>Request dates and fee →</Link>
        </div>
        <Link className="pc-link" to="/sprint">Separate individual workshop · Retail SQL · {money(weekend.fee)} →</Link>
      </div>
    </div></section>}
  </PortalShell>
}
