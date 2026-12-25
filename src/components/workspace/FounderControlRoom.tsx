import { InterviewRequests } from "./Interviews"
import { Masthead, Metric, useWorkspace, Waiting } from "./Workspace"

type Overview = {
  enrolled:number; active:number; pending:number
  students: number
  cohorts: number
  gateway: { ready: boolean; checks: Record<string, boolean> }
  batches: Array<{
    slot: string
    title: string
    fee: number
    date: string | null
    capacity: number | null
    filled: number | null
    flag: boolean | null
    ready: boolean
    batchReady: boolean
    missing: string[]
    startTime: string | null
    endTime: string | null
  }>
  verified: number
  transactions: number
  payu: { gross: number; orders: number } | null
  pipeline: Record<string, number>
}
const rupees = (n: number) => "₹" + n.toLocaleString("en-IN")
const ist = new Intl.DateTimeFormat("en-IN", {hour:"numeric", minute:"2-digit", timeZone:"Asia/Kolkata"})
const checks: Record<string, string> = {
  configuration: "Gateway settings",
  gateway: "PayU enabled",
  credentials: "Merchant credentials",
  liveMode: "Production mode",
  email: "Email delivery configured",
  accountSetup: "Account activation",
}
function batchDate(start: string | null, weekend: boolean) {
  if (!start) return "Date pending"
  const d = new Date(start + "T00:00:00Z")
  const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })
  if (!weekend) return fmt.format(d)
  const next = new Date(d.getTime() + 86400000)
  return (next.getUTCMonth() === d.getUTCMonth() ? d.getUTCDate() : fmt.format(d)) + "–" + fmt.format(next)
}
export default function FounderControlRoom({
  select,
  owner,
}: {
  select: (id: string) => void
  owner: boolean
}) {
  const { data, ...request } = useWorkspace<Overview>("/workspace/operations")
  const health = useWorkspace<{ status: string; db: string; migrations: string; ai: string }>("/health/ready")
  const pipeline = data?.pipeline ?? {}
  const open = data?.batches.filter((b) => b.ready && b.flag).length
  return (
    <>
      <Masthead label="Operations / overview" title="Founder" accent="Control Room">
        <button
          type="button"
          className="folio-button"
          onClick={() => {
            request.reload()
            health.reload()
          }}
        >
          Refresh figures{" "}
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "middle" }}>
            <path d="M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 14-3l3 4M20 15a8.5 8.5 0 0 1-14 3l-3-4" />
          </svg>
        </button>
      </Masthead>
      {!data ? (
        <Waiting {...request} />
      ) : (
        <>
          <section className="folio-metrics" aria-label="Current operations">
            <Metric
              label="Live revenue"
              value={rupees(data.verified)}
              note={
                data.transactions +
                (data.transactions === 1 ? " verified payment · net" : " verified payments · net")
              }
            />
            <Metric label="Active cohorts" value={data.active} note={data.enrolled+" active enrolments"}/>
            <Metric label="Founding checkouts" value={open + " / 2"} note="Ready and enabled" />
            <Metric
              label="College enquiries"
              value={Object.values(pipeline).reduce((a, b) => a + b, 0)}
              note={data.pending + " awaiting approval"}
            />
            <Metric label="Active students" value={data.students} note="At least one active enrolment" />
            <Metric label="Active courses" value={data.cohorts} note="Courses with active students" />
          </section>
          <div className="campus-tools"><button className="folio-link" onClick={()=>select("catalogue")}>Manage programmes →</button><button className="folio-link" onClick={()=>select("operations")}>Approvals & checkout →</button><button className="folio-link" onClick={()=>select("cohorts")}>Cohorts & credentials →</button></div>
          <section id="batch-seats" className="folio-panel">
            <span className="folio-kicker">Admissions</span>
            <h2>
              Batch <em>seat fill</em>
            </h2>
            {data.batches.map((b) => (
              <div className="folio-row batch-row" key={b.slot}>
                <div>
                  <strong>{b.title}</strong>
                  <p>
                    <time>{batchDate(b.date, b.slot === "workshop")}</time> · <code>{rupees(b.fee)}</code>
                  </p>
                  {b.startTime && b.endTime && <time className="session-hours">
                    {ist.format(new Date(b.startTime))} – {ist.format(new Date(b.endTime))} IST
                    {b.slot === "workshop" ? " each day" : " · first session"}
                  </time>}
                </div>
                <div>
                  {b.capacity !== null && b.filled !== null ? (
                    <>
                      <progress value={b.filled} max={b.capacity} />
                      <small>
                        {b.filled} / {b.capacity} registered
                      </small>
                    </>
                  ) : (
                    <small>{b.capacity ? b.capacity + " planned seats" : "Capacity pending"}</small>
                  )}
                </div>
                <span className="folio-status">
                  {b.flag === null ? "By enquiry" : b.flag ? (b.ready ? "Open" : b.missing?.includes("Publish the batch") ? "Draft" : "Closed") : "Checkout off"}
                </span>
              </div>
            ))}
            {!data.batches.length && <p>No batches in the catalogue.</p>}
          </section>
          <div className="folio-grid">
            <section id="checkout-status" className="folio-panel">
              <span className="folio-kicker">Payments</span>
              <h2>PayU checkout status</h2>
              <p>
                {open} of {data.batches.filter((b) => b.flag !== null).length} checkouts ready and enabled
              </p>
              <div className="folio-row">
                <strong>PayU gross</strong>
                <code>{data.payu ? rupees(data.payu.gross) : "Unavailable"}</code>
              </div>
              {data.payu && (
                <p>
                  {data.payu.orders} fulfilled live {data.payu.orders === 1 ? "order" : "orders"} since
                  tracking began. This may include payments already verified above.
                </p>
              )}
              <p>{data.gateway.ready ? "Gateway checks passed." : "Gateway checks pending."}</p>
              {data.batches
                .filter((b) => b.flag !== null)
                .map((b) => (
                  <p key={b.slot}>
                    {b.slot === "builder" ? "Sprint" : "Workshop"} ·{" "}
                    {b.flag ? "Sales switch on" : "Sales switch off"} · {b.batchReady
                      ? "Batch checks passed"
                      : b.missing.join(" · ")}
                  </p>
                ))}
              <details>
                <summary>Gateway checklist</summary>
                {Object.entries(data.gateway.checks).map(([key, ok]) => (
                  <div key={key} className="folio-row">
                    {checks[key]} <strong>{ok ? "Ready" : "Pending"}</strong>
                  </div>
                ))}
              </details>
              <button className="folio-link" onClick={() => select("payments")}>
                Payment settings →
              </button>
            </section>
            <section id="college-pipeline" className="folio-panel">
              <span className="folio-kicker">Partnerships</span>
              <h2>College workshop pipeline</h2>
              <p>{Object.values(pipeline).reduce((a, b) => a + b, 0)} college enquiries</p>
              {["new", "contacted", "closed"].map((key) => (
                <div key={key} className="folio-row">
                  {key[0].toUpperCase() + key.slice(1)}
                  <code>{pipeline[key] ?? 0}</code>
                </div>
              ))}
              {owner && (
                <button className="folio-link" onClick={() => select("enquiries")}>
                  Review enquiries →
                </button>
              )}
            </section>
          </div>
          <div className="folio-grid">
            <section className="folio-panel">
              <span className="folio-kicker">Operations</span>
              <h2>System health</h2>
              {health.data ? (
                [
                  ["API", health.data.status],
                  ["Database", health.data.db],
                  ["Migrations", health.data.migrations],
                  ["AI assistant", health.data.ai],
                ].map(([label, status]) => (
                  <div className="folio-row" key={label}>
                    <strong>{label}</strong>
                    <span className="folio-status">
                      {status === "ok" ? "Healthy" : status?.replace(/_/g, " ") || "Unknown"}
                    </span>
                  </div>
                ))
              ) : (
                <Waiting {...health} />
              )}
            </section>
            {owner && <InterviewRequests />}
          </div>
        </>
      )}
    </>
  )
}
