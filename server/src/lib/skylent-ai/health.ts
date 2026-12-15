import { createHash } from "node:crypto"
import { readOpenAiCompatibleConfig } from "./openai-compatible.js"
import { describeAiReadiness } from "./service.js"

type Config = NonNullable<ReturnType<typeof readOpenAiCompatibleConfig>>
type Probe = { fingerprint: string; expires: number; verified: boolean }
let cached: Probe | undefined

// Verify access to the configured model without submitting learner data or
// generating completions. Provider outages must never block LMS readiness.
async function verifyModel({ apiKey, baseUrl, model }: Config): Promise<boolean> {
  try {
    const url = new URL(baseUrl + "/models/" + encodeURIComponent(model))
    if (url.protocol !== "https:" || url.search || url.hash) return false
    const response = await fetch(url, {
      headers: { Authorization: "Bearer " + apiKey },
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) {
      await response.body?.cancel()
      return false
    }
    const payload = await response.json() as { id?: unknown }
    return payload?.id === model
  } catch {
    return false
  }
}

export function publicAiHealth() {
  const { publicStatus } = describeAiReadiness()
  const config = readOpenAiCompatibleConfig()
  if (publicStatus !== "configured" || !config) {
    cached = undefined
    return publicStatus
  }
  const fingerprint = createHash("sha256").update(JSON.stringify(config)).digest("hex")
  if (!cached || cached.fingerprint !== fingerprint || cached.expires <= Date.now()) {
    const probe: Probe = { fingerprint, expires: Date.now() + 60_000, verified: false }
    cached = probe
    void verifyModel(config).then(verified => {
      probe.verified = verified
      probe.expires = Date.now() + (verified ? 300_000 : 60_000)
    })
  }
  return cached.verified ? "ok" : "configured"
}
