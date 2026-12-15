import { decideSmoke } from "./smoke-decision.ts"

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const portal = {
  collegesStatus: 200,
  collegesPage: true,
  manifestStatus: 200,
  manifestType: "application/manifest+json; charset=utf-8",
  manifestTheme: "#4C1D95",
}
const healthy = {
  ...portal,
  healthStatus: 200,
  healthBody: { status: "ok", db: "ok", migrations: "ok", ai: "not_configured", release: "abc1234" },
  homeStatus: 200,
  asset: "/assets/index-abc.js",
  elixirStatus: 401,
  elixirBody: { error: "Unauthorized" },
  adminAiStatus: 401,
}
const ready = decideSmoke(healthy)
assert(ready.decision === "PASS", "a migrated site with AI off still passes liveness")

for (const change of [
  { collegesStatus: 503 }, { collegesPage: false }, { manifestStatus: 404 },
  { manifestTheme: undefined }, { manifestType: "text/plain" }, { manifestType: "application/manifest+json" },
  { healthBody: { ...healthy.healthBody, release: "v93-202611071530" } },
]) {
  assert(decideSmoke({ ...healthy, ...change }).decision === "BLOCKED", "reject stale or incomplete portal responses")
}
assert(decideSmoke({ ...healthy, healthBody: { ...healthy.healthBody, release: "web-20261215T130000Z-abcdef0123456789" } }).decision === "PASS", "accept archive builds")

const pending = decideSmoke({
  ...portal,
  healthStatus: 503,
  healthBody: { status: "error", db: "ok", migrations: "pending", pendingMigrations: 8, failedMigrations: 0 },
  homeStatus: 200,
  asset: "/assets/index-abc.js",
  elixirStatus: 503,
  elixirBody: { code: "unavailable" },
  adminAiStatus: 401,
})
assert(pending.decision === "BLOCKED", "pending migrations block the smoke check")
assert(pending.reasons.some((reason) => reason.includes("Elixir")), "missing Elixir tables are named")

const wrongSha = decideSmoke({
  ...portal,
  healthStatus: 200,
  healthBody: { status: "ok", db: "ok", migrations: "ok", release: "unknown" },
  homeStatus: 200,
  asset: "/assets/index-abc.js",
  elixirStatus: 401,
  elixirBody: null,
  adminAiStatus: 401,
}, "209f43b5b12b5fd383aa4eca72f80b0f6fb2674f")
assert(wrongSha.decision === "BLOCKED" && wrongSha.reasons.some(r => r.includes("expected 209f43")), "an unknown release does not match an expected SHA")

const leaked = decideSmoke({
  ...portal,
  healthStatus: 200,
  healthBody: healthy.healthBody,
  homeStatus: 200,
  asset: "/assets/index-abc.js",
  elixirStatus: 401,
  elixirBody: null,
  adminAiStatus: 200,
})
assert(leaked.decision === "BLOCKED", "admin AI must not answer without a session")

console.log("smoke-decision ok")
