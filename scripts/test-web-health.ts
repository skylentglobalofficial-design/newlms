import assert from "node:assert/strict"
import { setImmediate as tick } from "node:timers/promises"
import { publicAiHealth } from "../server/src/lib/skylent-ai/health.ts"

// Isolated test process. Never reach out to the network with test or local keys.
const originalFetch = globalThis.fetch
const env = process.env
try {
  process.env = {
    ...env, SKYLENT_AI_PROVIDER: "openai-compatible", SKYLENT_AI_API_KEY: "",
    SKYLENT_AI_BASE_URL: "https://models.example.invalid/v1/", SKYLENT_AI_MODEL: "test-model",
  }
  const calls: Array<{ url: string; auth: string | null; redirect?: string }> = []
  globalThis.fetch = async (url, init) => {
    const auth = new Headers(init?.headers).get("authorization")
    calls.push({ url: String(url), auth, redirect: init?.redirect })
    if (auth === "Bearer denied") return new Response(null, { status: 401 })
    if (auth === "Bearer offline") throw new TypeError("offline")
    return Response.json({ id: auth === "Bearer current" ? "test-model" : "other" })
  }
  assert.equal(publicAiHealth(), "not_configured")
  assert.equal(calls.length, 0)
  process.env.SKYLENT_AI_API_KEY = "current"
  assert.equal(publicAiHealth(), "configured")
  assert.equal(publicAiHealth(), "configured")
  await tick()
  assert.equal(publicAiHealth(), "ok")
  assert.deepEqual(calls, [{
    url: "https://models.example.invalid/v1/models/test-model", auth: "Bearer current", redirect: "error",
  }])
  for (const key of ["denied", "wrong-model", "offline"]) {
    process.env.SKYLENT_AI_API_KEY = key
    assert.equal(publicAiHealth(), "configured")
    await tick()
    assert.equal(publicAiHealth(), "configured")
  }
  process.env.SKYLENT_AI_BASE_URL = "http://models.example.invalid"
  assert.equal(publicAiHealth(), "configured")
  process.env.SKYLENT_AI_PROVIDER = "off"
  assert.equal(publicAiHealth(), "not_configured")
  assert.equal(calls.length, 4)
  console.log("Web AI health passed for verified, rejected, offline, disabled and missing providers")
} finally {
  globalThis.fetch = originalFetch
  process.env = env
}
