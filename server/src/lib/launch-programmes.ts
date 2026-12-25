import { foundingOfferForKey } from "./founding-offers.js"
import { programmePreviewText } from "./portal-info.js"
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

// Two pairs share a subject but not a format. Say which is which wherever a title is shown.
const formatTitles = new Map([
  ["analytics-sql", "Data Analytics & SQL · Live Cohort"],
  ["data-analytics", "Data Analytics · Self-Paced"],
  ["product-management-foundations", "Product Management Foundations · Live Cohort"],
  ["product-management", "Product Management · Self-Paced"],
])

// Only these programmes use course batches. The two founding offers have separate event IDs.
export const programmeFees = new Map([
  ...Array.from(specialisations.keys(), slug => [slug, builderSprint.fee] as const),
  ["full-career-track", 11999] as const,
])

function foundingForSlug(slug:string) {
  return slug === "weekend-workshop" ? workshop : slug === "builder-sprint" ? builderSprint : undefined
}

export function programmeTitle(item:Pick<Programme,"slug"|"title"> & {course?:unknown}) {
  const labelled = formatTitles.get(item.slug)
  if (labelled) return labelled
  if (item.course) return item.title
  return foundingForSlug(item.slug)?.title ?? specialisations.get(item.slug) ?? item.title
}

// The public HTML renderer only needs the same four display fields as the catalogue.
export function publicProgramme<T extends Pick<Programme, "slug" | "title" | "short_summary" | "fee_inr"> & {course?: unknown}>(item: T) {
  const title = programmePreviewText(programmeTitle(item))
  const short_summary = programmePreviewText(item.short_summary)
  if (item.course) return { ...item, title, short_summary }
  const founding = foundingForSlug(item.slug)
  const fee_inr = founding?.fee ?? programmeFees.get(item.slug) ?? item.fee_inr
  return { ...item, title, short_summary, fee_inr }
}
