import { useEffect, useSyncExternalStore } from "react"
import {
  defaultSiteContentSnapshot, fetchSiteContent, SITE_CONTENT_PUBLISHED_EVENT,
  type SiteContentSnapshot,
} from "../lib/site-content"

type ContentState = SiteContentSnapshot & { loading: boolean; unavailable: boolean }
let state: ContentState = { ...defaultSiteContentSnapshot(), loading: true, unavailable: false }
let lastLoadedAt = 0
let epoch = 0
let inFlight: Promise<void> | null = null
const listeners = new Set<() => void>()

function emit(next: ContentState) {
  state = next
  listeners.forEach((listener) => listener())
}

export function reloadSiteContent(): Promise<void> {
  if (inFlight) return inFlight
  const requestEpoch = epoch
  emit({ ...state, loading: true })
  inFlight = fetchSiteContent()
    .then((snapshot) => {
      if (requestEpoch !== epoch) return
      lastLoadedAt = Date.now()
      emit({ ...snapshot, loading: false, unavailable: false })
    })
    .catch(() => {
      if (requestEpoch === epoch) emit({ ...state, loading: false, unavailable: true })
    })
    .finally(() => { inFlight = null })
  return inFlight
}

function acceptPublished(event: Event) {
  const snapshot = (event as CustomEvent<SiteContentSnapshot>).detail
  if (!snapshot) return
  epoch += 1
  lastLoadedAt = Date.now()
  emit({ ...snapshot, loading: false, unavailable: false })
}

function refreshIfStale() {
  if (Date.now() - lastLoadedAt > 60_000) void reloadSiteContent()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1 && typeof window !== "undefined") {
    window.addEventListener(SITE_CONTENT_PUBLISHED_EVENT, acceptPublished)
    window.addEventListener("focus", refreshIfStale)
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size && typeof window !== "undefined") {
      window.removeEventListener(SITE_CONTENT_PUBLISHED_EVENT, acceptPublished)
      window.removeEventListener("focus", refreshIfStale)
    }
  }
}

export function useSiteContent() {
  const snapshot = useSyncExternalStore(subscribe, () => state, () => state)
  // A publication may happen in an admin route with no public-content subscribers.
  // Revalidate on the next public mount; concurrent consumers share one request.
  useEffect(() => { void reloadSiteContent() }, [])
  return { ...snapshot, reload: reloadSiteContent }
}
