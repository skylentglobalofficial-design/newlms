import { useRef, useState, type FormEvent } from "react"
import { TermsConsent } from "./legal/TermsConsent"
import { enquiryErrorMessage, sendEnquiry } from "@/lib/skylent-api"
import { FOUNDER_WHATSAPP } from "../../server/src/lib/portal-info"
import type { FoundingOffer } from "../../server/src/lib/founding-offers"
import "./VisitorEnquiry.css"

type Props = { interest:string; waitlist?:boolean; campus?:boolean }

export function VisitorEnquiry({interest,waitlist=false,campus=false}:Props) {
  const [accepted,setAccepted]=useState(false)
  const [pending,setPending]=useState(false)
  const [error,setError]=useState("")
  const [reference,setReference]=useState("")
  const busy=useRef(false)

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy.current||!accepted)return
    const form=new FormData(event.currentTarget)
    const field=(key:string)=>String(form.get(key)??"").trim()
    if(!field("name")||!field("interest"))return setError("Enter your name and area of interest.")
    busy.current=true
    setPending(true)
    setError("")
    try{
      const result=await sendEnquiry({
        kind:campus?"institution":"enquiry", name:field("name"), email:field("email"),
        phone:field("phone")||undefined, acceptedTerms:true,
        message:(waitlist?"Free batch updates: ":"Callback request: ")+field("interest"),
      })
      if(!result?.id)throw new Error("No reference was returned. Please check with Skylent.")
      setReference(result.id)
    }catch(reason){setError(enquiryErrorMessage(reason))}
    finally{busy.current=false;setPending(false)}
  }
  return <div className="visitor-enquiry">
    {reference?<p className="fl-success" role="status">
      Request received. Reference <strong>{reference}</strong>. {waitlist&&"No seat has been reserved."}
    </p>:<form onSubmit={submit} aria-busy={pending} aria-label={waitlist?"Free waitlist":"Request a callback"}>
      <label>Full name<input name="name" required maxLength={120} autoComplete="name"/></label>
      <label>Email<input name="email" type="email" required maxLength={200} autoComplete="email"/></label>
      <label>Phone for a callback (optional)<input name="phone" type="tel" maxLength={20} autoComplete="tel"/></label>
      {waitlist?<input type="hidden" name="interest" value={interest}/>:
        <label>Interest<input name="interest" required maxLength={200} defaultValue={interest.slice(0,200)}/></label>}
      <TermsConsent checked={accepted} onChange={setAccepted} action="sending your request"/>
      {error&&<p role="alert" className="fl-error">{error}</p>}
      <button className="fl-button" disabled={pending||!accepted} type="submit">
        {pending?"Sending…":waitlist?"Join free waitlist":"Send enquiry"} <span aria-hidden="true">→</span>
      </button>
    </form>}
  </div>
}

export function Callback({interest,campus}:Props) {
  const [opened,setOpened]=useState(false)
  return <details className="visitor-callback" onToggle={event=>{if(event.currentTarget.open)setOpened(true)}}>
    <summary>Request a callback</summary>
    {opened&&<VisitorEnquiry key={interest} interest={interest} campus={campus}/>}
  </details>
}

export function ClosedBatch({offer,date}:{offer:FoundingOffer;date?:string}){
  const when=date??(offer.key==="applied"?"26–27 Dec 2026":"Starts 3 Jan 2027")
  const interest=offer.title+" · "+when
  return <div className="closed-batch" id="updates">
    <div>
      <p className="fl-kicker">Registrations are currently closed</p>
      <h1>{offer.title}</h1>
      <p className="batch-timing">{when} · Expected fee ₹{offer.fee.toLocaleString("en-IN")}</p>
      <p>Sales not open yet — no seat reserved</p>
    </div>
    <div className="fl-panel fl-lead">
      <h2>{offer.key==="applied"?"Get workshop updates":"Get sprint updates"}</h2>
      <VisitorEnquiry key={interest} interest={interest} waitlist/>
      <a className="fl-text-link" target="_blank" rel="noopener noreferrer"
         href={FOUNDER_WHATSAPP+"?text="+encodeURIComponent("Please send me updates about "+interest)}>WhatsApp enquiry ↗</a>
    </div>
  </div>
}
