import { useCallback, useEffect, useMemo, useState } from "react"
import { apiV1 } from "../lib/api-base"

export type OfferResult =
  | { status: "open"; price: number }
  | { status: "closed" | "unavailable" | "loading" }

export async function fetchPublicOffer(kind:"course"|"program",slug:string,signal:AbortSignal):Promise<OfferResult>{
  try{const query=new URLSearchParams({targetKind:kind,targetSlug:slug});const response=await fetch(`${apiV1()}/payments/offer?${query}`,{signal,cache:"no-store"});if(response.status===404)return {status:"closed"};if(!response.ok)throw Error("Offer unavailable");const {data}=await response.json();if(typeof data?.price!=="number"||!Number.isFinite(data.price)||data.price<=0)throw Error("Offer unavailable");return {status:"open",price:data.price}}catch{return {status:"unavailable"}}
}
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
    void fetchPublicOffer(request.kind,request.slug,controller.signal).then(result=>{if(!controller.signal.aborted)setSettled({request,result})})
    return () => controller.abort()
  }, [request])

  const result: OfferResult = !enabled ? { status: "unavailable" } :
    settled?.request === request ? settled.result : { status: "loading" }
  return { ...result, retry }
}

/** Fetch each open candidate once, including cards temporarily hidden by a filter. */
export function useCatalogueOffers(rows:readonly {key:string;slug:string;open:boolean;selection:{kind:"course"|"program"}}[],confirmed:boolean){
  const signature=JSON.stringify(rows.filter(row=>row.open).map(row=>({key:row.key,slug:row.slug,kind:row.selection.kind})))
  const [attempt,setAttempt]=useState(0)
  const request=useMemo(()=>({signature,confirmed,attempt}),[signature,confirmed,attempt])
  const [settled,setSettled]=useState<{request:typeof request;values:Record<string,OfferResult>}|null>(null)
  useEffect(()=>{
    if(!request.confirmed)return
    const controller=new AbortController()
    const targets=JSON.parse(request.signature) as {key:string;slug:string;kind:"course"|"program"}[]
    const run=async()=>{
      const values:Record<string,OfferResult>={}
      for(let i=0;i<targets.length&&!controller.signal.aborted;i+=6){
        const chunk=targets.slice(i,i+6)
        await Promise.all(chunk.map(async target=>{values[target.key]=await fetchPublicOffer(target.kind,target.slug,controller.signal)}))
        if(!controller.signal.aborted)setSettled({request,values:{...values}})
      }
    }
    void run();return()=>controller.abort()
  },[request])
  function get(row:{key:string;open:boolean}):OfferResult{return !confirmed?{status:"unavailable"}:!row.open?{status:"closed"}:settled?.request===request?settled.values[row.key]??{status:"loading"}:{status:"loading"}}
  return {get,retry:()=>setAttempt(v=>v+1)}
}
