import { useState, type FormEvent } from "react"
import { apiV1 } from "../../lib/api-base"
import { ensureCsrfToken } from "../../lib/auth-api"
import { FOUNDER_WHATSAPP } from "../../../server/src/lib/portal-info"
import { sessionTime, useWorkspace, Waiting } from "./Workspace"

export type Booking = {
  id: string
  dueAt: string
  description?: string | null
  status: "PENDING" | "IN_PROGRESS"
}

function useBookingAction(reload: () => void) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  async function save(path: string, body: object) {
    if (pending) return
    setPending(true)
    setError("")
    try {
      const token = await ensureCsrfToken()
      const response = await fetch(apiV1() + "/workspace/interviews" + path, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
        body: JSON.stringify(body),
      })
      if (response.ok) reload()
      else setError((await response.json()).error || "Please refresh and try again.")
    } catch {
      setError("Check your connection and try again.")
    } finally {
      setPending(false)
    }
  }
  return { pending, error, save }
}

export function InterviewSlot({
  booking,
  interview,
  eligible,
  reload,
}: {
  booking: Booking | null
  interview: { scheduledAt: string } | null
  eligible: boolean
  reload: () => void
}) {
  const { pending, error, save } = useBookingAction(reload)
  const [changing, setChanging] = useState(false)
  const [invalid, setInvalid] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const preferred = new Date(String(new FormData(event.currentTarget).get("time")) + "+05:30")
    if (!(preferred.getTime() > Date.now())) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    void save("", { requested: preferred.toISOString() })
  }
  return (
    <div className="folio-row">
      <div>
        <strong>Mock interview</strong>
        {booking ? (
          <>
            <p>
              <time>{sessionTime(booking.dueAt)}</time> ·{" "}
              {booking.status === "PENDING" ? "Awaiting confirmation" : "Confirmed"}
            </p>
            {booking.status === "IN_PROGRESS" && booking.description?.startsWith("https://") && (
              <a href={booking.description} target="_blank" rel="noreferrer" className="folio-link">
                Join interview ↗
              </a>
            )}
            {new Date(booking.dueAt).getTime() > Date.now() &&
              (changing ? (
                <div className="feedback-presets">
                  <button disabled={pending} onClick={() => void save("/" + booking.id + "/cancel", {})}>
                    Confirm cancellation
                  </button>
                  <button onClick={() => setChanging(false)}>Keep slot</button>
                </div>
              ) : (
                <button className="folio-link" onClick={() => setChanging(true)}>
                  Cancel booking
                </button>
              ))}
          </>
        ) : interview ? (
          <p>
            <time>{sessionTime(interview.scheduledAt)}</time>
          </p>
        ) : eligible ? (
          <details>
            <summary>Request a slot</summary>
            <form className="slot-form" onSubmit={submit}>
              <label>
                Preferred time in India
                <input type="datetime-local" name="time" required onChange={() => setInvalid(false)} />
              </label>
              <p>We’ll check your plan and mentor availability. Your confirmed link will appear here.</p>
              {invalid && <p role="alert">Choose a future time.</p>}
              <button className="folio-button" disabled={pending}>
                {pending ? "Sending…" : "Request interview"}
              </button>
            </form>
          </details>
        ) : (
          <p>
            <a
              className="folio-link"
              href={
                FOUNDER_WHATSAPP +
                "?text=" +
                encodeURIComponent("Which Skylent track includes mock interviews?")
              }
            >
              Ask about interview slots →
            </a>
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  )
}

export function InterviewRequests() {
  const { data, ...request } =
    useWorkspace<Array<Booking & { displayName: string | null; email: string }>>("/workspace/interviews")
  const { pending, error, save } = useBookingAction(request.reload)
  return (
    <section className="folio-panel">
      <span className="folio-kicker">Career support</span>
      <h2>Mock interviews</h2>
      {!data ? (
        <Waiting {...request} />
      ) : !data.length ? (
        <p>No upcoming requests.</p>
      ) : (
        data.map((b) => (
          <div className="folio-row" key={b.id}>
            <div>
              <strong>{b.displayName || b.email}</strong>
              <p>
                {b.email} · <time>{sessionTime(b.dueAt)}</time>
              </p>
              {b.status === "PENDING" ? (
                <details>
                  <summary>Review request</summary>
                  <form
                    className="slot-form"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void save("/" + b.id + "/decision", {
                        action: "confirm",
                        url: new FormData(e.currentTarget).get("link"),
                      })
                    }}
                  >
                    <p>Check the learner’s plan and the mentor’s availability before confirming.</p>
                    <label>
                      Meeting link
                      <input name="link" type="url" pattern="https://.+" placeholder="https://" required />
                    </label>
                    <div className="feedback-presets">
                      <button type="submit" disabled={pending}>
                        Confirm slot
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => void save("/" + b.id + "/decision", { action: "decline" })}
                      >
                        Decline
                      </button>
                    </div>
                  </form>
                </details>
              ) : (
                <span className="folio-status">Confirmed</span>
              )}
            </div>
          </div>
        ))
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
