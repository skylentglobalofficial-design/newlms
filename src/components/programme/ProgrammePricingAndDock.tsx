import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { buildSkylentTiersForPrice, type SkylentTierId } from "../../lib/enrolment-tiers"

type Props = {
  programSlug?: string
  courseSlug?: string
  programName: string
  studioName: string
  capstoneTitle: string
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
  studioName,
  capstoneTitle,
  canEnrol,
  onEnrol,
}: Props) {
  const targetSlug = programSlug || courseSlug
  const targetKind = programSlug ? "program" : "course"
  const [offer, setOffer] = useState<{ price: number; tier: SkylentTierId } | null>(null)
  const faqs = DEFAULT_FAQS
  useEffect(() => {
    if (!canEnrol || !targetSlug) return
    const controller = new AbortController()
    const query = new URLSearchParams({ targetKind, targetSlug })
    fetch(`/api/v1/payments/offer?${query}`, { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(payload => { if (!controller.signal.aborted) setOffer(payload?.data ?? null) })
      .catch(() => {})
    return () => controller.abort()
  }, [canEnrol, targetKind, targetSlug])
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
              Enrol in <em>{programName}</em>
            </h2>
            <p className="pp-plans-sub">
              Includes structured modules, live browser lab ({studioName}), graded capstone ({capstoneTitle}), and an issued completion record when eligible.
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 520px)", justifyContent: "center",
              gap: 22,
              marginTop: 24,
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

          {/* Skylent Signature Dual Credential & 2-Month Internship Visual Showcase */}
          <div style={{ marginTop: 26, display: ["full-stack", "data-science-ai", "generative-ai-program"].includes((programSlug || courseSlug || "").toLowerCase()) ? "grid" : "none", gap: 18 }}>
            <div
              style={{
                padding: "22px 24px",
                borderRadius: 18,
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                boxShadow: "0 12px 32px -18px rgba(15, 23, 42, 0.08)",
              }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
                <div>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: "#5142b5", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                    DUAL CREDENTIALS INCLUDED IN EVERY PLAN
                  </span>
                  <h3 style={{ margin: "4px 0 0", fontSize: 19, fontWeight: 700, color: "#0f172a" }}>
                    How Your 2-Month Complimentary Internship &amp; Dual Certificates Work
                  </h3>
                </div>
                <Link
                  to="/verify"
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: "#5142b5",
                    textDecoration: "none",
                    padding: "6px 12px",
                    borderRadius: 999,
                    background: "#f5f3ff",
                    border: "1px solid #ddd6fe",
                  }}
                >
                  ✓ Publicly Verifiable at skylent.live/verify →
                </Link>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, fontSize: 13, color: "#334155", lineHeight: 1.5, marginBottom: 18, paddingBottom: 18, borderBottom: "1px solid #f1f5f9" }}>
                <div>
                  <strong style={{ color: "#5142b5" }}>Step 1 · 5 Interactive Modules:</strong> Master concepts and practise in live browser labs ({studioName}) at your own pace.
                </div>
                <div>
                  <strong style={{ color: "#5142b5" }}>Step 2 · 2-Month Guided Internship:</strong> Build and submit practical industry deliverables ({capstoneTitle}) with mentor review.
                </div>
                <div>
                  <strong style={{ color: "#5142b5" }}>Step 3 · Dual Certificates &amp; Hiring:</strong> Graduate with both certificates below — top performers are eligible for direct intern hiring.
                </div>
              </div>

              {/* Side-by-Side Visual Preview of Both Certificates */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
                {/* Certificate 1: Course Completion Certificate */}
                <div
                  style={{
                    padding: "18px 20px",
                    borderRadius: 14,
                    background: "linear-gradient(180deg, #faf9ff 0%, #ffffff 100%)",
                    border: "1.5px solid #ddd6fe",
                    borderTop: "4px solid #5142b5",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: "#5142b5", letterSpacing: "0.08em" }}>
                      CREDENTIAL 01 · COURSE CERTIFICATE
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "#ede9fe", color: "#5142b5" }}>
                      ✓ QR &amp; ID Verified
                    </span>
                  </div>
                  <div>
                    <div style={{ fontSize: 11.5, color: "#64748b", marginBottom: 2 }}>Skylent Global Pvt. Ltd. certifies completion of</div>
                    <strong style={{ display: "block", fontSize: 17, color: "#0f172a", fontFamily: "var(--font-display)" }}>
                      {programName}
                    </strong>
                    <span style={{ display: "block", fontSize: 12.5, color: "#475569", marginTop: 4 }}>
                      5 Modules · 15 Interactive Lessons · {studioName}
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 10, borderTop: "1px dashed #cbd5e1", fontSize: 11.5, color: "#475569" }}>
                    <span>ID: <code>SKL-2026-VERIFIED</code></span>
                    <strong style={{ color: "#0f172a" }}>LinkedIn &amp; Resume Ready</strong>
                  </div>
                </div>

                {/* Certificate 2: 2-Month Internship Experience Certificate */}
                <div
                  style={{
                    padding: "18px 20px",
                    borderRadius: 14,
                    background: "linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%)",
                    border: "1.5px solid #a7f3d0",
                    borderTop: "4px solid #059669",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: "#047857", letterSpacing: "0.08em" }}>
                      CREDENTIAL 02 · INTERNSHIP LETTER
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: "#dcfce7", color: "#047857" }}>
                      ✓ 2-Month Experience
                    </span>
                  </div>
                  <div>
                    <div style={{ fontSize: 11.5, color: "#64748b", marginBottom: 2 }}>2-Month Guided Project Internship in</div>
                    <strong style={{ display: "block", fontSize: 17, color: "#0f172a", fontFamily: "var(--font-display)" }}>
                      {capstoneTitle}
                    </strong>
                    <span style={{ display: "block", fontSize: 12.5, color: "#475569", marginTop: 4 }}>
                      Practical Project Execution · Mentor Reviewed · Performance Graded
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 10, borderTop: "1px dashed #a7f3d0", fontSize: 11.5, color: "#047857" }}>
                    <span>Issued by Skylent Global</span>
                    <strong>Top Performers Eligible for Hiring</strong>
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                padding: "12px 18px",
                borderRadius: 12,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                fontSize: 13,
                color: "#334155",
              }}
            >
              <span><strong>✓ 7-Day Refund Policy</strong> · Transparent cancellation within 7 days</span>
              <span><strong>✓ Secure Checkout</strong> · PayU Verified Gateway (UPI / Cards / NetBanking)</span>
              <span><strong>✓ Helpline:</strong> +91 6370044001 · support@skylent.live</span>
            </div>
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
