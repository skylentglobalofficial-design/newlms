import { useState } from "react"
import { useCatalogCourse, useCatalogProgram } from "../../hooks/useCatalog"
import { usePublicOffer } from "../../hooks/usePublicOffer"
import { catalogueProgrammeIsOpen } from "../../lib/programme-catalogue"
import { catalogueDetailPath, programmeStudyDuration, type CatalogueSelection } from "../../lib/learner-discovery"
import { Link } from "react-router-dom"

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })

function useComparisonFacts(selection: CatalogueSelection, enabled: boolean) {
  const course = useCatalogCourse(enabled && selection.kind === "course" ? selection.slug : undefined, true)
  const programme = useCatalogProgram(enabled && selection.kind === "program" ? selection.slug : undefined, true)
  const isCourse = selection.kind === "course"
  const available = isCourse ? course.data?.enrollable === true && !course.offline :
    Boolean(programme.data && !programme.offline && catalogueProgrammeIsOpen(programme.data))
  const loading = isCourse ? course.loading : programme.loading
  const offer = usePublicOffer(selection.kind, selection.slug, enabled && available)
  return {
    title: course.data?.title || programme.data?.name || "",
    loading,
    duration: course.data?.duration || (programme.data && programmeStudyDuration(programme.data)) || "Not published",
    work: course.data?.outcomes[0] || course.data?.desc || programme.data?.desc || "Not published",
    price: offer.status === "open" ? offer.price : undefined,
    fee: offer.status === "open" ? money.format(offer.price) :
      offer.status === "loading" ? "Checking fee" : available ? "Fee unavailable" : "No open offer confirmed",
  }
}

export default function CatalogueComparison({ pair }: {
  pair: readonly [CatalogueSelection, CatalogueSelection]
}) {
  const [mode, setMode] = useState<"invite" | "work" | "time" | "fee" | "hidden">("invite")
  const showFacts = mode === "work" || mode === "time" || mode === "fee"
  const left = useComparisonFacts(pair[0], showFacts)
  const right = useComparisonFacts(pair[1], showFacts)
  if (mode === "hidden") return null

  const cheaper = left.price !== undefined && right.price !== undefined && left.price !== right.price
    ? (left.price < right.price ? left : right) : null

  return (
    <section className="catalogue-detail-panel__comparison" aria-label="SkyAI course comparison">
      {mode === "invite" ? (
        <>
          <strong>Want to compare these two courses?</strong>
          <div className="catalogue-detail-panel__compare-actions">
            <button type="button" onClick={() => setMode("work")}>Compare with SkyAI</button>
            <button type="button" onClick={() => setMode("hidden")}>Dismiss comparison</button>
          </div>
        </>
      ) : (
        <>
          <strong>What matters most to you?</strong>
          <div className="catalogue-detail-panel__compare-actions">
            <button type="button" aria-pressed={mode === "work"} onClick={() => setMode("work")}>Type of work</button>
            <button type="button" aria-pressed={mode === "time"} onClick={() => setMode("time")}>Time</button>
            <button type="button" aria-pressed={mode === "fee"} onClick={() => setMode("fee")}>Total fee</button>
            <button type="button" onClick={() => setMode("hidden")}>Close comparison</button>
          </div>
          {left.title && right.title ? (
            <>
              {mode === "fee" && cheaper && <p>{cheaper.title} has the lower currently published fee.</p>}
              {mode === "time" && <p>Compare the published durations. Weekly hours are available only if the course lists them.</p>}
              <dl>
                {[left, right].map((offer, index) => (
                  <div key={catalogueDetailPath(pair[index])}>
                    <dt><Link to={catalogueDetailPath(pair[index])}>{offer.title}</Link></dt>
                    <dd>{mode === "work" ? offer.work : mode === "time" ? offer.duration : offer.fee}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : <p role="status">{left.loading || right.loading ? "Checking the published course details…" : "The selected course details are unavailable."}</p>}
        </>
      )}
    </section>
  )
}
