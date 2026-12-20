import type { Programme } from "../../../server/src/lib/programme-schema"
import { otherProgrammes } from "./course-detail-data"

export function categoryOf(item: Programme) {
  if (item.type === "career_track") return "Career Tracks"
  // Only the known PM records use Business as an alias. Future business subjects keep their category.
  if (item.category === "Business" && ["product-management", "product-management-foundations"].includes(item.slug)) return "Product"
  if (item.category === "Data") return "Data & AI"
  return item.category
}

export function modeOf(item: Programme) {
  return item.course?.mode ?? (item.type === "campus_bootcamp" ? "On campus" : "Live online")
}

// Rank possible enrolment routes, never imply that a route confirms availability.
// ProgrammeCard verifies the current price and batch before exposing checkout.
function priority(item: Programme) {
  if (item.checkoutBatch || (item.course && (!item.fee_inr || item.checkout_kind === "course"))) return 0
  return 1
}

export function orderProgrammes(items: Programme[]) {
  return [...items].sort((a, b) => priority(a) - priority(b))
}

export function groupSubjects(items: Programme[]) {
  const groups = new Map<string, Programme[]>()
  for (const item of otherProgrammes(items, "", items.length)) {
    if (item.tuition_slot === "workshop") continue
    const name = categoryOf(item)
    const group = groups.get(name) ?? []
    group.push(item)
    groups.set(name, group)
  }
  return Array.from(groups, ([name, rows]) => ({ name, rows: orderProgrammes(rows) }))
}
export type Subject = ReturnType<typeof groupSubjects>[number]

const interests = new Map([
  ["Data & AI", "Find patterns in data"],
  ["Product", "Decide what to build"],
  ["Full Stack", "Build a working app"],
  ["Career Tracks", "Prepare a project portfolio"],
  ["Marketing", "Plan a campaign"],
  ["Design", "Design an experience"],
  ["Finance", "Analyse a business"],
])
export function interestFor(subject: Subject) {
  return interests.get(subject.name) ?? subject.rows[0].capstone_project.title
}

export function catalogueHref(category?: string, mode?: string) {
  const params = new URLSearchParams()
  if (category) params.set("category", category)
  if (mode) params.set("mode", mode)
  return params.size ? "/programmes?" + params : "/programmes"
}
