/** Public learner metric: developer-managed until an authenticated admin metric API exists.
 * Never invent a count. Set only after checking a documented source and activity window.
 * Example shape: { count: 50, source: "verified report reference", window: "last 30 days" }.
 * Null hides the count; no localStorage or client setting controls production public claims.
 */
export type VerifiedLearnerMetric = { count: number; source: string; window: string }
const configuredMetric: VerifiedLearnerMetric | null = null
function validated(metric: VerifiedLearnerMetric | null): VerifiedLearnerMetric | null {
  return metric && Number.isSafeInteger(metric.count) && metric.count > 0
    && metric.source.trim() && metric.window.trim() ? metric : null
}
export const PUBLIC_LEARNER_METRIC = validated(configuredMetric)
