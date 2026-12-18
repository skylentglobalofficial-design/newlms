import { useState, useEffect } from "react"
import { useParams, Link } from "react-router-dom"
import { PageShell } from "../components/shared"
import { useAuth } from "../context/AuthContext"
import { ensureCsrfToken } from "../lib/auth-api"
import { foundingOfferForSlug } from "../../server/src/lib/founding-offers"
import "./Catalog.css"

type EventDetail = {
  id: string
  slug: string
  title: string
  description: string
  eventType: string
  status: string
  hostName: string | null
  startTime: string
  endTime: string
  timezone: string
  capacity: number | null
  meetingUrl: string | null
  isOnline: boolean
  location: string | null
  registrationCount: number
  spotsRemaining: number | null
  feeRupees?: number | null
  batchCourse?:string
  foundingFee?: number
  foundingCheckoutOpen?: boolean
  userRegistration: {
    status: string
    registeredAt: string
  } | null
}

export default function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { user } = useAuth()
  const [event, setEvent] = useState<EventDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [registering, setRegistering] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setEvent(null)
    setError(null)
    fetch(`/api/v1/events/${slug}`, { signal: controller.signal })
      .then(res => {
        if (res.status === 404) throw new Error("This event is not published.")
        if (!res.ok) throw new Error("The event schedule could not be checked. Try again shortly.")
        return res.json()
      })
      .then(json => setEvent(json.data))
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [slug, user?.id])

  const handleCancel = async () => {
    if (!user || !event) return
    setRegistering(true)
    setError(null)

    try {
      const token = await ensureCsrfToken()
      const res = await fetch(`/api/v1/events/${slug}/cancel`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": token,
        },
        credentials: "include",
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Cancellation failed")
      }

      setEvent((prev) =>
        prev
          ? {
              ...prev,
              userRegistration: null,
              registrationCount: prev.registrationCount - 1,
              spotsRemaining: prev.spotsRemaining !== null ? prev.spotsRemaining + 1 : null,
            }
          : null
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancellation failed")
    } finally {
      setRegistering(false)
    }
  }

  const formatDate = (iso: string) => {
    const d = new Date(iso)
    return d.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  }

  const formatTime = (iso: string) => {
    const d = new Date(iso)
    return d.toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
  }

  const founding = event ? foundingOfferForSlug(event.slug) : undefined
  const isPast = event ? new Date(founding ? event.endTime : event.startTime) < new Date() : false
  const isRegistered = event?.userRegistration?.status === "REGISTERED"
  const isFull = event?.spotsRemaining === 0

  if (loading) {
    return (
      <PageShell aurora={false}>
        <div className="cat-page">
          <section className="cat-hero">
            <div className="cat-rail">
              <p>Loading event...</p>
            </div>
          </section>
        </div>
      </PageShell>
    )
  }

  if (!event) {
    return (
      <PageShell aurora={false}>
        <div className="cat-page">
          <section className="cat-hero">
            <div className="cat-rail">
              <Link className="cat-back" to="/events">
                ← Back to events
              </Link>
              <h1>Event unavailable</h1>
              <p className="cat-lead">{error || "This event does not exist or has been removed."}</p>
            </div>
          </section>
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell aurora={false}>
      <div className="cat-page">
        <section className="cat-hero">
          <div className="cat-rail">
            <Link className="cat-back" to="/events">
              ← Back to events
            </Link>
            <div className="cat-intro">
              <div className="cat-intro-crumb">
                <span className="cat-mark">{event.eventType.replace("_", " ")}</span>
              </div>
              <div className="cat-intro-copy">
                <h1>{event.title}</h1>
                <p className="cat-lead">{event.description}</p>
                {event.hostName && (
                  <p className="cat-meta">
                    Hosted by <strong>{event.hostName}</strong>
                  </p>
                )}
              </div>
              <div className="cat-intro-meta">
                <div className="cat-facts">
                  <div className="cat-fact">
                    <span>Date</span>
                    <strong>{formatDate(event.startTime)}</strong>
                  </div>
                  <div className="cat-fact">
                    <span>Time</span>
                    <strong>
                      {formatTime(event.startTime)} - {formatTime(event.endTime)}
                    </strong>
                  </div>
                  {founding ? <div className="cat-fact"><span>Founding student fee</span><strong>₹{event.foundingFee ?? founding.fee}</strong></div> : event.feeRupees ? (
                    <div className="cat-fact">
                      <span>Registration fee</span>
                      <strong>₹{event.feeRupees}</strong>
                    </div>
                  ) : null}
                  <div className="cat-fact">
                    <span>Location</span>
                    <strong>{event.isOnline ? "Online" : event.location || "TBD"}</strong>
                  </div>
                  {event.capacity && (
                    <div className="cat-fact">
                      <span>Capacity</span>
                      <strong>
                        {event.registrationCount} / {event.capacity}
                      </strong>
                    </div>
                  )}
                </div>
                <div className="cat-intro-actions">
                  {error && <p style={{ color: "var(--skylent-color-error)", marginBottom: 12 }}>{error}</p>}
                  {isPast ? (
                    <button className="cat-btn cat-btn-ghost cat-btn-lg" disabled>
                      Event ended
                    </button>
                  ) : isRegistered ? (
                    <>
                      <p className="cat-note" style={{ marginBottom: 12 }}>
                        You are registered.
                      </p>
                      {!founding && <Link className="cat-btn cat-btn-ghost" to="/dashboard/student#student-projects" style={{ marginBottom: 8 }}>Open SkyLab →</Link> }
                      {event.meetingUrl && (
                        <a
                          className="cat-btn cat-btn-primary cat-btn-lg"
                          href={event.meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Join event
                        </a>
                      )}
                      {founding||event.batchCourse ? <a className="cat-btn cat-btn-ghost" href="mailto:support@skylent.live">Contact support for cancellation or refund</a> : <button
                        className="cat-btn cat-btn-ghost"
                        onClick={handleCancel}
                        disabled={registering}
                        style={{ marginTop: 8 }}
                      >
                        {registering ? "Cancelling..." : "Cancel registration"}
                      </button>}
                    </>
                  ) : isFull ? (
                    <button className="cat-btn cat-btn-ghost cat-btn-lg" disabled>
                      Event is full
                    </button>
                  ) : founding ? (
                    <Link className="cat-btn cat-btn-primary cat-btn-lg" to={"/sprint?track="+founding.key}>Review founding sprint</Link>
                  ) : event.batchCourse ? (
                    <Link className="cat-btn cat-btn-primary cat-btn-lg" to={"/programmes/"+encodeURIComponent(event.batchCourse)}>View course and enrolment</Link>
                  ) : event.feeRupees ? (
                    <Link className="cat-btn cat-btn-primary cat-btn-lg" to={`/checkout?kind=workshop&slug=${encodeURIComponent(event.slug)}`}>
                      Review registration
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="cat-section">
          <div className="cat-rail">
            <h2>About this event</h2>
            <p className="cat-lead" style={{ whiteSpace: "pre-wrap" }}>
              {event.description}
            </p>
            <p className="cat-fine">
              Schedule shown in Indian Standard Time (IST).
            </p>
          </div>
        </section>
      </div>
    </PageShell>
  )
}
