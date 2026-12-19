/**
 * A/B experiment registry, deterministic bucketing and significance maths.
 * Shared by the storefront, the event endpoint and scripts/ab-report.ts.
 * No personal data is involved: visitors are random, anonymous ids.
 */
export type Variant = "control" | "b"

export const EXPERIMENTS = {
  hero_copy: {
    label: "Homepage hero message",
    primaryEvent: "primary_click",
    split: 0.5,
  },
  card_link_copy: {
    label: "Programme card detail link",
    primaryEvent: "card_click",
    split: 0.5,
  },
} as const

export type ExperimentKey = keyof typeof EXPERIMENTS
export const EXPERIMENT_EVENTS = ["exposure", "primary_click", "secondary_click", "card_click"] as const
export type ExperimentEvent = (typeof EXPERIMENT_EVENTS)[number]

export function isExperimentKey(value: string): value is ExperimentKey {
  return Object.prototype.hasOwnProperty.call(EXPERIMENTS, value)
}

/** FNV-1a 32-bit. Stable across browser and Node. */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

export function assignVariant(key: ExperimentKey, visitorId: string): Variant {
  const bucket = fnv1a(key + ":" + visitorId) / 0x100000000
  return bucket < EXPERIMENTS[key].split ? "control" : "b"
}

// ---- Statistics -------------------------------------------------------------

/** Standard normal CDF (Abramowitz and Stegun 7.1.26 via erf). */
export function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const poly = ((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592
  return 0.5 * (1 + sign * (1 - poly * t * Math.exp(-x * x)))
}

export type ArmCounts = { visitors: number; conversions: number }
export type TestResult = {
  controlRate: number
  variantRate: number
  absoluteLift: number
  relativeLift: number | null
  z: number
  pValue: number
  ci95: [number, number]
}

/** Two-sided two-proportion z-test (pooled) with an unpooled 95% CI on the difference. */
export function twoProportionTest(control: ArmCounts, variant: ArmCounts): TestResult | null {
  if (control.visitors <= 0 || variant.visitors <= 0) return null
  const p1 = control.conversions / control.visitors
  const p2 = variant.conversions / variant.visitors
  const pooled = (control.conversions + variant.conversions) / (control.visitors + variant.visitors)
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / control.visitors + 1 / variant.visitors))
  const z = se === 0 ? 0 : (p2 - p1) / se
  const seDiff = Math.sqrt((p1 * (1 - p1)) / control.visitors + (p2 * (1 - p2)) / variant.visitors)
  const diff = p2 - p1
  return {
    controlRate: p1, variantRate: p2, absoluteLift: diff,
    relativeLift: p1 === 0 ? null : diff / p1,
    z, pValue: 2 * (1 - normalCdf(Math.abs(z))),
    ci95: [diff - 1.96 * seDiff, diff + 1.96 * seDiff],
  }
}

/** Visitors needed per arm to detect `baseline` -> `target` (two-sided alpha 0.05, power 0.8). */
export function sampleSizePerArm(baseline: number, target: number): number {
  const zAlpha = 1.959964, zBeta = 0.841621
  const pBar = (baseline + target) / 2
  const numerator = zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) + zBeta * Math.sqrt(baseline * (1 - baseline) + target * (1 - target))
  return Math.ceil((numerator * numerator) / ((target - baseline) ** 2))
}
