import { useEffect, useState, type ReactNode } from "react"
import { apiV1 } from "../../lib/api-base"
import { useAuth } from "../../context/AuthContext"

export function useWorkspace<T>(path: string) {
  const { user, ready } = useAuth()
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState<{ key: string; data?: T; error?: string; setup?: boolean }>()
  const key = [user?.id, path, revision].join("/")
  useEffect(() => {
    if (!ready || !user) return
    const request = new AbortController()
    async function read() {
      try {
        const response = await fetch(apiV1() + path, {
          credentials: "include",
          cache: "no-store",
          signal: request.signal,
        })
        const body = await response.json()
        if (request.signal.aborted) return
        if (
          response.status === 403 &&
          (body.code === "COLLEGE_MEMBERSHIP_REQUIRED" || body.code === "ORGANISATION_MEMBERSHIP_REQUIRED")
        ) {
          setState({ key, setup: true })
          return
        }
        if (path === "/health/ready" && body.status) {
          setState({ key, data: body })
          return
        }
        if (!response.ok || !body.data) throw Error()
        setState({ key, data: body.data })
      } catch {
        if (!request.signal.aborted) setState({ key, error: "We couldn’t load these records." })
      }
    }
    void read()
    if(!["/campus/study","/campus/office","/workspace/student"].includes(path))return ()=>request.abort()
    const sync=()=>{if(!document.hidden)void read()}
    const timer=window.setInterval(sync,12000)
    window.addEventListener("focus",sync)
    return () => {request.abort();window.clearInterval(timer);window.removeEventListener("focus",sync)}
  }, [key, path, ready, user?.id])
  return { ...(state?.key === key ? state : {}), reload: () => setRevision((i) => i + 1) }
}

export function Waiting({ error, reload }: { error?: string; reload: () => void }) {
  return error ? (
    <p role="alert">
      {error}{" "}
      <button className="folio-link" onClick={reload}>
        Try again
      </button>
    </p>
  ) : (
    <p role="status">Loading records…</p>
  )
}

export function Masthead({
  label,
  title,
  accent,
  children,
}: {
  label: string
  title: string
  accent: string
  children?: ReactNode
}) {
  return (
    <header className="folio-heading">
      <div>
        <span className="folio-kicker">{label}</span>
        <h1>
          {title} <em>{accent}</em>
        </h1>
      </div>
      {children}
    </header>
  )
}

export function Metric({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  )
}

export type Session = {
  title: string
  startTime: string
  endTime: string
  slug: string
  hostName: string | null
}
export function sessionTime(date: string) {
  return (
    new Date(date).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    }) + " IST"
  )
}
