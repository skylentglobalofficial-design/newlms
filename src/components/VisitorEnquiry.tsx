import { useRef, useState, type FormEvent } from "react"
import { TermsConsent } from "./legal/TermsConsent"
import { enquiryErrorMessage, sendEnquiry } from "@/lib/skylent-api"
import { FOUNDER_WHATSAPP } from "../../server/src/lib/portal-info"
import type { FoundingOffer } from "../../server/src/lib/founding-offers"
import "./VisitorEnquiry.css"

type Props = { interest:string; programmeSlug?:string; intent?:"enrolment"|"education"|"access"; campus?:boolean }

function CallbackInterest({interest,options}:{interest:string;options:readonly string[]}) {
  const [other,setOther]=useState(false)
  return <>
    <label>Interest
      <select name={other?undefined:"interest"} defaultValue={interest} onChange={event=>setOther(event.target.value==="")}>
        <option>{interest}</option>
        {options.map(option=><option key={option}>{option}</option>)}
        <option value="">Other</option>
      </select>
    </label>
    {other&&<label>Your interest<input name="interest" required maxLength={200}/></label>}
  </>
}

export function VisitorEnquiry({interest,programmeSlug,intent,campus=false,interestOptions}:Props & {interestOptions?:readonly string[]}) {
  const education=intent==="education"
  const label=education?"Register Enrolment Interest":intent?"Send enrolment request":"Send enquiry"
  const [call,setCall]=useState(!intent)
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
    const reason=programmeSlug?"Next batch request":intent==="access"?"Course access request":intent?"Free batch updates":"Callback request"
    const subject=field("interest")+(programmeSlug?" (/"+programmeSlug+")":"")
    try{
      const result=await sendEnquiry({
        kind:campus?"institution":"enquiry", name:field("name"), email:field("email"),
        phone:field("phone")||undefined, acceptedTerms:true,
        message:reason+": "+subject+(call&&intent?" · Please call me.":""),
      })
      if(!result?.id)throw new Error("No reference was returned. Please check with Skylent.")
      setReference(result.id)
    }catch(reason){setError(enquiryErrorMessage(reason))}
    finally{busy.current=false;setPending(false)}
  }
  return <div className="visitor-enquiry">
    {reference?<p className="fl-success" role="status">
      Request received. Reference <strong>{reference}</strong>. {intent&&"No seat has been reserved."}
    </p>:<form onSubmit={submit} aria-busy={pending} aria-label={education?"Register Enrolment Interest":intent?"Enrolment request":"Request a callback"}>
      {intent==="enrolment"&&<p className="request-disclosure">Enrolment request — no payment charged yet. Our team will confirm your batch slot.</p>}
      {intent==="access"&&<p className="request-disclosure">Access request only. No payment or reservation. We’ll email you when access opens.</p>}
      {intent==="enrolment"&&<small>No seat is reserved by this request.</small>}
      <label>Full name<input name="name" required maxLength={120} autoComplete="name"/></label>
      <label>Email<input name="email" type="email" required maxLength={200} autoComplete="email"/></label>
      {intent&&<label>Preferred reply
        <select value={call?"call":"email"} onChange={event=>setCall(event.target.value==="call")}>
          <option value="email">Email</option><option value="call">Phone call</option>
        </select>
      </label>}
      {call&&<label>Phone for a callback<input name="phone" type="tel" required pattern=".*[0-9].*" maxLength={20} autoComplete="tel"/></label>}
      {programmeSlug&&<input type="hidden" name="programmeSlug" value={programmeSlug}/>}
      {intent?<input type="hidden" name="interest" value={interest}/>:
        interestOptions?<CallbackInterest interest={interest} options={interestOptions}/>:
        <label>Interest<input name="interest" required maxLength={200} defaultValue={interest.slice(0,200)}/></label>}
      <TermsConsent checked={accepted} onChange={setAccepted} action="sending your request"/>
      {error&&<p role="alert" className="fl-error">{error}</p>}
      <button className="fl-button" disabled={pending||!accepted} type="submit">
        {pending?"Sending…":label} <span aria-hidden="true">→</span>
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
  const when=date??(offer.key==="applied"?"3–4 Jan 2027 · Sat–Sun · ₹499 · 15 Seats Open":"Starts 3 Jan 2027")
  const interest=offer.title+" · "+when
  return <div className="closed-batch" id="updates">
    <div>
      <p className="fl-kicker">Registrations are currently closed</p>
      <h1>{offer.title}</h1>
      <p className="batch-timing">{when} · Expected fee ₹{offer.fee.toLocaleString("en-IN")}</p>
      <p>Sales not open yet — no seat reserved</p>
    </div>
    <div className="fl-panel fl-lead">
      <h2>Request enrolment</h2>
      <VisitorEnquiry key={interest} interest={interest} intent="enrolment"/>
      <a className="fl-text-link" target="_blank" rel="noopener noreferrer"
         href={FOUNDER_WHATSAPP+"?text="+encodeURIComponent("Please send me updates about "+interest)}>WhatsApp enquiry ↗</a>
    </div>
  </div>
}
