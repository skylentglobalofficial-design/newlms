import { Masthead, Metric, useWorkspace, Waiting } from "./Workspace"

type Overview = {
  enrolled:number; active:number; pending:number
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
  }>
  verified: number
  transactions: number
  payu: { gross: number; orders: number } | null
  pipeline: Record<string, number>
}
const rupees = (n: number) => "₹" + n.toLocaleString("en-IN")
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
  const pipeline = data?.pipeline ?? {}
  const open = data?.batches.filter((b) => b.ready && b.flag).length
  return (
    <>
      <Masthead label="Operations / overview" title="Founder" accent="Control Room">
        <button type="button" className="folio-button" onClick={request.reload}>
          Refresh figures ↻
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
            <Metric label="Active enrolments" value={data.enrolled} note={data.active+" active cohorts"}/>
            <Metric label="Founding checkouts" value={open + " / 2"} note="Ready and enabled" />
            <Metric
              label="College enquiries"
              value={Object.values(pipeline).reduce((a, b) => a + b, 0)}
              note={data.pending + " awaiting approval"}
            />
          </section>
          <div className="campus-tools"><button className="folio-link" onClick={()=>select("catalogue")}>Manage programmes →</button><button className="folio-link" onClick={()=>select("operations")}>Approvals & checkout →</button><button className="folio-link" onClick={()=>select("cohorts")}>Cohorts & credentials →</button></div>
          <section id="batch-seats" className="folio-panel">
            <span className="folio-kicker">Admissions</span>
            <h2>Batch seat fill</h2>
            {data.batches.map((b) => (
              <div className="folio-row batch-row" key={b.slot}>
                <div>
                  <strong>{b.title}</strong>
                  <p>
                    {batchDate(b.date, b.slot === "workshop")} · {rupees(b.fee)}
                  </p>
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
                    <small>{b.flag === null ? "Enquiry only" : "No linked capacity"}</small>
                  )}
                </div>
                <span className="folio-status">
                  {b.flag === null ? "By enquiry" : b.flag ? (b.ready ? "Open" : "Blocked") : "Checkout off"}
                </span>
              </div>
            ))}
            {!data.batches.length && <p>No batches in the catalogue.</p>}
          </section>
          <div className="folio-grid">
            <section id="checkout-status" className="folio-panel">
              <span className="folio-kicker">Payments</span>
              <h2>PayU checkout status</h2>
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
                    {b.batchReady
                      ? "Batch checks passed"
                      : "Confirm the published event, dates, mentor, fee and seats."}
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
              <h2>College TPO pipeline</h2>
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
        </>
      )}
    </>
  )
}
