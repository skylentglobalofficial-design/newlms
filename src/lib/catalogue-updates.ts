export type PublicCatalogueKind = "degrees" | "programs" | "courses"
export const PUBLIC_CATALOGUE_CHANGED_EVENT = "skylent:public-catalogue-changed"
const storagePrefix = "skylent:public-catalogue-revision:"

/** Invalidation only: never write a public record or learner data to browser storage. */
export function notifyPublicCatalogueChange(kind: PublicCatalogueKind) {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent(PUBLIC_CATALOGUE_CHANGED_EVENT, { detail: kind }))
  try { window.localStorage.setItem(storagePrefix + kind, Date.now() + ":" + Math.random()) } catch { /* A public mount/focus also revalidates. */ }
}

export function subscribePublicCatalogueChanges(kinds: readonly PublicCatalogueKind[], refresh: () => void) {
  if (typeof window === "undefined") return () => {}
  let timer: ReturnType<typeof setTimeout> | undefined
  const schedule = () => {
    if (document.visibilityState === "hidden") return
    clearTimeout(timer)
    timer = setTimeout(refresh, 50)
  }
  const onPublication = (event: Event) => { if (kinds.includes((event as CustomEvent<PublicCatalogueKind>).detail)) schedule() }
  const onStorage = (event: StorageEvent) => { if (kinds.some(kind => event.key === storagePrefix + kind)) schedule() }
  window.addEventListener("focus", schedule)
  document.addEventListener("visibilitychange", schedule)
  window.addEventListener(PUBLIC_CATALOGUE_CHANGED_EVENT, onPublication)
  window.addEventListener("storage", onStorage)
  return () => {
    clearTimeout(timer)
    window.removeEventListener("focus", schedule)
    document.removeEventListener("visibilitychange", schedule)
    window.removeEventListener(PUBLIC_CATALOGUE_CHANGED_EVENT, onPublication)
    window.removeEventListener("storage", onStorage)
  }
}
