import { useEffect, useMemo } from "react"
import { apiV1 } from "@/lib/api-base"
import { assignVariant, isExperimentKey, type ExperimentEvent, type ExperimentKey, type Variant } from "../../server/src/lib/experiments"

const VISITOR_KEY = "skylent:ab-visitor:v1"

/** No tracking and no variant B for automation, Do Not Track and Global Privacy Control. */
function optedOut(): boolean {
  if (typeof navigator === "undefined") return true
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
  return nav.webdriver === true || nav.doNotTrack === "1" || nav.globalPrivacyControl === true
}

function visitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY)
    if (!id || !/^[a-z0-9-]{16,64}$/.test(id)) {
      id = crypto.randomUUID()
      localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch {
    return null // Storage blocked: serve control and do not track.
  }
}

export type Assignment = { variant: Variant; visitor: string | null; forced: boolean }

export function resolveAssignment(key: ExperimentKey): Assignment {
  // QA override: ?exp_hero_copy=b previews a variant without sending events.
  const forced = new URLSearchParams(window.location.search).get("exp_" + key)
  if (forced === "b" || forced === "control") return { variant: forced, visitor: null, forced: true }
  if (optedOut()) return { variant: "control", visitor: null, forced: false }
  const visitor = visitorId()
  return visitor ? { variant: assignVariant(key, visitor), visitor, forced: false } : { variant: "control", visitor: null, forced: false }
}

function send(key: string, assignment: Assignment, event: ExperimentEvent) {
  if (!assignment.visitor || !isExperimentKey(key)) return
  try {
    void fetch(apiV1() + "/experiments/events", {
      method: "POST", keepalive: true, credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ experiment: key, variant: assignment.variant, event, visitor: assignment.visitor }),
    }).catch(() => {})
  } catch { /* Measurement must never affect the page. */ }
}

/** Returns the variant and a tracker. Exposure is recorded once per tab session. */
export function useExperiment(key: ExperimentKey) {
  const assignment = useMemo(() => resolveAssignment(key), [key])
  useEffect(() => {
    if (!assignment.visitor) return
    const marker = "skylent:ab-exposed:" + key
    try {
      if (sessionStorage.getItem(marker)) return
      sessionStorage.setItem(marker, "1")
    } catch { return }
    send(key, assignment, "exposure")
  }, [assignment, key])
  return { variant: assignment.variant, track: (event: ExperimentEvent) => send(key, assignment, event) }
}
