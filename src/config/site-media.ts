import productStudy from "@/assets/site/program-product.jpg"
import analysisStudy from "@/assets/site/program-analytics.jpg"
import workshop from "@/assets/site/coding-workshop.jpg"
import analytics from "@/assets/site/programme-data-analytics.webp"
import genai from "@/assets/site/programme-data-genai.webp"
import fullstack from "@/assets/site/programme-fullstack.webp"
import product from "@/assets/site/programme-pm.webp"
import degrees from "@/assets/site/programme-degrees.webp"
import career from "@/assets/site/programme-career-track.webp"
import graduates from "@/assets/site/audience-graduates.webp"
import professionals from "@/assets/site/audience-working-pros.webp"
import support from "@/assets/site/peer-review.jpg"
import attend from "@/assets/site/how-it-works-01.webp"
import build from "@/assets/site/how-it-works-02.webp"
import review from "@/assets/site/how-it-works-03.webp"
import present from "@/assets/site/how-it-works-04.webp"

export const siteMedia = {
  steps: [attend, build, review, present],
  graduates,
  professionals,
  support,
  degrees,
  workshop,
  career,
}
const covers = new Map([
  ["weekend-workshop", workshop],
  ["founding-applied-work-sprint", workshop],
  ["data-analytics", analysisStudy],
  ["product-management", productStudy],
  ["analytics-sql", analytics],
  ["analytics-generative-ai", genai],
  ["full-stack-engineering", fullstack],
  ["product-management-foundations", product],
  ["builder-sprint", review],
  ["founding-live-business-deployment", review],
  ["full-career-track", career],
  ["campus-ai-data-bootcamp", attend],
])

export function courseCover(slug: string, subject = "") {
  return (
    covers.get(slug) ??
    (/generative|genai|machine learning/i.test(subject)
      ? genai
      : /product|design/i.test(subject)
        ? product
        : /analytics|sql|data/i.test(subject)
          ? analytics
          : /web|engineering|stack|developer/i.test(subject)
            ? fullstack
            : build)
  )
}
