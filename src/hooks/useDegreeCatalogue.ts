import { useCallback, useEffect, useState } from "react"
import { apiV1 } from "../lib/api-base"
import { degreeFromPublicRow, degreesFromPublicPayload } from "../lib/degree-catalogue"
import { parseApiJson } from "../lib/http"
import type { Degree } from "../lib/degrees"
import { subscribePublicCatalogueChanges } from "../lib/catalogue-updates"

export function useDegreeCatalogue(): {
  degrees: Degree[]
  settled: boolean
  unavailable: boolean
  reload: () => void
} {
  const [degrees, setDegrees] = useState<Degree[]>([])
  const [settled, setSettled] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const refresh = useCallback(() => {
    setAttempt(value => value + 1)
  }, [])
  const reload = useCallback(() => {
    setSettled(false)
    setUnavailable(false)
    refresh()
  }, [refresh])
  // Background refresh keeps the current published list stable; manual retry shows loading.
  useEffect(() => subscribePublicCatalogueChanges(["degrees"], refresh), [refresh])
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const timeout = setTimeout(() => controller.abort(), 15_000)
    void fetchPublishedDegrees(controller.signal)
      .then(published => { if (active) { setDegrees(published); setUnavailable(false) } })
      .catch(() => { if (active) { setDegrees([]); setUnavailable(true) } })
      .finally(() => { clearTimeout(timeout); if (active) setSettled(true) })
    return () => { active = false; clearTimeout(timeout); controller.abort() }
  }, [attempt])
  return { degrees, settled, unavailable, reload }
}
async function fetchPublishedDegrees(signal: AbortSignal) {
  const degrees: Degree[] = []
  const limit = 100
  for (let offset = 0; ; offset += limit) {
    const response = await fetch(apiV1() + "/degrees?limit=" + limit + "&offset=" + offset, { signal, cache: "no-store", credentials: "omit" })
    const payload = await parseApiJson<{ data?: unknown; pagination?: { hasMore?: boolean } }>(response)
    if (!Array.isArray(payload?.data)) throw new Error("Degree catalogue unavailable")
    degrees.push(...degreesFromPublicPayload(payload))
    if (!payload.pagination?.hasMore || payload.data.length === 0) return degrees
  }
}
export function useDegreeBySlug(slug: string | undefined) {
  const [result, setResult] = useState<{ slug: string; degree: Degree | null; unavailable: boolean }>()
  const [attempt, setAttempt] = useState(0)
  const refresh = useCallback(() => setAttempt(value => value + 1), [])
  useEffect(() => subscribePublicCatalogueChanges(["degrees"], refresh), [refresh])
  useEffect(() => {
    if (!slug) return
    const controller = new AbortController()
    let active = true
    const timeout = setTimeout(() => controller.abort(), 15_000)
    void fetch(apiV1() + "/degrees/" + encodeURIComponent(slug), { signal: controller.signal, cache: "no-store", credentials: "omit" })
      .then(async response => {
        if (response.status === 404) return null
        const payload = await parseApiJson<{ data?: unknown }>(response)
        const degree = degreeFromPublicRow(payload?.data)
        if (!degree) throw new Error("Degree unavailable")
        return degree
      })
      .then(degree => { if (active) setResult({ slug, degree, unavailable: false }) })
      .catch(() => { if (active) setResult({ slug, degree: null, unavailable: true }) })
      .finally(() => clearTimeout(timeout))
    return () => { active = false; clearTimeout(timeout); controller.abort() }
  }, [slug, attempt])
  return {
    degree: result?.slug === slug ? result?.degree ?? null : null,
    settled: !slug || result?.slug === slug,
    unavailable: result?.slug === slug && result?.unavailable === true,
    reload: () => { setResult(undefined); refresh() },
  }
}
