/** Server-quoted cash ladder. Client amounts are never authoritative. */
export const WORKSHOP_FEE_INR = 499
export const CAMPUS_PACK_FEE_INR = 999
export const BUILDER_SPRINT_FEE_INR = 4999
export const CAREER_TRACK_FEE_INR = 11999
export const CAMPUS_PACK_CREDIT_INR = 999
export const BUILDER_SPRINT_NET_AFTER_PACK_INR = BUILDER_SPRINT_FEE_INR - CAMPUS_PACK_CREDIT_INR

export const CAMPUS_PACK_SLUG = "campus-career-pack"
export const CAMPUS_PACK_TITLE = "Skylent Career Pack"
export const WORKSHOP_CHECKOUT_PATH = "/checkout?kind=workshop&slug=founding-applied-work-sprint"
export const WORKSHOP_BATCH_DATE = "2027-01-03"
export const WORKSHOP_SEAT_LIMIT = 15
export const WORKSHOP_BATCH_LABEL = "3–4 Jan 2027 · Sat–Sun · ₹499 · 15 Seats Open"

export const CAMPUS_PACK_OFFER = {
  slug: CAMPUS_PACK_SLUG,
  title: CAMPUS_PACK_TITLE,
  fee: CAMPUS_PACK_FEE_INR,
  description: "1:1 Resume + LinkedIn + Mock + Mini-Project",
} as const

export function isCampusPackSlug(slug: string): boolean {
  return slug === CAMPUS_PACK_SLUG
}

export function payuCaptured(body: Record<string, string>): boolean {
  if ((body.status ?? "").toLowerCase() !== "success") return false
  const mapped = (body.unmappedstatus ?? body.unmappedStatus ?? "").trim().toLowerCase()
  return !mapped || mapped === "captured"
}
