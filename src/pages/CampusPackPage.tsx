import { useEffect, useRef, useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { CareerHeader, CareerFooter, whatsappUrl } from "@/components/CareerPublicChrome"
import { TermsConsent } from "@/components/legal/TermsConsent"
import { startPayuCheckout } from "@/lib/payu-checkout"
import { CAMPUS_PACK_FEE_INR, CAMPUS_PACK_SLUG, CAMPUS_PACK_TITLE } from "../../server/src/lib/revenue-offers"
import "./founding/FoundingLaunch.css"

const money = (amount: number) => "₹" + amount.toLocaleString("en-IN")

type Receipt = { reference: string; title: string; amount: number; status: string; captured: boolean }

export default function CampusPackPage() {
  const [params] = useSearchParams()
  const payment = params.get("payment")
  const reference = params.get("reference") ?? ""
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [college, setCollege] = useState("")
  const [accepted, setAccepted] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const locked = useRef(false)

  useEffect(() => {
    document.title = CAMPUS_PACK_TITLE + " · ₹999 · Skylent"
  }, [])

  useEffect(() => {
    if (payment !== "received" || !reference) return
    let cancelled = false
    const started = Date.now()
    const poll = async () => {
      try {
        const response = await fetch("/api/v1/payments/receipt?" + new URLSearchParams({ reference }), { cache: "no-store" })
        const payload = await response.json().catch(() => ({}))
        if (!cancelled && payload?.data?.captured) setReceipt(payload.data)
        else if (!cancelled && Date.now() - started < 20000) window.setTimeout(() => void poll(), 800)
      } catch {
        if (!cancelled && Date.now() - started < 20000) window.setTimeout(() => void poll(), 800)
      }
    }
    void poll()
    return () => { cancelled = true }
  }, [payment, reference])

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked.current || !accepted) return
    const mobile = phone.replace(/\D/g, "").slice(-10)
    if (!name.trim() || mobile.length !== 10 || !/^\S+@\S+\.\S+$/.test(email.trim()) || college.trim().length < 2) {
      setError("Enter your name, WhatsApp phone, email and college.")
      return
    }
    locked.current = true
    setSubmitting(true)
    setError("")
    try {
      await startPayuCheckout({
        targetKind: "workshop",
        targetSlug: CAMPUS_PACK_SLUG,
        amount: CAMPUS_PACK_FEE_INR,
        phone: mobile,
        guest: true,
        guestName: name.trim(),
        guestEmail: email.trim(),
        collegeName: college.trim(),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open PayU. Try again.")
      locked.current = false
      setSubmitting(false)
    }
  }

  return (
    <div className="fl">
      <CareerHeader />
      <main id="main-content" className="fl-subpage">
        <div className="fl-wrap fl-narrow">
          {payment === "received" ? (
            <section className="fl-panel">
              <p className="fl-kicker">Payment receipt</p>
              <h1>{receipt?.captured ? "Career Pack confirmed" : "Confirming your payment"}</h1>
              {receipt?.captured ? (
                <>
                  <p>₹{receipt.amount.toLocaleString("en-IN")} captured for {receipt.title}.</p>
                  <p>Reference: <strong>{receipt.reference}</strong></p>
                  <a className="fl-button" href={whatsappUrl("I paid for the Skylent Career Pack. Reference " + receipt.reference + ". Please add me to the batch WhatsApp.")} target="_blank" rel="noopener noreferrer">
                    Join the batch on WhatsApp →
                  </a>
                </>
              ) : (
                <p role="status">PayU confirmation usually arrives within 20 seconds. Keep this page open. Reference {reference || "pending"}.</p>
              )}
            </section>
          ) : (
            <section className="fl-panel fl-lead">
              <p className="fl-kicker">Campus Career Pack · PayU</p>
              <h1>{CAMPUS_PACK_TITLE}</h1>
              <p className="fl-price">{money(CAMPUS_PACK_FEE_INR)} <small>1:1 Resume + LinkedIn + Mock + Mini-Project</small></p>
              <form onSubmit={pay} aria-busy={submitting}>
                <label>Name<input required maxLength={120} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label>
                <label>WhatsApp Phone<input required type="tel" autoComplete="tel" maxLength={24} value={phone} onChange={e => setPhone(e.target.value)} /></label>
                <label>Email<input required type="email" autoComplete="email" maxLength={200} value={email} onChange={e => setEmail(e.target.value)} /></label>
                <label>College Name<input required maxLength={160} autoComplete="organization" value={college} onChange={e => setCollege(e.target.value)} /></label>
                <TermsConsent checked={accepted} onChange={setAccepted} action="paying" />
                {error && <p role="alert" className="fl-error">{error}</p>}
                <button className="fl-button" type="submit" disabled={!accepted || submitting}>
                  {submitting ? "Opening PayU…" : "Pay ₹999 via PayU UPI/Card"}
                </button>
              </form>
              <p className="fl-note">The fee is quoted by Skylent. Your receipt appears only after PayU confirms a captured payment.</p>
              <Link className="fl-text-link" to="/sprint">View the ₹499 workshop</Link>
            </section>
          )}
        </div>
      </main>
      <CareerFooter focused />
    </div>
  )
}
