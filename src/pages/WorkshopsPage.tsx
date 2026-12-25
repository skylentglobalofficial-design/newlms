import { useState } from "react"
import { Link } from "react-router-dom"
import { PortalShell, money } from "./founding/PublicCatalogue"
import { foundingOfferForKey } from "../../server/src/lib/founding-offers"
import { workshops } from "../data"
import "./Discovery.css"

const weekend = foundingOfferForKey("applied")

export default function WorkshopsPage() {
  const [category, setCategory] = useState("All")
  const [mode, setMode] = useState("Any mode")

  const categories = [
    "All",
    ...Array.from(new Set(workshops.map((workshop) => workshop.category))),
  ]
  const modes = ["Any mode", ...new Set(workshops.map(item=>item.mode))]

  const filtered = workshops.filter((workshop) => {
    const matchCat = category === "All" || workshop.category === category
    const matchMode = mode === "Any mode" || workshop.mode.includes(mode)
    return matchCat && matchMode
  })

  return <PortalShell>
    <section className="cat-hero discovery"><div className="portal-width sky-on-navy">
      <p className="portal-label">For individuals · Retail SQL</p>
      <h1>{weekend.title}</h1>
      <p>Audit retail sales and build a mini-app. Check dates and availability before requesting a place.</p>
      <Link className="portal-button" to="/sprint">View workshop · {money(weekend.fee)} →</Link>
    </div></section>
    <section className="discovery" id="topics"><div className="portal-width">
      <p className="portal-label">For institutions · By request</p>
      <h2>Workshop topics</h2>
      <p>Choose a topic for your group. Dates and fees are arranged separately with your institution.</p>
      <div className="portal-actions">
        <label className="discovery-filter">Category<select value={category} onChange={e=>setCategory(e.target.value)}>
          {categories.map(value=><option key={value}>{value}</option>)}
        </select></label>
        <label className="discovery-filter">Delivery mode<select value={mode} onChange={e=>setMode(e.target.value)}>
          {modes.map(value=><option key={value}>{value}</option>)}
        </select></label>
      </div>
      <div className="discovery-grid">{filtered.map(item=><article key={item.slug}>
        <p className="portal-label">{item.mode} · {item.duration} · Date not set</p>
        <h3>{item.title}</h3><p>{item.desc}</p>
        <Link className="pc-link" to={"/workshops/"+item.slug}>View topic and request dates →</Link>
      </article>)}</div>
      {!filtered.length&&<p role="status">No topics match. <button className="pc-link" onClick={()=>{setCategory("All");setMode("Any mode")}}>Clear filters</button></p>}
      <Link className="fl-text-link" to="/events">See scheduled events →</Link>
    </div></section>
  </PortalShell>
}
