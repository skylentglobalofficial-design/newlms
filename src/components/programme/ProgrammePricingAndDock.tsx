import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { buildSkylentTiersForPrice, type SkylentTierId } from "../../lib/enrolment-tiers"

type Props = {
  programSlug?: string
  courseSlug?: string
  programName: string
  canEnrol: boolean
  onEnrol: () => void
}

const DEFAULT_FAQS = [
  {
    q: "How do the 2 Skylent plans work?",
    a: "Skill Courses are ₹1,499 and Pro Programmes are ₹11,999. The checkout shows the price and availability of the offer you choose.",
  },
  {
    q: "Can I use the lab in my browser?",
    a: "The Northwind SQL lab runs in your browser. Check the course syllabus for its other tools and requirements.",
  },
  {
    q: "How do I get help if I am stuck on a lesson or lab?",
    a: "Use the lesson notes and the available support options in the learning workspace.",
  },
  {
    q: "What does an issued certificate show?",
    a: "The issued record confirms course completion. Where the record includes assessed work, that evidence can also be shown.",
  },
]

export default function ProgrammePricingAndDock({
  programSlug,
  courseSlug,
  programName,
  canEnrol,
  onEnrol,
}: Props) {
  const targetSlug = programSlug || courseSlug
  const targetKind = programSlug ? "program" : "course"
  const quoteKey = `${targetKind}:${targetSlug ?? ""}`
  const [quote, setQuote] = useState<{ key: string; offer: { price: number; tier: SkylentTierId } | null } | null>(null)
  const currentQuote = canEnrol && quote?.key === quoteKey ? quote : null
  const offer = currentQuote?.offer
  const faqs = DEFAULT_FAQS
  useEffect(() => {
    if (!canEnrol || !targetSlug) return
    const controller = new AbortController()
    const query = new URLSearchParams({ targetKind, targetSlug })
    fetch(`/api/v1/payments/offer?${query}`, { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(payload => {
        if (!controller.signal.aborted) setQuote({ key: quoteKey, offer: payload?.data ?? null })
      })
      .catch(() => {
        if (!controller.signal.aborted) setQuote({ key: quoteKey, offer: null })
      })
    return () => controller.abort()
  }, [canEnrol, quoteKey, targetKind, targetSlug])
  const tiers = offer ? buildSkylentTiersForPrice(0)
    .filter(tier => tier.id === offer.tier)
    .map(tier => ({ ...tier, price: offer.price })) : []

  return (
    <>
      <section className="pp-plans-band" id="pp-pricing" aria-labelledby="pp-plans-title">
        <div className="sky-container">
          <div className="pp-plans-head">
            <span className="pp-plans-eyebrow">TRANSPARENT ENROLMENT</span>
            <h2 id="pp-plans-title" className="pp-plans-h2">
              {canEnrol ? "Enrol in" : "Availability for"} <em>{programName}</em>
            </h2>
            <p className="pp-plans-sub">
              {canEnrol ? "Review the current price and what you get before enrolling." : "Enrolment has not opened for this programme."}
            </p>
            {canEnrol && !offer && (
              <p className="pp-plans-sub" role="status">
                {currentQuote ? "We couldn’t confirm the price. Refresh the page to check again." : "Checking the current price…"}
              </p>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 520px)", justifyContent: "center",
              gap: 22,
              marginTop: offer ? 24 : 0,
              alignItems: "stretch",
            }}
          >
            {tiers.map((tier) => {
              const isProCard = tier.id === "flagship"
              const displayTitle =
                tier.id === "certificate"
                  ? "Skill Course Plan"
                  : "Pro Programme"
              return (
                <article
                  key={tier.id}
                  aria-label={`${displayTitle} programme tier`}
                  style={{
                    borderRadius: 18,
                    padding: "28px 26px",
                    background: isProCard
                      ? "linear-gradient(160deg, #2e1065 0%, #4c1d95 55%, #5142b5 100%)"
                      : "#ffffff",
                    color: isProCard ? "#ffffff" : "#0f172a",
                    border: isProCard ? "2px solid #6d28d9" : "1px solid #e2e8f0",
                    borderTop: isProCard ? "2px solid #6d28d9" : "4px solid #5142b5",
                    boxShadow: isProCard
                      ? "0 20px 44px -14px rgba(76, 29, 149, 0.42)"
                      : "0 12px 30px -14px rgba(15, 23, 42, 0.08)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 18,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 12,
                      }}
                    >
                      <h3
                        style={{
                          margin: 0,
                          fontSize: 20,
                          fontWeight: 700,
                          color: isProCard ? "#ffffff" : "#0f172a",
                        }}
                      >
                        {displayTitle}
                      </h3>
                      {isProCard ? (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "4px 10px",
                            borderRadius: 999,
                            background: "rgba(255,255,255,0.22)",
                            color: "#ffffff",
                          }}
                        >
                          Full Job Assistance
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "4px 10px",
                            borderRadius: 999,
                            background: "#f5f3ff",
                            color: "#5142b5",
                          }}
                        >
                          {tier.shortBadge || "Recorded + Live SkyLab"}
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: 10,
                        marginBottom: 16,
                      }}
                    >
                      <strong
                        style={{
                          fontSize: 32,
                          fontWeight: 800,
                          color: isProCard ? "#ffffff" : "#0f172a",
                        }}
                      >
                        ₹{tier.price.toLocaleString("en-IN")}
                      </strong>

                    </div>

                    <button
                      type="button"
                      onClick={onEnrol}
                      style={{
                        width: "100%",
                        padding: "13px 18px",
                        borderRadius: 10,
                        border: "none",
                        background: isProCard ? "#ffffff" : "#5142b5",
                        color: isProCard ? "#3b0764" : "#ffffff",
                        boxShadow: isProCard ? "0 6px 16px rgba(0,0,0,0.12)" : "0 8px 20px -6px rgba(81, 66, 181, 0.45)",
                        fontSize: 14.5,
                        fontWeight: 700,
                        cursor: "pointer",
                        marginBottom: isProCard ? 10 : 18,
                      }}
                    >
                      Enrol now · ₹{tier.price.toLocaleString("en-IN")}
                    </button>

                    {isProCard ? (
                      <div style={{ textAlign: "center", marginBottom: 14 }}>
                        <Link
                          to={`/contact?plan=job-assistance&track=${encodeURIComponent(programSlug || courseSlug || "data-analytics")}`}
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: "#e9d5ff",
                            textDecoration: "underline",
                            textUnderlineOffset: 3,
                          }}
                        >
                          Have questions? Request a 1-on-1 Career Advisor Call →
                        </Link>
                      </div>
                    ) : null}

                    <div
                      style={{
                        borderTop: isProCard
                          ? "1px solid rgba(255,255,255,0.18)"
                          : "1px solid #f1f5f9",
                        paddingTop: 14,
                        display: "grid",
                        gap: 10,
                      }}
                    >
                      {tier.features.map((feat) => (
                        <div
                          key={feat}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 9,
                            fontSize: 13.5,
                            lineHeight: 1.45,
                            color: isProCard ? "#f8fafc" : "#334155",
                          }}
                        >
                          <span
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: "50%",
                              background: isProCard ? "rgba(255,255,255,0.22)" : "#dcfce7",
                              color: isProCard ? "#ffffff" : "#15803d",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 11,
                              fontWeight: 600,
                              flexShrink: 0,
                              marginTop: 1,
                            }}
                          >
                            ✓
                          </span>
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

        </div>
      </section>

      <section className="pp-faq-band" id="pp-faq" aria-labelledby="pp-faq-title">
        <div className="sky-container">
          <div className="pp-faq-head">
            <span className="pp-plans-eyebrow">FREQUENTLY ASKED QUESTIONS</span>
            <h2 id="pp-faq-title" className="pp-plans-h2">
              Common questions about {programName}
            </h2>
          </div>
          <div className="pp-faq-grid">
            {faqs.map((item, idx) => (
              <details key={item.q} className="pp-faq-item" open={idx === 0}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
