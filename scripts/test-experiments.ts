import assert from "node:assert/strict"
import { assignVariant, normalCdf, sampleSizePerArm, twoProportionTest, EXPERIMENTS, type ExperimentKey } from "../server/src/lib/experiments.ts"

// Deterministic: same visitor and experiment always get the same arm.
for (const key of Object.keys(EXPERIMENTS) as ExperimentKey[]) {
  assert.equal(assignVariant(key, "visitor-0123456789abcdef"), assignVariant(key, "visitor-0123456789abcdef"))
  // Balanced split within 3 percentage points over 20,000 synthetic visitors.
  let b = 0
  for (let index = 0; index < 20000; index++) if (assignVariant(key, "v" + index.toString(16).padStart(16, "0")) === "b") b++
  assert(Math.abs(b / 20000 - 0.5) < 0.03, key + " split " + b / 20000)
}
// Experiments are independently bucketed, not locked together.
let same = 0
for (let index = 0; index < 5000; index++) {
  const id = "x" + index.toString(16).padStart(16, "0")
  if (assignVariant("hero_copy", id) === assignVariant("card_link_copy", id)) same++
}
assert(same > 2000 && same < 3000, "experiments correlated: " + same)

// Known values.
assert(Math.abs(normalCdf(1.96) - 0.975) < 0.0005)
assert(Math.abs(normalCdf(0)) - 0.5 < 1e-9)
const sample = sampleSizePerArm(0.05, 0.06)
assert(sample > 8000 && sample < 8300, "sample size " + sample)
const clear = twoProportionTest({ visitors: 10000, conversions: 500 }, { visitors: 10000, conversions: 600 })!
assert(clear.pValue < 0.01 && clear.absoluteLift > 0 && clear.ci95[0] > 0)
const same2 = twoProportionTest({ visitors: 1000, conversions: 50 }, { visitors: 1000, conversions: 50 })!
assert.equal(same2.z, 0)
assert(same2.pValue > 0.99)
assert.equal(twoProportionTest({ visitors: 0, conversions: 0 }, { visitors: 5, conversions: 1 }), null)

// Endpoint: accepts only registered experiments, logs no raw visitor id, writes no body.
import express from "express"
import { experimentsRouter } from "../server/src/routes/experiments.ts"
const app = express()
app.use(express.json())
app.use("/api/v1/experiments", experimentsRouter)
const server = app.listen(0, "127.0.0.1")
await new Promise(resolve => server.once("listening", resolve))
const base = "http://127.0.0.1:" + (server.address() as { port: number }).port + "/api/v1/experiments/events"
const lines: string[] = []
const log = console.log
console.log = (...args: unknown[]) => { lines.push(args.join(" ")) }
const post = (body: unknown) => fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
const good = { experiment: "hero_copy", variant: "b", event: "exposure", visitor: "0123456789abcdef-visitor" }
const accepted = await post(good)
const unknown = await post({ ...good, experiment: "nope" })
const extra = await post({ ...good, email: "a@b.co" })
const badVisitor = await post({ ...good, visitor: "a@b.co" })
console.log = log
server.close()
assert.equal(accepted.status, 204)
assert.equal(await accepted.text(), "")
assert.equal(unknown.status, 400)
assert.equal(extra.status, 400)
assert.equal(badVisitor.status, 400)
assert.equal(lines.length, 1)
assert(lines[0].startsWith("ab_event ") && !lines[0].includes(good.visitor))
console.log("Experiments: bucketing, balance, independence and significance maths passed")
