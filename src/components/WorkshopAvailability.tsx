import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { foundingOfferForKey, type FoundingOffer } from "../../server/src/lib/founding-offers"

type ConfirmedBatch={title:string;startTime:string;endTime:string;hostName:string;description:string;isOnline:boolean;location:string|null}
export function useConfirmedBatch(offer:FoundingOffer){
  const [attempt,setAttempt]=useState(0)
  const [state,setState]=useState<{slug:string;batch:ConfirmedBatch|null;loading:boolean}>({slug:"",batch:null,loading:true})
  useEffect(()=>{
    let controller:AbortController
    setState({slug:offer.slug,batch:null,loading:true})
    const check=async()=>{
      controller?.abort()
      controller=new AbortController()
      const {signal}=controller
      try{
        const params=new URLSearchParams({targetKind:"workshop",targetSlug:offer.slug,availability:"1"})
        const quote=await fetch("/api/v1/payments/offer?"+params,{signal,cache:"no-store"})
        if(!quote.ok)throw new Error("Not open")
        const data=(await quote.json()).data
        if(data?.price!==offer.fee)throw new Error("Fee mismatch")
        const event=await fetch("/api/v1/events/"+encodeURIComponent(offer.slug),{signal,cache:"no-store"})
        if(!event.ok)throw new Error("No batch")
        const batch=(await event.json()).data
        if(batch?.slug!==offer.slug||batch.foundingCheckoutOpen!==true||batch.status!=="PUBLISHED"||batch.foundingFee!==offer.fee||!batch.hostName?.trim()||Date.parse(batch.endTime)<=Date.parse(batch.startTime)||typeof batch.description!=="string"||!Number.isFinite(Date.parse(batch.startTime))||!Number.isFinite(Date.parse(batch.endTime))||Date.parse(batch.startTime)<=Date.now())throw new Error("No confirmed batch")
        if(!signal.aborted)setState({slug:offer.slug,batch,loading:false})
      }catch{if(!signal.aborted)setState({slug:offer.slug,batch:null,loading:false})}
    }
    void check()
    window.addEventListener("focus",check)
    const timer=window.setInterval(()=>{if(!document.hidden)void check()},60000)
    return ()=>{controller.abort();window.removeEventListener("focus",check);window.clearInterval(timer)}
  },[offer,attempt])
  const current=state.slug===offer.slug?state:{slug:offer.slug,batch:null,loading:true}
  return {...current,retry:()=>{setState({slug:offer.slug,batch:null,loading:true});setAttempt(value=>value+1)}}
}

// All workshop calls to action in the same portal share one availability check.
// Until both publication and checkout are confirmed, only offer free updates.
const WorkshopOpen = createContext(false)
export function WorkshopAvailability({ children }: { children:ReactNode }) {
  const {batch}=useConfirmedBatch(foundingOfferForKey("applied"))
  return <WorkshopOpen.Provider value={Boolean(batch)}>{children}</WorkshopOpen.Provider>
}

export function useWorkshopCheckout(){
  return useContext(WorkshopOpen) ? "/checkout?kind=workshop&slug="+foundingOfferForKey("applied").slug : null
}

export function WorkshopLabel({compact=false}:{compact?:boolean}) {
  const open=useContext(WorkshopOpen)
  if(!open)return compact?"Join free waitlist":"Get workshop updates"
  return "Enroll Now · ₹"+foundingOfferForKey("applied").fee
}
