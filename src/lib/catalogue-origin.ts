// Accept only local catalogue routes when restoring a filtered result.
export function catalogueOrigin(state: unknown): string | null {
  if (!state || typeof state !== "object" || !("fromCatalogue" in state)) return null
  const from = state.fromCatalogue
  return typeof from === "string" && /^\/(courses|programmes|tracks|certifications)(?:[?#]|$)/.test(from) ? from.replace(/^\/courses(?=[?#]|$)/, "/programmes") : null
}
