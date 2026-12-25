import { courseRefund, liveRefund } from "@/lib/refund-copy"
import { ClosedBatch, VisitorEnquiry } from "../components/VisitorEnquiry"
import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { CareerHeader, CareerFooter, useLegacyPublicChrome } from "../components/CareerPublicChrome"
import { useAuth } from "../context/AuthContext"
import { startPayuCheckout } from "../lib/payu-checkout"
import { foundingOfferForSlug } from "../../server/src/lib/founding-offers"
import "./founding/FoundingLaunch.css"
import { TermsConsent } from "../components/legal/TermsConsent"
import {
  buildSkylentTiersForPrice,
  type SkylentTierId,
} from "../lib/enrolment-tiers"
import { courseCover } from "@/config/site-media"
import { Photo } from "./founding/CourseMedia"
import "./founding/CourseStudio.css"

type PublicCouponChip = {
  code: string
  discountType: "FLAT" | "PERCENT"
  discountValue: number
  counselorName: string
  applicableSlug: string
}

export default function CheckoutPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { user, ready } = useAuth()

  const kind = (
    params.get("kind") === "batch" ? "batch" : params.get("kind") === "program"
      ? "program"
      : params.get("kind") === "workshop"
        ? "workshop"
        : "course"
  ) as "course" | "program" | "workshop" | "batch"
  const slug = params.get("slug") ?? ""
  const founding = kind === "workshop" ? foundingOfferForSlug(slug) : undefined
  const campusPack = kind === "workshop" && slug === "campus-career-pack"
  const paymentStatus = params.get("payment")
  const courseId=kind==="batch"?params.get("courseId")??"":""
  const batchId=kind==="batch"?params.get("batchId")??"":""
  const returnPath = "/checkout?"+new URLSearchParams({kind,slug,...(kind==="batch"?{courseId,batchId}:{})})
  const [publicCoupons, setPublicCoupons] = useState<PublicCouponChip[]>([])
  const [quote, setQuote] = useState<{ key: string; title: string; price: number; tier: SkylentTierId; guestAvailable?:boolean; batch?:{courseSlug:string;courseId:string;batchId:string;startTime:string;endTime:string} } | null>(null)
  const [quoteError, setQuoteError] = useState<{ key: string; message: string } | null>(null)
  const [closedKey, setClosedKey] = useState("")
  const [quoteAttempt, setQuoteAttempt] = useState(0)
  const quoteKey = `${kind}:${slug}:${courseId}:${batchId}:${quoteAttempt}`
  const offer = quote?.key === quoteKey ? quote : null
  const canPayAsGuest=Boolean(founding||campusPack||(kind==="batch"&&offer?.guestAvailable))

  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/v1/payments/catalog-config", { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(payload => {
        if (Array.isArray(payload?.data?.publicCoupons)) setPublicCoupons(payload.data.publicCoupons)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!slug || paymentStatus === "pending") return
    const controller = new AbortController()
    const query = new URLSearchParams({ targetKind: kind, targetSlug: slug })
    if (kind==="batch"){
      if(![courseId,batchId].every(id=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))){
        setClosedKey(quoteKey);return
      }
      query.set("batchId",batchId);query.set("courseId",courseId)
    }
    if (founding||campusPack||kind==="batch") query.set("availability", "1")
    fetch(`/api/v1/payments/offer?${query}`, { signal: controller.signal })
      .then(async res => {
        const payload = await res.json()
        if (!res.ok) throw new Error(payload.error || "Purchase availability could not be checked.")
        if (controller.signal.aborted) return
        if ((founding||campusPack||kind==="batch") && payload.data === null) {
          setClosedKey(quoteKey)
          setQuote(null)
          return
        }
        if(kind==="batch" && (payload.data?.batch?.batchId!==batchId||payload.data.batch.courseId!==courseId||payload.data.batch.courseSlug!==slug)){
          throw Error("Please reopen your course and confirm the batch.")
        }
        setClosedKey("")
        if (founding && payload.data?.price !== founding.fee) throw new Error("Founding fee could not be verified. Contact Skylent before paying.")
        if (campusPack && payload.data?.price !== 999) throw new Error("Career Pack fee could not be verified. Contact Skylent before paying.")
        if (!controller.signal.aborted) setQuote({ key: quoteKey, ...payload.data })
      })
      .catch(error => {
        if (!controller.signal.aborted) setQuoteError({ key: quoteKey, message: error.message })
      })
    return () => controller.abort()
  }, [slug, kind, courseId,batchId,quoteKey, paymentStatus, founding, campusPack])

  const catalogItem = { title: offer?.title ?? "" }
  const selectedTier = useMemo(() => {
    const tiers = buildSkylentTiersForPrice(0)
    const plan = tiers.find(tier => tier.id === offer?.tier) ?? tiers[0]
    return { ...plan, price: offer?.price ?? 0 }
  }, [offer])

  const [couponInput, setCouponInput] = useState("")
  const [validatingCoupon, setValidatingCoupon] = useState(false)
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string
    discountAmount: number
    key: string
  } | null>(null)
  const [couponMessage, setCouponMessage] = useState<{ text: string; ok: boolean } | null>(null)

  const [guestPhone, setGuestPhone] = useState("")
  const [guestName,setGuestName]=useState("")
  const [guestEmail,setGuestEmail]=useState("")
  const legacyChrome=useLegacyPublicChrome()
  const [submitting, setSubmitting] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [triedWithoutTerms, setTriedWithoutTerms] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(()=>{setAccepted(false);setTriedWithoutTerms(false);setError(null)},[quoteKey])

  const subtotal = selectedTier.price
  const applicableCoupon = appliedCoupon?.key === quoteKey ? appliedCoupon : null
  const discount = applicableCoupon ? Math.min(subtotal - 1, applicableCoupon.discountAmount) : 0
  const totalPayable = Math.max(1, subtotal - discount)

  async function applyCouponCode(rawCode: string) {
    const code = rawCode.trim().toUpperCase()
    setCouponInput(code)
    if (!code) {
      setAppliedCoupon(null)
      setCouponMessage(null)
      return
    }
    setValidatingCoupon(true)
    setCouponMessage(null)
    try {
      const res = await fetch("/api/v1/payments/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          code,
          slug,
          targetKind: kind,
        }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok || !payload?.data?.valid) {
        setAppliedCoupon(null)
        setCouponMessage({
          text: payload?.error || "Invalid or expired discount code.",
          ok: false,
        })
        return
      }
      const d = payload.data
      setAppliedCoupon({
        code: d.code,
        discountAmount: d.discountAmount,
        key: quoteKey,
      })
      setCouponMessage({
        text: `✓ Discount code ${d.code} applied! You saved ₹${Number(d.discountAmount).toLocaleString("en-IN")}.`,
        ok: true,
      })
    } catch {
      setCouponMessage({ text: "Could not verify discount code right now.", ok: false })
    } finally {
      setValidatingCoupon(false)
    }
  }

  async function handleProceedToCheckout() {
    if (submitting || validatingCoupon || !offer || !ready) return
    if (!user && !canPayAsGuest) {
      navigate("/login?returnTo=" + encodeURIComponent(returnPath), {
        state: { returnTo: returnPath, orderPreview: { title: offer.title, price: offer.price } },
      })
      return
    }
    setError(null)
    if (!accepted) {
      setTriedWithoutTerms(true)
      return
    }
    const phone = guestPhone.replace(/\D/g, "").slice(-10)
    if (phone.length !== 10) {
      setError("Enter a valid 10-digit mobile number.")
      return
    }

    if(!user&&(!guestName.trim()||guestName.trim().length>120||!/^\S+@\S+\.\S+$/.test(guestEmail.trim())||guestEmail.length>200)){setError("Enter your name and valid email address.");return}
    setSubmitting(true)
    try {
      let amount = totalPayable
      if (founding?.key === "deployment") {
        const creditEmail = (user?.email || guestEmail).trim()
        if (creditEmail) {
          const credit = await fetch("/api/v1/payments/career-pack-credit?" + new URLSearchParams({ email: creditEmail }), { cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null)
          if (credit?.data?.eligible) amount = credit.data.net
        }
      }
      await startPayuCheckout({
        targetKind:kind,targetSlug:slug,...(kind==="batch"?{courseId,batchId}:{}),amount,couponCode:applicableCoupon?.code,phone,
        guest:!user,guestName:guestName.trim(),guestEmail:guestEmail.trim(),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to payment gateway.")
      setSubmitting(false)
    }
  }

  if(paymentStatus==="received")return <div className="checkout-brand checkout-brand-founding"><CareerHeader/><main style={{maxWidth:680,margin:"auto",padding:"60px 24px"}}><h1>Review your payment & account</h1><p>Sign in with the email used at checkout. If you are new to Skylent, use the secure password setup email or Forgot password to access your account.</p><p>If your registration is not visible, contact support@skylent.live with reference {params.get("reference")}. Do not pay again until the first payment is confirmed.</p><Link className="sk-btn sk-btn-primary" to="/login">Sign in</Link> <Link className="sk-btn sk-btn-secondary" to="/sprint">View sprints</Link></main><CareerFooter/></div>
  if(kind==="batch"&&closedKey===quoteKey&&paymentStatus!=="pending"){
    return <div className="fl portal"><CareerHeader/><main className="order-main"><div className="portal-width order-grid">
      <div><h1>Batch closed</h1><p>Request enrolment for the next batch. No payment or seat reservation.</p>
      <Link className="pc-link" to={"/programmes/"+encodeURIComponent(slug)}>View the course →</Link></div>
      <aside className="pricing-card"><VisitorEnquiry intent="enrolment" interest={slug}/></aside>
    </div></main><CareerFooter/></div>
  }
  if (founding && closedKey === quoteKey && paymentStatus !== "pending") {
    return <div className="fl">
      <CareerHeader/>
      <main id="main-content" className="fl-subpage batch-page">
        <div className="fl-wrap"><ClosedBatch offer={founding}/></div>
      </main>
      <CareerFooter focused/>
    </div>
  }

  if (paymentStatus === "pending" || !offer) {
    const pending = paymentStatus === "pending"
    const reference = params.get("reference")
    const failure = !slug ? "Choose a course or event from the catalogue." : quoteError?.key === quoteKey ? quoteError.message : null
    return (
      <div className={"checkout-brand"+(founding?" checkout-brand-founding":"")} style={{minHeight:"100vh",background:"#fff"}}>{!legacyChrome&&<CareerHeader/>}<main className={"checkout-brand checkout-brand-status"+(founding?" checkout-brand-founding":"")} style={{ padding: "clamp(24px, 6vw, 80px)", maxWidth: 680, marginInline: "auto" }}>
        <h1>{pending ? "Payment needs review" : failure ? "Checkout unavailable" : "Checking your order…"}</h1>
        {pending ? <p>If you were charged, email <a href="mailto:support@skylent.live">support@skylent.live</a>{reference ? <> with reference <strong>{reference}</strong></> : null}. Wait for confirmation before paying again.</p> : <p role="status">{failure || "Checking price and availability with Skylent."}</p>}
        {!pending && slug && failure ? <button type="button" className="sk-btn sk-btn-primary" onClick={() => { setQuote(null); setQuoteError(null); setQuoteAttempt(value => value + 1) }}>Check fee again</button> : null}
        <Link className="sk-btn sk-btn-secondary" to={founding ? "/sprint?track="+founding.key : kind === "workshop" ? "/events" : "/programmes"}>Back to {founding ? "founding sprints" : kind === "workshop" ? "events" : "courses"}</Link>
      </main>{!legacyChrome&&<CareerFooter/>}</div>
    )
  }
  const backHref =
    kind==="batch"?"/programmes/"+encodeURIComponent(slug):founding ? "/sprint?track="+founding.key : kind === "workshop"
      ? `/events/${slug}`
      : user
        ? `/dashboard/student?tab=explore`
        : kind === "program"
          ? `/programmes/${slug}`
          : `/programmes/${slug}`

  const amount=(value:number)=>"₹"+value.toLocaleString("en-IN")
  return <div className="fl portal">
    <CareerHeader/>
    <main className="order-main" id="main-content">
      <div className="portal-width">
        <Link to={backHref} className="fl-text-link">← Back to programme</Link>
        <div className="order-grid">
          <div>
            <p className="portal-label">Order details · {founding?.duration ?? kind}</p>
            <h1>{offer.title}</h1>
            {offer.batch&&<p className="batch-dates" data-batch={offer.batch.batchId}>
              {new Date(offer.batch.startTime).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"})}
              {" – "}{new Date(offer.batch.endTime).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"})}
              {" · Starts at "}{new Date(offer.batch.startTime).toLocaleTimeString("en-IN",{timeStyle:"short",timeZone:"Asia/Kolkata"})} IST
            </p>}
            <Photo src={courseCover(slug,offer.title)} eager/>
            <p className="programme-fee">{amount(subtotal)}</p>
            <p>One-time fee · Inclusive of taxes</p>
            {(founding||offer.batch||kind==="course")&&<p className="refund-note">{founding||offer.batch ? liveRefund : courseRefund}</p>}
            <Link to="/terms#enrolment" className="pc-link">Payment and refund terms →</Link>
          </div>
          <form className="pricing-card" onSubmit={event=>{event.preventDefault();void handleProceedToCheckout()}}>
            <h2>Learner details</h2>
            {user || canPayAsGuest ? <>
              {user?<p>Access will be linked to <strong>{user.email}</strong>.</p>:<>
                <p>Use the email you’ll verify for access after payment.</p>
                <label>Full name<input id="checkout-name" required autoComplete="name" maxLength={120} value={guestName} onChange={e=>setGuestName(e.target.value)}/></label>
                <label>Email<input id="checkout-email" required type="email" autoComplete="email" maxLength={200} value={guestEmail} onChange={e=>setGuestEmail(e.target.value)}/></label>
              </>}
              <label>Mobile number<input id="checkout-phone" type="tel" autoComplete="tel" value={guestPhone} onChange={e=>setGuestPhone(e.target.value)} maxLength={24} required/></label>
              <TermsConsent checked={accepted} onChange={setAccepted} showError={triedWithoutTerms} action="paying"/>
            </>:<p>Sign in to link this order to your Skylent account.</p>}
            {!founding&&!offer.batch&&<details>
              <summary>Discount code</summary>
              <label>Code<input id="checkout-coupon-input" value={couponInput} onChange={e=>setCouponInput(e.target.value.toUpperCase())}/></label>
              <button type="button" className="fl-text-link" disabled={validatingCoupon} onClick={()=>void applyCouponCode(couponInput)}>Apply code</button>
              {publicCoupons.filter(c=>c.applicableSlug==="ALL"||c.applicableSlug===slug).map(c=>
                <button key={c.code} type="button" className="programme-badge" disabled={validatingCoupon} onClick={()=>void applyCouponCode(c.code)}>{c.code}</button>)}
              {couponMessage&&<p role="status">{couponMessage.text}</p>}
            </details>}
            {discount>0&&<p>Discount · −{amount(discount)}</p>}
            <div className="order-total">Total <strong>{amount(totalPayable)}</strong></div>
            {error&&<p role="alert">{error}</p>}
            <button type="submit" className="portal-button" disabled={submitting||validatingCoupon||!ready}>{submitting?"Opening PayU…":user||canPayAsGuest?"Proceed to PayU →":"Sign in to continue"}</button>
            <p className="course-note">Payment is completed on PayU. Your place is confirmed only after payment verification.</p>
          </form>
        </div>
      </div>
    </main>
    <CareerFooter/>
  </div>
}
