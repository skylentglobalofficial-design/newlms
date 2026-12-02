/** How a public programme list may describe enrolment. */
export const AVAILABILITY_UNKNOWN = "Availability could not be confirmed. Try again shortly."

export type HomeCataloguePhase = "loading" | "confirmed" | "unknown"

/** Loading wins: `useCatalogPrograms` only sets offline after the request has finished. */
export function homeCataloguePhase(loading: boolean, offline: boolean): HomeCataloguePhase {
  if (loading) return "loading"
  return offline ? "unknown" : "confirmed"
}

export type PublicCatalogueState = "open" | "closed" | "unknown"

export function publicCatalogueState(confirmed: boolean, open: boolean): PublicCatalogueState {
  if (!confirmed) return "unknown"
  return open ? "open" : "closed"
}

export function publicCatalogueStatus(state: PublicCatalogueState): string {
  if (state === "open") return "Open for enrolment"
  if (state === "closed") return "Not open yet"
  return AVAILABILITY_UNKNOWN
}
