import { useCallback, useEffect, useRef, useState } from "react"
import {
  fetchCatalogCourse,
  fetchCatalogCourses,
  fetchCatalogProgram,
  fetchCatalogPrograms,
} from "../lib/catalog-api"
import { subscribePublicCatalogueChanges, type PublicCatalogueKind } from "../lib/catalogue-updates"

type CatalogState<T> = {
  data: T | null
  loading: boolean
  error: string | null
  reload: () => Promise<void>
}
const coursePublications = ["courses", "programs"] as const
const programmePublications = ["programs"] as const

/** Public content comes only from the current API; withdrawn seed/cache rows never reappear. */
function useCatalogResource<T>(key: string, loader: () => Promise<T>, publications: readonly PublicCatalogueKind[], enabled = true): CatalogState<T> {
  const [result, setResult] = useState<{ key: string; data: T | null }>()
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)

  const reload = useCallback(async () => {
    const id = ++requestId.current
    if (!enabled) {
      setResult({ key, data: null }); setLoading(false); setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const fresh = await loader()
      if (id !== requestId.current) return
      setResult({ key, data: fresh })
    } catch (cause) {
      if (id !== requestId.current) return
      setResult({ key, data: null })
      setError(cause instanceof Error ? cause.message : "The catalogue could not be loaded.")
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [key, loader, enabled])

  useEffect(() => {
    void reload()
    const unsubscribe = subscribePublicCatalogueChanges(publications, () => void reload())
    return () => { requestId.current++; unsubscribe() }
  }, [reload, publications])

  return { data: result?.key === key ? result.data : null, loading: enabled && (loading || result?.key !== key), error, reload }
}

export function useCatalogCourses() {
  const state = useCatalogResource("courses:list", fetchCatalogCourses, coursePublications)
  const offline = !state.loading && Boolean(state.error)
  return { ...state, error: null as string | null, offline, requestError: state.error }
}

export function useCatalogPrograms() {
  const state = useCatalogResource("programs:list", fetchCatalogPrograms, programmePublications)
  const offline = !state.loading && Boolean(state.error)
  return { ...state, error: null as string | null, offline, requestError: state.error }
}

// The optional second argument remains for callers that previously requested a fresh preview.
// Public details now always confirm publication with the server, including copied URLs.
export function useCatalogCourse(slug: string | undefined, _waitForFresh = false) {
  const loader = useCallback(() => slug ? fetchCatalogCourse(slug) : Promise.resolve(null), [slug])
  const state = useCatalogResource("course:" + (slug ?? ""), loader, coursePublications, Boolean(slug))
  return { ...state, offline: !state.loading && Boolean(state.error), requestError: state.error }
}

export function useCatalogProgram(slug: string | undefined, _waitForFresh = false) {
  const loader = useCallback(() => slug ? fetchCatalogProgram(slug) : Promise.resolve(null), [slug])
  const state = useCatalogResource("program:" + (slug ?? ""), loader, programmePublications, Boolean(slug))
  return { ...state, offline: !state.loading && Boolean(state.error), requestError: state.error }
}
