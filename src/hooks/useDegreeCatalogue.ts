import { useCallback, useEffect, useState } from "react"
import { apiV1 } from "../lib/api-base"
import { catalogueOrSamples, degreeFromPublicRow, degreesFromPublicPayload } from "../lib/degree-catalogue"
import { listDegrees, type Degree } from "../lib/degrees"

export function useDegreeCatalogue(): {
  degrees: Degree[]
  settled: boolean
  unavailable: boolean
  reload: () => void
} {
  const [degrees, setDegrees] = useState<Degree[]>(() => listDegrees())
  const [settled, setSettled] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const reload = useCallback(() => {
    setSettled(false)
    setUnavailable(false)
    setAttempt((value) => value + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void fetchPublishedDegrees(controller.signal)
      .then(published => {
        if (!controller.signal.aborted) setDegrees(catalogueOrSamples(published))
      })
      .catch(() => {
        if (!controller.signal.aborted) setUnavailable(true)
      })
      .finally(() => {
        if (!controller.signal.aborted) setSettled(true)
      })
    return () => controller.abort()
  }, [attempt])

  return { degrees, settled, unavailable, reload }
}

async function fetchPublishedDegrees(signal: AbortSignal) {
  const degrees: Degree[] = []
  const limit = 100
  for (let offset = 0; ; offset += limit) {
    const response = await fetch(`${apiV1()}/degrees?limit=${limit}&offset=${offset}`, { signal })
    if (!response.ok) throw new Error("Degree catalogue unavailable")
    const payload = await response.json()
    if (!Array.isArray(payload?.data)) throw new Error("Degree catalogue unavailable")
    degrees.push(...degreesFromPublicPayload(payload))
    if (!payload.pagination?.hasMore) return degrees
  }
}

export function useDegreeBySlug(slug: string | undefined) {
  const [result, setResult] = useState<{ slug: string; degree: Degree | null; unavailable: boolean }>()
  const [attempt, setAttempt] = useState(0)
  const sample = listDegrees().find(degree => degree.slug === slug)

  useEffect(() => {
    if (!slug) return
    const controller = new AbortController()
    void fetch(`${apiV1()}/degrees/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then(async response => {
        if (response.status === 404) return null
        if (!response.ok) throw new Error("Degree unavailable")
        const payload = await response.json()
        const degree = degreeFromPublicRow(payload?.data)
        if (!degree) throw new Error("Degree unavailable")
        return degree
      })
      .then(degree => {
        if (!controller.signal.aborted) setResult({ slug, degree, unavailable: false })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ slug, degree: null, unavailable: true })
      })
    return () => controller.abort()
  }, [slug, attempt])

  return {
    degree: (result?.slug === slug ? result?.degree : null) ?? sample ?? null,
    settled: !slug || result?.slug === slug,
    unavailable: result?.slug === slug && result?.unavailable === true,
    reload: () => {
      setResult(undefined)
      setAttempt(value => value + 1)
    },
  }
}
