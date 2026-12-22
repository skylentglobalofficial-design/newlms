import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { useLocation } from "react-router-dom"
import { findJourney, parseStage, STAGE_SLUGS, type StageIndex } from "./journey-data"

export type WorkspaceRequest = { journey: number; stage: StageIndex; nonce: number }

type JourneyLink = {
  request: WorkspaceRequest | null
  openWorkspace: (journey: number, stage?: StageIndex) => void
}

const JourneyLinkContext = createContext<JourneyLink>({ request: null, openWorkspace: () => {} })

function readShareableRequest(): { journey: number; stage: StageIndex } | null {
  try {
    const params = new URLSearchParams(window.location.search)
    const journey = findJourney(params.get("d") ?? params.get("discipline") ?? params.get("utm_content"))
    const stage = parseStage(params.get("stage") ?? params.get("s"))
    const hash = window.location.hash.replace("#", "")
    if (journey >= 0 && (stage !== null || hash === "try-a-project" || hash === "how-it-works")) {
      return { journey, stage: stage ?? 0 }
    }
    if (stage !== null && journey >= 0) return { journey, stage }
  } catch { /* URL parsing can fail in non-browser contexts. */ }
  return null
}

function writeShareableUrl(journeyId: string, stage: StageIndex) {
  try {
    const url = new URL(window.location.href)
    url.searchParams.set("d", journeyId)
    url.searchParams.set("stage", STAGE_SLUGS[stage])
    url.hash = "try-a-project"
    window.history.replaceState(null, "", url)
  } catch { /* History can be unavailable. */ }
}

export function JourneyLinkProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [request, setRequest] = useState<WorkspaceRequest | null>(null)

  useEffect(() => {
    const shared = readShareableRequest()
    setRequest(previous => shared ? { ...shared, nonce: (previous?.nonce ?? 0) + 1 } : null)
  }, [location.pathname, location.search, location.hash])

  const openWorkspace = useCallback((journey: number, stage: StageIndex = 0) => {
    setRequest(previous => ({ journey, stage, nonce: (previous?.nonce ?? 0) + 1 }))
  }, [])

  const value = useMemo(() => ({ request, openWorkspace }), [request, openWorkspace])
  return <JourneyLinkContext.Provider value={value}>{children}</JourneyLinkContext.Provider>
}

export const useJourneyLink = () => useContext(JourneyLinkContext)
export { writeShareableUrl }
