import { useCallback, useEffect, useMemo, useState } from "react"
import { apiV1 } from "../lib/api-base"

type OfferResult =
  | { status: "open"; price: number }
  | { status: "closed" | "unavailable" | "loading" }

export function usePublicOffer(kind: "course" | "program", slug: string, enabled: boolean): OfferResult & { retry: () => void } {
  const [attempt, setAttempt] = useState(0)
  // Each target, availability transition and explicit retry requires a fresh offer.
  // A previous response must never enable enrolment during a new request.
  const request = useMemo(() => ({ kind, slug, enabled, attempt }), [kind, slug, enabled, attempt])
  const [settled, setSettled] = useState<{ request: typeof request; result: OfferResult } | null>(null)
  const retry = useCallback(() => setAttempt(value => value + 1), [])

  useEffect(() => {
    if (!request.enabled) return
    const controller = new AbortController()
    const query = new URLSearchParams({ targetKind: request.kind, targetSlug: request.slug })
    void fetch(`${apiV1()}/payments/offer?${query}`, { signal: controller.signal, cache:"no-store" })
      .then(async response => {
        if (response.status === 404) return { status: "closed" } as const
        if (!response.ok) throw new Error("Offer unavailable")
        const { data } = await response.json()
        if (typeof data?.price !== "number" || !Number.isFinite(data.price)) throw new Error("Offer unavailable")
        return { status: "open", price: data.price } as const
      })
      .then(result => {
        if (!controller.signal.aborted) setSettled({ request, result })
      })
      .catch(() => {
        if (!controller.signal.aborted) setSettled({ request, result: { status: "unavailable" } })
      })
    return () => controller.abort()
  }, [request])

  const result: OfferResult = !enabled ? { status: "unavailable" } :
    settled?.request === request ? settled.result : { status: "loading" }
  return { ...result, retry }
}
