import assert from "node:assert/strict"
import { selfPacedFaqs, withCatalogueFallbacks } from "../src/lib/programme-fallbacks.ts"
import { courseRefund } from "../src/lib/refund-copy.ts"
import type { Programme } from "../server/src/lib/programme-schema.ts"

const base = {
  id: "x", slug: "product-management", title: "Product Management · Self-Paced", status: "published", type: "skill_course",
  category: "Business", is_featured: false, display_order: 1000, fee_inr: 6999, checkout_kind: "course", checkout_slug: "product-management",
  hero_image_url: "", faqs: [], tools_stack: [], target_roles: [], course: { mode: "Self-paced", level: "Intermediate", hasLab: false, graded: false },
} as unknown as Programme
const frozen = JSON.stringify(base)

// The open paid course gets grounded metadata and four factual questions.
const pm = withCatalogueFallbacks(base)
assert.equal(JSON.stringify(base), frozen, "input must not be mutated")
assert.equal(pm.faqs.length, 4)
assert.deepEqual(pm.faqs.map(f => f.question), [
  "How does this course work?", "How do I get access after paying?", "What is the refund policy?", "Is the certificate a job guarantee?",
])
assert(pm.faqs[2].answer.startsWith(courseRefund), "refund answer must reuse the published terms summary")
assert(pm.faqs[3].answer.includes("not a job guarantee"))
assert.deepEqual(pm.tools_stack, ["Research note", "Priority memo", "Product specification"])
assert.deepEqual(pm.target_roles, ["Associate Product Manager", "Product Analyst"])
assert.equal(pm.is_featured, true)
assert.equal(pm.display_order, 5)
// Pricing, checkout and the self-paced marker are never changed.
assert.equal(pm.fee_inr, 6999)
assert.equal(pm.checkout_kind, "course")
assert.equal(pm.course?.mode, "Self-paced")
assert.equal(pm.hero_image_url, "")
// No placement or outcome promises anywhere in the generated copy.
const copy = JSON.stringify(pm.faqs).toLowerCase()
for (const banned of ["placement", "guaranteed job", "100%", "assured", "salary", "coming soon", "draft"]) assert(!copy.includes(banned), banned)

// Courses without grounding only get the generic, true-for-all FAQs.
const analytics = withCatalogueFallbacks({ ...base, slug: "data-analytics", fee_inr: 4999, checkout_kind: null } as Programme)
assert.equal(analytics.is_featured, false)
assert.equal(analytics.display_order, 1000)
assert.deepEqual(analytics.tools_stack, [])
assert.deepEqual(analytics.faqs.map(f => f.question), ["How does this course work?", "What is the refund policy?", "Is the certificate a job guarantee?"])

// Free courses have no payment or refund questions.
assert.deepEqual(selfPacedFaqs({ fee_inr: 0, checkout_kind: null }).map(f => f.question), ["How does this course work?", "Is the certificate a job guarantee?"])

// Authored data always wins; live programmes are returned untouched.
const authored = { ...base, faqs: [{ question: "Q", answer: "A" }], tools_stack: ["SQL"], target_roles: ["Analyst"], is_featured: true, display_order: 3 } as Programme
const kept = withCatalogueFallbacks(authored)
assert.deepEqual([kept.faqs, kept.tools_stack, kept.target_roles, kept.display_order], [authored.faqs, ["SQL"], ["Analyst"], 3])
const live = { ...base, slug: "analytics-sql", course: undefined } as Programme
assert.equal(withCatalogueFallbacks(live), live)
console.log("Programme fallbacks: grounded metadata, four FAQs, free/paid variants and precedence passed")
