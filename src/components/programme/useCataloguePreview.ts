import { useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { readCatalogueSelection, type CatalogueSelection } from "../../lib/learner-discovery"

/** A preview is a history entry: Back closes it, and a copied URL reopens it. */
export function useCataloguePreview() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const selection = readCatalogueSelection(params.get("preview"))
  function open(selection: CatalogueSelection) {
    const next = new URLSearchParams(params)
    next.set("preview", `${selection.kind}/${selection.slug}`)
    navigate({ search: `?${next}`, hash: location.hash }, { state: { ...location.state, cataloguePreview: true } })
  }
  function close() {
    if (location.state?.cataloguePreview) { navigate(-1); return }
    const next = new URLSearchParams(params)
    next.delete("preview")
    navigate({ search: next.size ? `?${next}` : "", hash: location.hash }, { replace: true })
  }
  return { selection, open, close }
}
