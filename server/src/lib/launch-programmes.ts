import { foundingOfferForKey } from "./founding-offers.js"
import type { Programme } from "./programme-schema.js"

// Public slugs only. Self-paced LMS courses keep their own published prices and identities.
export const builderSprint = foundingOfferForKey("deployment")
const workshop = foundingOfferForKey("applied")
const specialisations = new Map([
  ["analytics-sql", "Data Analytics & SQL"],
  ["analytics-generative-ai", "Data Analytics with Generative AI"],
  ["full-stack-engineering", "Full Stack Engineering (React & Node)"],
  ["product-management-foundations", "Product Management Foundations"],
])

// Only these programmes use course batches. The two founding offers have separate event IDs.
export const programmeFees = new Map([
  ...Array.from(specialisations.keys(), slug => [slug, builderSprint.fee] as const),
  ["full-career-track", 11999] as const,
])

export function publicProgramme(item: Programme): Programme {
  if (item.course) return item
  const founding = item.slug === "weekend-workshop" ? workshop : item.slug === "builder-sprint" ? builderSprint : undefined
  const title = founding?.title ?? specialisations.get(item.slug) ?? item.title
  const fee_inr = founding?.fee ?? programmeFees.get(item.slug) ?? item.fee_inr
  return { ...item, title, fee_inr }
}
