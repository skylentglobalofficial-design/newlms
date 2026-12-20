import type { Programme } from "../../../server/src/lib/programme-schema"

type NodeLike = { nodeType: string }

export const money = (amount: number) => "₹" + amount.toLocaleString("en-IN")
export const programmeHref = (item: Pick<Programme, "slug">) => "/programmes/" + item.slug
export const squash = (value: string) => value.replace(/\s+/g, " ").trim()

/** Case-insensitive, whitespace-insensitive de-duplication that keeps the first wording. */
export function dedupeText(items: readonly string[]): string[] {
  const seen = new Set<string>()
  return items.flatMap(item => {
    const text = squash(item)
    const key = text.toLowerCase()
    if (!text || seen.has(key)) return []
    seen.add(key)
    return [text]
  })
}

/** First sentence of a summary, shortened at a word boundary. */
export function oneLine(text: string, max = 150): string {
  const clean = squash(text)
  const sentence = clean.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? clean
  if (sentence.length <= max) return sentence
  return sentence.slice(0, max).replace(/\s+\S*$/, "") + "…"
}

const LESSON_TYPES = new Set(["VIDEO", "NOTES", "LESSON"])
const TASK_TYPES = new Set(["ASSIGNMENT", "PROJECT"])

export type NodeCounts = { lessons: number; quizzes: number; tasks: number }

export function countNodes(nodes: readonly NodeLike[]): NodeCounts {
  const counts = { lessons: 0, quizzes: 0, tasks: 0 }
  for (const { nodeType } of nodes) {
    const type = nodeType.toUpperCase()
    if (LESSON_TYPES.has(type)) counts.lessons++
    else if (type === "QUIZ") counts.quizzes++
    else if (TASK_TYPES.has(type)) counts.tasks++
  }
  return counts
}

const plural = (count: number, one: string, many = one + "s") => count + " " + (count === 1 ? one : many)

/** "3 lessons · 1 quiz": zero and unknown counts are left out. */
export function describeCounts(counts: NodeCounts): string {
  return [
    counts.lessons && plural(counts.lessons, "lesson"),
    counts.quizzes && plural(counts.quizzes, "quiz", "quizzes"),
    counts.tasks && plural(counts.tasks, "assignment"),
  ].filter(Boolean).join(" · ")
}

const NOT_PUBLIC = /^(?:xyz|zzz|test|demo)$|qa[\s-]*demo/i

/** Published, public individual programmes other than the one being viewed. */
export function otherProgrammes(items: readonly Programme[], currentSlug: string, limit = 4): Programme[] {
  return items
    .filter(item => item.status === "published" && item.slug !== currentSlug && item.type !== "campus_bootcamp"
      && ![item.slug, item.title, item.category].some(value => NOT_PUBLIC.test(squash(value))))
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.display_order - b.display_order)
    .slice(0, limit)
}

// A confirmed batch has its own target. Free Builder courses enrol directly.
export function enquiryOnly(item: Programme) {
  return item.status === "published" && item.checkout_kind === null && !item.checkoutBatch
    && !(item.course && item.fee_inr === 0)
}

export function updatesLabel(item: Programme) {
  return item.course?.mode === "Self-paced" ? "Get access updates" : "Get batch updates"
}
