import { useEffect, useState } from "react"
import { apiV1 } from "../lib/api-base"

type OfferResult =
  | { status: "open"; price: number }
  | { status: "closed" | "unavailable" | "loading" }

export function usePublicOffer(kind: "course" | "program", slug: string, enabled: boolean): OfferResult {
  const key = `${kind}:${slug}`
  const [settled, setSettled] = useState<{ key: string; result: OfferResult } | null>(null)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const query = new URLSearchParams({ targetKind: kind, targetSlug: slug })
    void fetch(`${apiV1()}/payments/offer?${query}`, { signal: controller.signal })
      .then(async response => {
        if (response.status === 404) return { status: "closed" } as const
        if (!response.ok) throw new Error("Offer unavailable")
        const { data } = await response.json()
        if (typeof data?.price !== "number" || !Number.isFinite(data.price)) throw new Error("Offer unavailable")
        return { status: "open", price: data.price } as const
      })
      .then(result => {
        if (!controller.signal.aborted) setSettled({ key, result })
      })
      .catch(() => {
        if (!controller.signal.aborted) setSettled({ key, result: { status: "unavailable" } })
      })
    return () => controller.abort()
  }, [enabled, key, kind, slug])

  if (!enabled) return { status: "unavailable" }
  return settled?.key === key ? settled.result : { status: "loading" }
}
