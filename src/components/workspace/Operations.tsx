import { Masthead, useWorkspace, Waiting, Metric } from "./Workspace"
import {
  Action,
  Programme,
  Mentor,
  SessionFields,
  sessionPayload,
  time,
  value,
  type Course,
  type Person,
} from "./CampusActions"
type Request = {
  id: string
  institutionName: string | null
  name: string
  email: string
  workspaceType: string
  workspaceId: string | null
  approvedAt: string | null
  message: string
  proposedTitle: string
}
export type Office = {
  requests: Request[]
  mentors: Person[]
  courses: Course[]
  programmes: Course[]
  bookings: { id: string; requested: string; user: Person; programme: Course }[]
  config: {
    announcement: string
    collegeAnnouncement: string
    whatsappLabel: string
    workshop: boolean
    sprint: boolean
    partners: string[]
  }
  locked: boolean[]
  enrolled: number
  active: number
  receipts: {
    id: string
    externalRef: string
    eligibleNetRupees: number
    status: string
    createdAt: string
  }[]
  orders: { reference: string; amount: string; status: string; programme: string; created: string }[] | null
}
export function Operations() {
  const { data, ...request } = useWorkspace<Office>("/campus/office")
  if (!data) return <Waiting {...request} />
  const { config, requests, mentors, programmes, bookings, orders, receipts, locked } = data
  const partners = [
    ...new Set(
      requests
        .flatMap((r) => (r.approvedAt && r.institutionName ? [r.institutionName] : []))
        .concat(config.partners),
    ),
  ]
  const pending = requests.filter((r) => !r.approvedAt)
  const linked = programmes.filter((p) => p.courseId)
  const reload = request.reload
  return (
    <div className="folio-stack campus">
      <Masthead label="Founder Control Room" title="Launch" accent="settings">
        <button className="folio-link" onClick={reload}>
          Refresh records ↻
        </button>
      </Masthead>
      <section className="folio-metrics">
        <Metric label="Active enrolments" value={data.enrolled} />
        <Metric label="Pending requests" value={pending.length} />
        <Metric label="Live cohorts" value={data.active} />
        <Metric label="Mock requests" value={bookings.length} />
      </section>
      <section className="folio-panel">
        <h2>Campus requests</h2>
        {!pending.length && <p>No requests awaiting approval.</p>}
        {pending.map((r) => (
          <details key={r.id}>
            <summary>
              {r.proposedTitle || r.institutionName || r.name} · {r.email}
            </summary>
            <p>
              {r.name} · {r.institutionName}
            </p>
            <p className="campus-text">{r.message}</p>
            {!r.institutionName ? (
              <p>Ask the contact to submit the new bootcamp form with their institution name.</p>
            ) : !linked.length ? (
              <p>Link a teaching course in Public Programmes first.</p>
            ) : (
              <Action
                path={"/approve/" + r.id}
                label={
                  r.workspaceId ? "Approve and publish on /colleges" : "Approve and grant workspace access"
                }
                onSaved={reload}
                confirm={
                  r.workspaceId
                    ? "Publish this title, description and selected curriculum on the public college page?"
                    : "Have you verified the registered email and affiliation? Approval grants administrator access to this institution."
                }
              >
                <label>
                  Workspace
                  <select name="scope" defaultValue={r.workspaceType || "college"}>
                    {["college", "organisation"]
                      .filter((s) => !r.workspaceId || s === r.workspaceType)
                      .map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                  </select>
                </label>
                <Programme
                  items={linked}
                  label={r.workspaceId ? "Use syllabus and fee from" : "Approved programme"}
                />
              </Action>
            )}
          </details>
        ))}
      </section>
      <section className="folio-panel">
        <h2>Announcements & checkout</h2>
        <p>
          Checkout also requires a published batch, available seats and a configured gateway. Environment
          overrides take priority.
        </p>
        <Action
          path="/config"
          label="Save site settings"
          onSaved={reload}
          payload={(f) => ({
            announcement: value(f, "announcement"),
            collegeAnnouncement: value(f, "collegeAnnouncement"),
            whatsappLabel: value(f, "whatsappLabel"),
            workshop: f.has("workshop"),
            sprint: f.has("sprint"),
            partners: f.getAll("partners"),
          })}
        >
          <label>
            Individual announcement
            <input name="announcement" maxLength={92} defaultValue={config.announcement} />
          </label>
          <label>
            College announcement
            <input name="collegeAnnouncement" maxLength={92} defaultValue={config.collegeAnnouncement} />
          </label>
          <label>
            WhatsApp label · +91 6370044001
            <input required name="whatsappLabel" maxLength={45} defaultValue={config.whatsappLabel} />
          </label>
          {(["workshop", "sprint"] as const).map((key, i) => (
            <label className="campus-check" key={key}>
              <input name={key} type="checkbox" disabled={locked[i]} defaultChecked={config[key]} />
              {i ? "Builder Sprint" : "Workshop"} checkout {locked[i] ? "· locked off" : ""}
            </label>
          ))}
          {partners.map((name) => (
            <label className="campus-check" key={name}>
              <input
                type="checkbox"
                defaultChecked={config.partners.includes(name)}
                value={name}
                name="partners"
              />
              Show {name} on /colleges
            </label>
          ))}
        </Action>
      </section>
      <div className="folio-grid">
        <section className="folio-panel">
          <h2>Teaching allocation</h2>
          <Action label="Assign course" path="/assignment" onSaved={reload}>
            <Mentor mentors={mentors} name="userId" />
            <Programme name="courseId" label="Teaching course" items={data.courses} />
          </Action>
        </section>
        <section className="folio-panel">
          <h2>Publish a live batch</h2>
          <p>Match the listed date and seat cap. A booked batch cannot be replaced.</p>
          <Action
            path="/batch"
            onSaved={reload}
            label="Publish batch"
            payload={(f) => ({ ...sessionPayload(f), capacity: Number(f.get("capacity")) })}
            confirm="Publish this schedule and allow checkout when all payment checks pass?"
          >
            <Programme items={programmes.filter((p) => p.checkout_slug)} />
            <Mentor mentors={mentors} />
            <label>
              Capacity
              <input required type="number" name="capacity" min="1" />
            </label>
            <SessionFields />
          </Action>
        </section>
      </div>
      <section className="folio-panel">
        <h2>Mock interview requests</h2>
        {!bookings.length && <p>No slots awaiting confirmation.</p>}
        {bookings.map((b) => (
          <div key={b.id}>
            <p>
              {b.user.displayName} · {b.programme.title} · {time(b.requested)}
            </p>
            <Action label="Confirm interview" path={"/interviews/" + b.id} onSaved={reload}>
              <label>
                Meeting link
                <input required type="url" pattern="https://.*" name="link" />
              </label>
            </Action>
          </div>
        ))}
      </section>
      <section className="folio-panel">
        <h2>PayU transaction log</h2>
        <small>Latest 50 orders</small>
        {!orders ? (
          <p>Payment log unavailable.</p>
        ) : orders.length ? (
          orders.map((o) => (
            <div className="folio-row" key={o.reference}>
              <code>{o.reference}</code>
              <span>
                {o.programme} · ₹{o.amount}
              </span>
              <strong>{o.status}</strong>
            </div>
          ))
        ) : (
          <p>No orders yet.</p>
        )}
        <h2>Verified receipts</h2>
        {receipts.length ? (
          receipts.map((r) => (
            <div className="folio-row" key={r.id}>
              <code>{r.externalRef}</code>
              <span>
                {time(r.createdAt)} · ₹{r.eligibleNetRupees}
              </span>
              <strong>{r.status}</strong>
            </div>
          ))
        ) : (
          <p>No verified payments yet.</p>
        )}
      </section>
    </div>
  )
}
