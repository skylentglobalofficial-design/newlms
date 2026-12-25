import { ensureCsrfToken } from "./auth-api"
import { consentPayload } from "./policy"

type PayuCheckoutInput = {
  targetKind:"course"|"program"|"workshop"|"batch"
  courseId?:string
  batchId?:string
  targetSlug:string
  amount:number
  couponCode?:string
  phone:string
  guest:boolean
  guestName?:string
  guestEmail?:string
  collegeName?:string
}

/** Only invoke following explicit consent and a user payment action.
 * Server revalidates price, batch, capacity, consent and credentials. */
export async function startPayuCheckout({guest,guestName,guestEmail,...order}:PayuCheckoutInput):Promise<void>{
  const token=await ensureCsrfToken()
  const response=await fetch(guest?"/api/v1/payments/payu/guest-initiate":"/api/v1/payments/payu/initiate",{
    method:"POST",
    headers:{"Content-Type":"application/json","X-CSRF-Token":token},
    credentials:"include",
    body:JSON.stringify({...order,consent:consentPayload(),...(guest?{guestName,guestEmail}:{}),...(order.collegeName?{collegeName:order.collegeName}:{})}),
  })
  const payload=await response.json().catch(()=>({}))
  if(!response.ok)throw new Error(payload.error||"Unable to initiate checkout right now.")
  if(!["https://secure.payu.in/_payment","https://test.payu.in/_payment"].includes(payload.actionUrl)||!payload.params||typeof payload.params!=="object"||Array.isArray(payload.params))throw Error("Payment gateway could not be verified.")
  const form=document.createElement("form")
  form.method="POST";form.action=payload.actionUrl;form.acceptCharset="UTF-8"
  for(const [key,value] of Object.entries(payload.params)){
    // Do not coerce or normalize signed values. Browsers normalize CR/LF during form submission.
    if(typeof value!=="string"||/[\r\n]/.test(value))throw Error("Payment gateway could not be verified.")
    const input=document.createElement("input");input.type="hidden";input.name=key;input.value=value;form.appendChild(input)
  }
  document.body.appendChild(form)
  form.submit()
}
