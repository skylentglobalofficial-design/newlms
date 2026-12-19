import assert from "node:assert/strict"
import { countNodes, dedupeText, describeCounts, enquiryOnly, oneLine, otherProgrammes } from "../src/pages/founding/course-detail-data.ts"
import type { Programme } from "../server/src/lib/programme-schema.ts"

// Learning outcomes: case-insensitive, whitespace-insensitive, first wording wins, order kept.
assert.deepEqual(dedupeText(["Write SQL", "  write   sql ", "WRITE SQL", "Build a dashboard", "", "build a dashboard"]), ["Write SQL", "Build a dashboard"])

// Subtitle: first sentence only, shortened at a word boundary.
assert.equal(oneLine("Learn SQL. Then build a report.  More."), "Learn SQL.")
assert.equal(oneLine("No full stop here"), "No full stop here")
const long = oneLine("word ".repeat(80))
assert(long.length <= 151 && long.endsWith("…") && !long.includes("  "))

// Counts come from real node types; topics and unknown types are never counted.
const counts = countNodes([
  { nodeType: "VIDEO" }, { nodeType: "NOTES" }, { nodeType: "QUIZ" }, { nodeType: "ASSIGNMENT" },
  { nodeType: "TOPIC" }, { nodeType: "TOPIC" }, { nodeType: "SOMETHING_ELSE" },
])
assert.deepEqual(counts, { lessons: 2, quizzes: 1, tasks: 1 })
assert.equal(describeCounts(counts), "2 lessons · 1 quiz · 1 assignment")
assert.equal(describeCounts({ lessons: 1, quizzes: 0, tasks: 0 }), "1 lesson")
assert.equal(describeCounts({ lessons: 0, quizzes: 0, tasks: 0 }), "")

// Cross-sell: published, other, individual, never QA or placeholder rows, at most four.
const row = (slug: string, extra: Partial<Programme> = {}) => ({
  slug, title: slug.toUpperCase(), category: "Data", type: "skill_course", status: "published",
  is_featured: false, display_order: 10, id: slug, ...extra,
}) as unknown as Programme
const pool = [
  row("current"), row("a", { display_order: 3 }), row("b", { is_featured: true, display_order: 9 }),
  row("c"), row("d", { display_order: 1 }), row("e"), row("draft", { status: "draft" as never }),
  row("xyz"), row("qa", { title: "QA Demo Course" }), row("z", { category: "zzz" }),
  row("camp", { type: "campus_bootcamp" as never }),
]
const picked = otherProgrammes(pool, "current")
assert.equal(picked.length, 4)
assert.equal(picked[0].slug, "b", "featured first")
assert(picked.every(p => !["current", "draft", "xyz", "qa", "z", "camp"].includes(p.slug)))
assert.deepEqual(otherProgrammes([row("only"), row("current")], "current").map(p => p.slug), ["only"])
console.log("Course detail helpers: dedupe, subtitle, real counts and cross-sell filtering passed")

const enquiry = row("next-batch", {checkout_kind:null,fee_inr:11999})
assert(enquiryOnly(enquiry))
assert(!enquiryOnly({...enquiry,status:"draft"}))
assert(!enquiryOnly({...enquiry,checkout_kind:"workshop"}))
assert(!enquiryOnly({...enquiry,checkout_kind:"course"}))
assert(!enquiryOnly({...enquiry,checkoutBatch:{courseSlug:enquiry.slug,courseId:enquiry.id,batchId:"batch",startTime:"",endTime:""}}))
assert(!enquiryOnly({...enquiry,fee_inr:0,course:{mode:"Self-paced",level:"Beginner",graded:false,hasLab:false}}))
