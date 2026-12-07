/**
 * Degree detail route.
 *
 *   /education/online/:slug   → <DegreeDetailPage mode="ONLINE" />
 *   /education/campus/:slug   → <DegreeDetailPage mode="CAMPUS" />
 *   /education/degrees/:slug  → <DegreeDetailPage />   (legacy address: redirects to the mode route)
 *
 * The delivery mode in the address is only a locator. The record decides which view renders:
 * a degree opened under the wrong mode is redirected to its own route, never re-skinned.
 * Each view brings the public shell with it (DegreeShell → PageShell).
 */
import { Navigate, useParams } from "react-router-dom"
import { useDegreeBySlug } from "../../hooks/useDegreeCatalogue"
import { degreePath, type DeliveryMode } from "../../lib/degrees"
import CampusDegreeView from "./CampusDegreeView"
import { DegreeNotFound, DegreeShell } from "./DegreeParts"
import OnlineDegreeView from "./OnlineDegreeView"

export default function DegreeDetailPage({ mode }: { mode?: DeliveryMode }) {
  const { slug } = useParams()
  const { degree, settled, unavailable, reload } = useDegreeBySlug(slug)

  if (!degree && !settled) {
    return (
      <DegreeShell>
        <div className="dg-public-loading" role="status" aria-busy="true" aria-label="Loading this degree"><p>Loading this degree…</p><div aria-hidden="true"><span /><span /><span /></div></div>
      </DegreeShell>
    )
  }
  if (!degree && unavailable) {
    return (
      <DegreeShell>
        <div className="dg-public-loading" role="status"><h1>This degree could not be loaded.</h1><p>Please try again to see the latest published details.</p><button type="button" className="sk-btn sk-btn-primary" onClick={reload}>Try again</button></div>
      </DegreeShell>
    )
  }
  if (!degree) return <DegreeNotFound />
  if (degree.deliveryMode !== mode) return <Navigate to={degreePath(degree)} replace />

  return degree.deliveryMode === "ONLINE" ? <OnlineDegreeView degree={degree} /> : <CampusDegreeView degree={degree} />
}
