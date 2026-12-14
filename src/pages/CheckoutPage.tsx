import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { CareerHeader, CareerFooter, useLegacyPublicChrome } from "../components/CareerPublicChrome"
import { useAuth } from "../context/AuthContext"
import { ensureCsrfToken } from "../lib/auth-api"
import { consentPayload } from "../lib/policy"
import { foundingOfferForSlug } from "../../server/src/lib/founding-offers"
import "./founding/FoundingLaunch.css"
import { TermsConsent } from "../components/legal/TermsConsent"
import {
  buildSkylentTiersForPrice,
  type SkylentTierId,
} from "../lib/enrolment-tiers"
import analyticsVisual from "@/assets/site/home/program-analytics-800.webp"
import productVisual from "@/assets/site/home/program-product-800.webp"
import scienceVisual from "@/assets/site/degree-computing.jpg"
import webVisual from "@/assets/site/home/program-web-800.webp"
import aiVisual from "@/assets/site/program-ai.jpg"
import sqlVisual from "@/assets/site/program-library.jpg"

function resolveThumbnail(slug: string): string {
  if (slug.includes("product")) return productVisual
  if (slug.includes("python") || slug.includes("sql")) return sqlVisual
  if (slug.includes("science")) return scienceVisual
  if (slug.includes("full-stack") || slug.includes("web")) return webVisual
  if (slug.includes("generative") || slug.includes("ai")) return aiVisual
  return analyticsVisual
}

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
    params.get("kind") === "program"
      ? "program"
      : params.get("kind") === "workshop"
        ? "workshop"
        : "course"
  ) as "course" | "program" | "workshop"
  const slug = params.get("slug") ?? ""
  const founding = kind === "workshop" ? foundingOfferForSlug(slug) : undefined
  const paymentStatus = params.get("payment")
  const returnPath = `/checkout?kind=${encodeURIComponent(kind)}&slug=${encodeURIComponent(slug)}`
  const [publicCoupons, setPublicCoupons] = useState<PublicCouponChip[]>([])
  const [quote, setQuote] = useState<{ key: string; title: string; price: number; tier: SkylentTierId } | null>(null)
  const [quoteError, setQuoteError] = useState<{ key: string; message: string } | null>(null)
  const [quoteAttempt, setQuoteAttempt] = useState(0)
  const quoteKey = `${kind}:${slug}:${quoteAttempt}`
  const offer = quote?.key === quoteKey ? quote : null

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
    fetch(`/api/v1/payments/offer?${query}`, { signal: controller.signal })
      .then(async res => {
        const payload = await res.json()
        if (!res.ok) throw new Error(payload.error || "Purchase availability could not be checked.")
        if (founding && payload.data?.price !== founding.fee) throw new Error("Founding fee could not be verified. Contact Skylent before paying.")
        if (!controller.signal.aborted) setQuote({ key: quoteKey, ...payload.data })
      })
      .catch(error => {
        if (!controller.signal.aborted) setQuoteError({ key: quoteKey, message: error.message })
      })
    return () => controller.abort()
  }, [slug, kind, quoteKey, paymentStatus, founding])

  const catalogItem = { title: offer?.title ?? "" }
  const selectedTier = useMemo(() => {
    const tiers = buildSkylentTiersForPrice(0)
    const plan = tiers.find(tier => tier.id === offer?.tier) ?? tiers[0]
    return { ...plan, price: offer?.price ?? 0 }
  }, [offer])

  const planBadgeLabel =
    kind === "workshop"
      ? founding ? "Founding sprint registration" : "Workshop registration"
      : selectedTier.id === "certificate"
        ? "Skill Course · Recorded + Live SkyLab Plan"
        : "Pro Programme"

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
    if (!user && !founding) {
      navigate(`/login?returnTo=${encodeURIComponent(returnPath)}`)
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
      const token = await ensureCsrfToken()
      const res = await fetch(user?"/api/v1/payments/payu/initiate":"/api/v1/payments/payu/guest-initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
        credentials: "include",
        body: JSON.stringify({
          targetKind: kind,
          targetSlug: slug,
          amount: totalPayable,
          couponCode: applicableCoupon?.code,
          consent: consentPayload(),
          phone,
          ...(!user?{guestName:guestName.trim(),guestEmail:guestEmail.trim()}:{}),
        }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(payload.error || "Unable to initiate checkout right now.")
      }

      if(!["https://secure.payu.in/_payment","https://test.payu.in/_payment"].includes(payload.actionUrl)||!payload.params)throw Error("Payment gateway could not be verified.")
      const form = document.createElement("form")
      form.method = "POST"
      form.action = payload.actionUrl
      for (const [k, v] of Object.entries(payload.params)) {
        const input = document.createElement("input")
        input.type = "hidden"
        input.name = k
        input.value = String(v ?? "")
        form.appendChild(input)
      }
      document.body.appendChild(form)
      form.submit()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect to payment gateway.")
      setSubmitting(false)
    }
  }

  if(paymentStatus==="received")return <div className="checkout-brand checkout-brand-founding"><CareerHeader/><main style={{maxWidth:680,margin:"auto",padding:"60px 24px"}}><h1>Review your payment & account</h1><p>Sign in with the email used at checkout. If you are new to Skylent, use the secure password setup email or Forgot password to access your account.</p><p>If your registration is not visible, contact support@skylent.live with reference {params.get("reference")}. Do not pay again until the first payment is confirmed.</p><Link className="sk-btn sk-btn-primary" to="/login">Sign in</Link> <Link className="sk-btn sk-btn-secondary" to="/sprint">View sprints</Link></main><CareerFooter/></div>
  if (paymentStatus === "pending" || !offer) {
    const pending = paymentStatus === "pending"
    const reference = params.get("reference")
    const failure = !slug ? "Choose a course or event from the catalogue." : quoteError?.key === quoteKey ? quoteError.message : null
    return (
      <div className={"checkout-brand"+(founding?" checkout-brand-founding":"")} style={{minHeight:"100vh",background:"#fff"}}>{!legacyChrome&&<CareerHeader/>}<main className={"checkout-brand checkout-brand-status"+(founding?" checkout-brand-founding":"")} style={{ padding: "clamp(24px, 6vw, 80px)", maxWidth: 680, marginInline: "auto" }}>
        <h1>{pending ? "Payment needs review" : failure ? "Checkout unavailable" : "Checking your order…"}</h1>
        {pending ? <p>If you were charged, email <a href="mailto:support@skylent.live">support@skylent.live</a>{reference ? <> with reference <strong>{reference}</strong></> : null}. Wait for confirmation before paying again.</p> : <p role="status">{failure || "Checking price and availability with Skylent."}</p>}
        {!pending && slug && failure ? <button type="button" className="sk-btn sk-btn-primary" onClick={() => { setQuote(null); setQuoteError(null); setQuoteAttempt(value => value + 1) }}>Check fee again</button> : null}
        <Link className="sk-btn sk-btn-secondary" to={founding ? "/sprint?track="+founding.key : kind === "workshop" ? "/events" : "/courses"}>Back to {founding ? "founding sprints" : kind === "workshop" ? "events" : "courses"}</Link>
      </main>{!legacyChrome&&<CareerFooter/>}</div>
    )
  }
  const backHref =
    founding ? "/sprint?track="+founding.key : kind === "workshop"
      ? `/events/${slug}`
      : user
        ? `/dashboard/student?tab=explore`
        : kind === "program"
          ? `/programmes/${slug}`
          : `/courses/${slug}`

  return (
    <div className={"checkout-brand"+(founding?" checkout-brand-founding":"")}
      style={{
        minHeight: "100vh",
        background: "var(--sk-public-wash)",
        color: "var(--sk-public-ink)",
        fontFamily: "var(--font-body, Inter, system-ui, sans-serif)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Shared public navigation; preserve native and legacy regression shell. */}
      {!legacyChrome?<CareerHeader/>:<header
        style={{
          background: "var(--sk-public-paper)",
          color: "var(--sk-public-ink)",
          borderBottom: "1px solid var(--sk-public-line)",
          flexWrap: "wrap",
          padding: "14px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <Link
          to={user ? "/dashboard/student" : "/"}
          className="checkout-brand-lockup"
          style={{
            fontFamily: "var(--skylent-font-heading, var(--font-display))",
            fontSize: 19,
            fontWeight: 650,
            letterSpacing: "-0.035em",
            color: "var(--sk-public-ink)",
            textDecoration: "none",
          }}
        >
          <img src="/skylent-teal-mark.svg" alt="" aria-hidden="true" width={28} height={28} />Skylent
        </Link>

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            color: "#276445",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm-1.06 13.54L7.4 12l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41-5.64 5.66z" />
          </svg>
          <span>Payment via PayU</span>
        </div>
      </header>}

      {/* Main Centered Single-Card Order Details */}
      <main
        style={{
          flex: 1,
          maxWidth: 520,
          width: "100%",
          margin: "0 auto",
          padding: "20px 16px 48px",
          boxSizing: "border-box",
        }}
      >
        <Link
          to={backHref}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            color: "var(--sk-public-ink)",
            fontSize: 14,
            fontWeight: 700,
            textDecoration: "none",
            marginBottom: 14,
          }}
        >
          ← Back
        </Link>

        {paymentStatus === "cancelled" || paymentStatus === "failed" ? (
          <div
            role="status"
            style={{
              padding: "12px 16px",
              borderRadius: 12,
              background: "#fffbeb",
              border: "1px solid #fde68a",
              color: "#92400e",
              fontSize: 13,
              fontWeight: 700,
              marginBottom: 16,
            }}
          >
            Payment was not completed. Review your order before trying again.
          </div>
        ) : null}

        <section
          aria-labelledby="checkout-order-title"
          style={{
            background: "var(--sk-public-paper)",
            borderRadius: 16,
            border: "1px solid var(--sk-public-line)",
            boxShadow: "0 18px 42px -16px rgba(15, 23, 42, 0.12)",
            padding: "24px 22px",
            boxSizing: "border-box",
            display: "grid",
            gap: 18,
          }}
        >
          <h1
            id="checkout-order-title"
            style={{
              margin: 0,
              textAlign: "center",
              fontSize: 21,
              fontWeight: 600,
              color: "var(--sk-public-ink)",
              fontFamily: "var(--font-display)",
            }}
          >
            Order Details
          </h1>

          {/* Selected Course + Selected Plan Summary Row (No duplicate 3-tier list!) */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              paddingBottom: 16,
              borderBottom: "1px solid var(--sk-public-wash)",
            }}
          >
            <img
              src={resolveThumbnail(slug)}
              alt={catalogItem.title}
              style={{
                width: 96,
                height: 64,
                objectFit: "cover",
                borderRadius: 10,
                border: "1px solid var(--sk-public-line)",
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong
                style={{
                  display: "block",
                  fontSize: 15.5,
                  fontWeight: 600,
                  color: "var(--sk-public-ink)",
                  lineHeight: 1.3,
                  marginBottom: 4,
                }}
              >
                {catalogItem.title}
              </strong>
              <span
                style={{
                  display: "inline-block",
                  fontSize: 11.5,
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: 6,
                  background: "var(--sk-public-tint)",
                  color: "var(--sk-public-brand)",
                  marginBottom: 4,
                }}
              >
                {planBadgeLabel}
              </span>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <strong style={{ fontSize: 16, color: "var(--sk-public-ink)" }}>
                  ₹{subtotal.toLocaleString("en-IN")}
                </strong>

              </div>
            </div>
          </div>

          {/* Founding sprint fees are fixed; legacy coupons are not advertised on these offers. */}
          {!founding && <div>
            <label
              htmlFor="checkout-coupon-input"
              style={{
                display: "block",
                fontSize: 13,
                fontWeight: 700,
                color: "var(--sk-public-ink)",
                marginBottom: 6,
              }}
            >
              Discount Code
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                id="checkout-coupon-input"
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Enter Code Here"
                style={{
                  flex: 1,
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--sk-public-strong-line)",
                  fontSize: 13.5,
                  color: "var(--sk-public-ink)",
                  background: "var(--sk-public-paper)",
                  fontWeight: 700,
                }}
              />
              <button
                type="button"
                disabled={validatingCoupon}
                onClick={() => void applyCouponCode(couponInput)}
                style={{
                  padding: "10px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: "var(--sk-public-brand)",
                  color: "#ffffff",
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: validatingCoupon ? "wait" : "pointer",
                }}
              >
                {validatingCoupon ? "…" : "Apply"}
              </button>
            </div>

            {publicCoupons.length > 0 ? (
              <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                {publicCoupons
                  .filter((c) => c.applicableSlug === "ALL" || c.applicableSlug === slug)
                  .map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => void applyCouponCode(c.code)}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 999,
                        border: appliedCoupon?.code === c.code ? "1.5px solid #059669" : "1px dashed var(--sk-public-brand)",
                        background: appliedCoupon?.code === c.code ? "#ecfdf5" : "var(--sk-public-tint)",
                        color: appliedCoupon?.code === c.code ? "#047857" : "var(--sk-public-brand)",
                        fontSize: 11.5,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {c.code} ({c.discountType === "PERCENT" ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`})
                    </button>
                  ))}
              </div>
            ) : null}

            {couponMessage ? (
              <p
                style={{
                  margin: "6px 0 0",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: couponMessage.ok ? "#15803d" : "#dc2626",
                }}
              >
                {couponMessage.text}
              </p>
            ) : null}
          </div>}

          {/* Guest Contact Inputs if not signed in */}
          {user || founding ? (
            <div style={{ display: "grid", gap: 8 }}>
              {user?<p>Access will be added to <strong>{user.email}</strong> after payment is confirmed.</p>:<><p>Continue as a guest. After confirmed payment, access is linked to the email you provide. You will need to verify access through that email.</p><label htmlFor="checkout-name">Full name</label><input id="checkout-name" className="sk-input" autoComplete="name" maxLength={120} value={guestName} onChange={e=>setGuestName(e.target.value)} required/><label htmlFor="checkout-email">Email</label><input id="checkout-email" className="sk-input" type="email" autoComplete="email" maxLength={200} value={guestEmail} onChange={e=>setGuestEmail(e.target.value)} required/></>}
              <label htmlFor="checkout-phone">Mobile number</label>
              <input
                id="checkout-phone"
                className="sk-input"
                type="tel"
                autoComplete="tel"
                value={guestPhone}
                onChange={(event) => setGuestPhone(event.target.value)}
                maxLength={24}
                required
              />
              <TermsConsent checked={accepted} onChange={setAccepted} showError={triedWithoutTerms} action="paying" />
            </div>
          ) : <p>Sign in to link this order to your Skylent account.</p>}

          {/* Subtotal / Discount / Total Breakdown */}
          <div
            style={{
              borderTop: "1px solid var(--sk-public-wash)",
              paddingTop: 14,
              display: "grid",
              gap: 8,
              fontSize: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--sk-public-muted)" }}>
              <span>Subtotal</span>
              <strong style={{ color: "var(--sk-public-ink)" }}>₹{subtotal.toLocaleString("en-IN")}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--sk-public-muted)" }}>
              <span>Discount {appliedCoupon ? `(${appliedCoupon.code})` : ""}</span>
              <strong style={{ color: discount > 0 ? "#15803d" : "var(--sk-public-muted)" }}>
                - ₹{discount.toLocaleString("en-IN")}
              </strong>
            </div>
            <div
              style={{
                borderTop: "1.5px dashed var(--sk-public-strong-line)",
                paddingTop: 12,
                marginTop: 4,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
              }}
            >
              <div>
                <strong style={{ fontSize: 16, color: "var(--sk-public-ink)", display: "block" }}>Total</strong>
                <span style={{ fontSize: 11.5, color: "var(--sk-public-muted)" }}>Inclusive of taxes</span>
              </div>
              <strong style={{ fontSize: 24, fontWeight: 600, color: "var(--sk-public-brand)" }}>
                ₹{totalPayable.toLocaleString("en-IN")}
              </strong>
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                background: "#fef2f2",
                border: "1px solid #fca5a5",
                color: "#991b1b",
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => void handleProceedToCheckout()}
            disabled={submitting || validatingCoupon || !ready}
            style={{
              width: "100%",
              padding: "14px 20px",
              borderRadius: 12,
              border: "none",
              background: "var(--sk-public-brand)",
              color: "#ffffff",
              fontSize: 15,
              fontWeight: 600,
              cursor: submitting ? "wait" : "pointer",
              opacity: submitting ? 0.75 : 1,
            }}
          >
            {submitting ? "Opening PayU…" : user || founding ? "Continue to PayU" : "Sign in to continue"}
          </button>

          <p style={{ fontSize: 14, color: "var(--sk-public-ink)" }}>
            See the <Link to="/terms#enrolment">payment and refund terms</Link> for this order.
          </p>
        </section>
      </main>
      {!legacyChrome&&<CareerFooter/>}
    </div>
  )
}
