import type { Programme } from "../../../server/src/lib/programme-schema"

type Audience = Programme["audience"][number]

export const audienceLabels: Record<Audience, string> = {
  "College Student": "College Students",
  Graduate: "Graduates",
  "Working Pro": "Working Professionals",
}

// Recommendations narrow the published audience. They never grant or restrict enrolment.
const primaryAudiences = new Map<string, Audience[]>([
  ["weekend-workshop", ["College Student", "Working Pro"]],
  ["analytics-sql", ["College Student", "Graduate"]],
  ["analytics-generative-ai", ["Graduate", "Working Pro"]],
  ["full-stack-engineering", ["College Student", "Graduate"]],
  ["product-management-foundations", ["College Student", "Graduate"]],
  ["builder-sprint", ["College Student", "Graduate", "Working Pro"]],
  ["full-career-track", ["Graduate"]],
  ["product-management", ["Graduate", "Working Pro"]],
  ["data-analytics", ["Working Pro"]],
])

export function recommendedAudiences(item: Programme) {
  const primary = primaryAudiences.get(item.slug)
  return primary ? item.audience.filter(audience => primary.includes(audience)) : item.audience
}
