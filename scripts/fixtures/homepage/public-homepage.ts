/**
 * Synthetic PUBLIC presentation fixtures, used only by test-homepage-browser.mjs.
 * Nothing here is seeded, published, imported by the product, or sent to a real API.
 * Names, courses and testimonials are examples, not learner or business claims.
 */
import { DEFAULT_SITE_CONTENT, siteContentSchema } from "../../../server/src/lib/public-site-content.ts"

export const FIXTURE_NOTICE = "Synthetic examples for homepage browser verification only. No real accounts, reviews, enrolments or database are used."
export const OVERVIEW_LINK_LABEL = "Example platform overview"

const examples = [
  ["product-discovery", "Example: Product Discovery", "Product", "Turn an observation into a clear problem statement and a small experiment."],
  ["campaign-planning", "Example: Campaign Planning", "Marketing", "Compare an audience, a message and a practical campaign plan."],
  ["finance-foundations", "Example: Finance Foundations", "Finance", "Read a simple financial statement and explain the assumptions."],
  ["web-development", "Example: Web Development", "Programming", "Connect page structure, styling and a small browser interaction."],
  ["data-analysis", "Example: Data Analysis", "Data", "Inspect a teaching dataset and explain a useful finding."],
  ["design-thinking", "Example: Design Thinking", "Design", "Explore a need, sketch an idea and describe how you would test it."],
] as const

export function createHomepageFixture({ courseCount = 6, testimonialCount = 3, includeOverviewLink = false } = {}) {
  if (!Number.isInteger(courseCount) || courseCount < 1 || courseCount > examples.length) throw new Error("Use 1–6 synthetic courses")
  if (!Number.isInteger(testimonialCount) || testimonialCount < 0 || testimonialCount > 6) throw new Error("Use 0–6 synthetic testimonials")
  const content = structuredClone(DEFAULT_SITE_CONTENT)
  content.announcement = null
  if (includeOverviewLink) content.footer.columns[0].links.push({ label: OVERVIEW_LINK_LABEL, href: "#platform-overview" })
  content.testimonials = {
    eyebrow: "Example learner stories",
    title: "Presentation examples, not real reviews.",
    description: "These synthetic stories exist only in the automated browser fixture.",
    entries: Array.from({ length: testimonialCount }, (_, index) => ({
      id: "browser-example-story-" + (index + 1),
      name: "Example learner " + String.fromCharCode(65 + index),
      role: "Synthetic presentation fixture",
      course: examples[index % examples.length][1],
      quote: "This is an example quote used to check the spacing, reading order and carousel controls. It is not a real learner testimonial.",
      image: null,
      published: true,
      consentConfirmed: true,
    })),
  }
  return {
    notice: FIXTURE_NOTICE,
    site: { data: { content: siteContentSchema.parse(content), updatedAt: "2026-12-07T00:00:00.000Z", source: "published" as const } },
    courses: { data: examples.slice(0, courseCount).map(([slug, title, category, description]) => ({
      slug: "browser-example-" + slug,
      title, category, description, outcome: description,
      authoredInApp: true, enrollable: false,
      level: "Beginner", duration: "4 weeks", mode: "Self-paced",
      price: 0, originalPrice: 0, moduleCount: 4, lessonCount: 12, projectCount: 1,
    })) },
    programs: { data: [] },
    degrees: { data: [], pagination: { hasMore: false } },
    // Stable public app-shell polling response. No announcement, update or real store destination.
    appConfig: {
      appVersion: "0.0.0", minSupportedAppVersion: "0.0.0", buildId: "homepage-browser-example",
      autoSyncUpdate: false, maintenanceMode: false, announcement: null,
      releaseNotes: null, updateTitle: null, updateNotes: null,
      apkDownloadUrl: null, playStoreUrl: "",
    },
  }
}
