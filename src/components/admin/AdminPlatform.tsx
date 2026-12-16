import { useEffect, useState, type FormEvent } from "react"
import {
  fetchAdminAi,
  fetchAdminAudit,
  fetchAdminCatalogue,
  recordVerifiedPayment,
  refundVerifiedPayment,
} from "../../lib/admin-api"

const cardStyle = {
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 16,
  padding: "22px 24px",
  boxShadow: "0 10px 28px -12px rgba(15, 23, 42, 0.08)",
} as const

const field = {
  padding: "9px 12px",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#0f172a",
  fontSize: 13.5,
} as const

export default function AdminPlatform({
  sectionFilter = "all",
}: {
  sectionFilter?: "all" | "overview" | "payments" | "system"
}) {
  const [message, setMessage] = useState<string | null>(null)
  const [ai, setAi] = useState<string>("Loading Skylent AI status…")
  const [audit, setAudit] = useState<string>("Loading audit log…")
  const [catalogue, setCatalogue] = useState<string>("Loading catalogue…")

  async function refresh() {
    if (sectionFilter === "payments") return
    const [aiResult,auditResult,catalogueResult] = await Promise.allSettled([
      fetchAdminAi(), fetchAdminAudit(), fetchAdminCatalogue(),
    ])
    if (aiResult.status === "fulfilled") {
      const data = aiResult.value.data
      setAi(
        `Provider ${data.provider}. Ready: ${data.configured ? "yes" : "no"} (${data.reason}). Key present: ${data.keyPresent ? "yes" : "no"}. Last failure: ${data.lastFailure ? `${data.lastFailure.code} at ${data.lastFailure.at}` : "none in this process"}.`,
      )
    } else setAi("Skylent AI status could not be loaded.")
    if (auditResult.status === "fulfilled") {
      setAudit(
        auditResult.value.data
          .slice(0, 12)
          .map((row) => `${row.createdAt} ${row.action}: ${row.summary}`)
          .join("\n") || "No audit rows yet.",
      )
    } else setAudit("Audit log is not available yet.")
    if (catalogueResult.status === "fulfilled") {
      const data = catalogueResult.value.data
      setCatalogue(`${data.enrolmentCount} enrolments. ${data.courses.length} courses, ${data.programs.length} programmes.`)
    } else setCatalogue("Catalogue could not be loaded.")
  }

  useEffect(() => {
    void refresh().catch(() => setMessage("Some admin reports could not be loaded."))
  }, [])

  async function onPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setMessage(null)
    try {
      const result = await recordVerifiedPayment({
        userId: String(form.get("userId")),
        externalRef: String(form.get("externalRef")),
        eligibleNetRupees: Number(form.get("eligibleNetRupees")),
        status: String(form.get("status")),
      })
      setMessage(
        result.data.duplicate
          ? "That payment reference was already recorded."
          : "Payment recorded.",
      )
      await refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The payment could not be recorded.")
    }
  }

  async function onRefund(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setMessage(null)
    try {
      const result = await refundVerifiedPayment(String(form.get("paymentId")))
      setMessage(
        `Refund status · ${result.data.status}`,
      )
      await refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The refund could not be recorded.")
    }
  }

  const showPayments = sectionFilter === "all" || sectionFilter === "payments"
  const showSystem = sectionFilter === "all" || sectionFilter === "system"

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {message ? (
        <p
          role="status"
          style={{
            margin: 0,
            padding: "12px 16px",
            borderRadius: 12,
            background: "#f5f3ff",
            border: "1px solid #c4b8ff",
            color: "#4C1D95",
            fontWeight: 700,
          }}
        >
          {message}
        </p>
      ) : null}

      {showPayments ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 18 }}>
            <form onSubmit={(event) => void onPayment(event)} style={{ ...cardStyle, display: "grid", gap: 10 }}>
              <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 700, color: "#4C1D95" }}>
                VERIFIED PAYMENT LEDGER
              </span>
              <h3 style={{ margin: 0, fontSize: 17, color: "#0f172a" }}>Record verified payment</h3>
              <input name="userId" placeholder="User UUID" required style={field} />
              <input name="externalRef" placeholder="Gateway reference (e.g. pay_...)" required style={field} />
              <input name="eligibleNetRupees" type="number" min={0} placeholder="Eligible net rupees (INR)" required style={field} />
              <select name="status" defaultValue="captured" style={field}>
                <option value="captured">captured</option>
                <option value="settled">settled</option>
                <option value="pending">pending</option>
              </select>
              <button
                className="os-btn os-btn-primary"
                type="submit"
                style={{ background: "#4C1D95", color: "#ffffff", borderColor: "#4C1D95", fontWeight: 700 }}
              >
                Record payment
              </button>
            </form>

            <form onSubmit={(event) => void onRefund(event)} style={{ ...cardStyle, display: "grid", gap: 10 }}>
              <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 700, color: "#4C1D95" }}>
                REVERSAL &amp; REFUND GUARD
              </span>
              <h3 style={{ margin: 0, fontSize: 17, color: "#0f172a" }}>Refund or reverse payment</h3>
              <p style={{ margin: 0, fontSize: 12.5, color: "#64748b" }}>
                Record the reversal after confirming the refund with your payment provider.
              </p>
              <input name="paymentId" placeholder="Payment UUID" required style={field} />
              <button className="os-btn os-btn-ghost" type="submit" style={{ marginTop: "auto" }}>
                Record refund
              </button>
            </form>
          </div>
      ) : null}
      {showSystem && <div className="folio-panel"><h2>Service status</h2><p>{catalogue}</p><p>{ai}</p></div>}
      {showSystem ? (
        <section id="admin-system" style={cardStyle}>
          <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", fontWeight: 700, color: "#4C1D95" }}>
            IMMUTABLE ADMIN AUDIT LOG &amp; SYSTEM DIAGNOSTICS
          </span>
          <h2 style={{ margin: "2px 0 12px", fontSize: 18, color: "#0f172a" }}>System &amp; Security Audit Trail</h2>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              fontSize: 12.5,
              padding: 16,
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              background: "#f8fafc",
              color: "#0f172a",
              margin: 0,
              lineHeight: 1.6,
            }}
          >
            {audit}
          </pre>
        </section>
      ) : null}
    </div>
  )
}
