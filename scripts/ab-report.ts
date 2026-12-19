/**
 * Usage: <your log export> | npx tsx scripts/ab-report.ts [--min-per-arm 1000]
 * Reads `ab_event {json}` lines from stdin. Counts unique anonymous visitors per
 * arm and tests the primary conversion with a two-sided two-proportion z-test.
 */
import { createInterface } from "node:readline"
import { EXPERIMENTS, isExperimentKey, sampleSizePerArm, twoProportionTest, type ExperimentKey } from "../server/src/lib/experiments.ts"

const minIndex = process.argv.indexOf("--min-per-arm")
const minPerArm = minIndex > -1 ? Number(process.argv[minIndex + 1]) : 1000
if (!Number.isInteger(minPerArm) || minPerArm < 1) throw new Error("--min-per-arm must be a positive integer")

type Arm = { exposed: Set<string>; converted: Set<string> }
const data = new Map<ExperimentKey, Record<"control" | "b", Arm>>()
const arms = () => ({ control: { exposed: new Set<string>(), converted: new Set<string>() }, b: { exposed: new Set<string>(), converted: new Set<string>() } })

for await (const line of createInterface({ input: process.stdin })) {
  const start = line.indexOf("ab_event ")
  if (start < 0) continue
  try {
    const event = JSON.parse(line.slice(start + 9))
    if (!isExperimentKey(event.experiment) || !["control", "b"].includes(event.variant)) continue
    const row = data.get(event.experiment) ?? arms()
    data.set(event.experiment, row)
    const arm = row[event.variant as "control" | "b"]
    if (event.event === "exposure") arm.exposed.add(event.visitor)
    else if (event.event === EXPERIMENTS[event.experiment as ExperimentKey].primaryEvent) arm.converted.add(event.visitor)
  } catch { /* Ignore malformed lines. */ }
}

const pct = (value: number) => (value * 100).toFixed(2) + "%"
for (const [key, spec] of Object.entries(EXPERIMENTS) as [ExperimentKey, (typeof EXPERIMENTS)[ExperimentKey]][]) {
  const row = data.get(key)
  console.log("\n" + key + " · " + spec.label + " · metric: " + spec.primaryEvent)
  if (!row) { console.log("  No events yet."); continue }
  // Only exposed visitors count, so a click without an exposure cannot inflate a rate.
  const count = (arm: Arm) => ({ visitors: arm.exposed.size, conversions: [...arm.converted].filter(v => arm.exposed.has(v)).length })
  const c = count(row.control), b = count(row.b)
  console.log("  control: " + c.conversions + "/" + c.visitors + " (" + pct(c.visitors ? c.conversions / c.visitors : 0) + ")")
  console.log("  b:       " + b.conversions + "/" + b.visitors + " (" + pct(b.visitors ? b.conversions / b.visitors : 0) + ")")
  const result = twoProportionTest(c, b)
  if (!result) { console.log("  Not enough data."); continue }
  const total = c.visitors + b.visitors
  const ratio = total ? Math.abs(c.visitors - b.visitors) / total : 0
  console.log("  lift: " + (result.relativeLift === null ? "n/a" : (result.relativeLift * 100).toFixed(1) + "%") + "  p=" + result.pValue.toFixed(4) + "  95% CI of difference: [" + pct(result.ci95[0]) + ", " + pct(result.ci95[1]) + "]")
  if (ratio > 0.1 && total > 200) console.log("  WARNING: arm sizes differ by more than 10%. Check for a sample-ratio problem before trusting this result.")
  if (Math.min(c.visitors, b.visitors) < minPerArm) {
    const base = c.visitors ? Math.max(c.conversions / c.visitors, 0.005) : 0.05
    console.log("  VERDICT: keep running. Fewer than " + minPerArm + " visitors per arm. To detect a 20% relative lift from " + pct(base) + " you need about " + sampleSizePerArm(base, base * 1.2) + " per arm.")
  } else if (result.pValue < 0.05) {
    console.log("  VERDICT: " + (result.absoluteLift > 0 ? "b wins" : "control wins") + " at 95% confidence. Decide on one fixed stopping point and do not peek repeatedly.")
  } else console.log("  VERDICT: no significant difference yet.")
}
