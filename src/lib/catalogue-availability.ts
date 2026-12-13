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

/** Paid catalogue availability requires a confirmed catalogue and current offer quotes. */
export type CatalogueOfferStatus = "open" | "closed" | "loading" | "unavailable"

export function summarizeCatalogueAvailability<Row extends { open: boolean }>(
  rows: readonly Row[], confirmed: boolean, availability: string,
  getOfferStatus: (row: Row) => CatalogueOfferStatus,
) {
  const entries = rows.map(row => ({
    row,
    status: !confirmed ? "unavailable" as const : !row.open ? "closed" as const : getOfferStatus(row),
  }))
  const visible = entries.filter(({ status }) =>
    (availability !== "open" || status === "open") &&
    (availability !== "not-open" || status === "closed"),
  )
  return {
    filtered: visible.map(({ row }) => row),
    openCount: visible.filter(({ status }) => status === "open").length,
    checking: entries.some(({ status }) => status === "loading"),
    uncertain: entries.some(({ status }) => status === "unavailable"),
  }
}
