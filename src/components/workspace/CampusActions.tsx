import { useState, type FormEvent, type ReactNode } from "react"
import { apiV1 } from "@/lib/api-base"
import { ensureCsrfToken } from "@/lib/auth-api"
import "./Campus.css"
export const value = (form: FormData, name: string) => String(form.get(name) ?? "").trim()
export const instant = (form: FormData, name: string) => new Date(value(form, name)).toISOString()
export const time = (date: string) =>
  new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }) + " IST"
export function refreshSite() {
  if (typeof BroadcastChannel === "undefined") return
  const channel = new BroadcastChannel("skylent-catalogue")
  channel.postMessage("changed")
  channel.close()
}
export async function mutate(path: string, body: unknown, method = "POST") {
  const response = await fetch(apiV1() + path, {
    credentials: "include",
    method,
    headers: { "Content-Type": "application/json", "X-CSRF-Token": await ensureCsrfToken() },
    body: JSON.stringify(body),
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error || "Save failed. Check the fields and retry.")
  return result.data
}
export type Update = () => void
type Fields = {
  label: string
  path: string
  method?: string
  children?: ReactNode
  onSaved: Update
  payload?: (form: FormData) => unknown
  confirm?: string
  compact?: boolean
  disabled?: boolean
}
export function Action({
  label,
  path,
  method,
  children,
  onSaved,
  payload,
  confirm,
  compact,
  disabled,
}: Fields) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || disabled || (confirm && !window.confirm(confirm))) return
    setBusy(true)
    setError("")
    try {
      const form = new FormData(event.currentTarget)
      const body = payload ? await payload(form) : Object.fromEntries(form)
      await mutate("/campus" + path, body, method)
      refreshSite()
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check your connection and retry.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className={compact ? "campus-inline" : "campus-form"} onSubmit={submit}>
      {children}
      <button disabled={busy || disabled} className={compact ? "folio-link" : "folio-button"}>
        {busy ? "Saving…" : label}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
function localDate(iso?: string) {
  if (!iso) return ""
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export function SessionFields({
  session,
}: { session?: { startTime: string; endTime: string; meetingUrl?: string } } = {}) {
  return (
    <>
      <label>
        Start · local time
        <input name="startTime" defaultValue={localDate(session?.startTime)} type="datetime-local" required />
      </label>
      <label>
        End · local time
        <input name="endTime" defaultValue={localDate(session?.endTime)} type="datetime-local" required />
      </label>
      <label>
        Private meeting link
        <input
          name="meetingUrl"
          defaultValue={session?.meetingUrl}
          type="url"
          pattern="https://.*"
          required
        />
      </label>
    </>
  )
}
export const sessionPayload = (f: FormData) => ({
  ...Object.fromEntries(f),
  startTime: instant(f, "startTime"),
  endTime: instant(f, "endTime"),
})
export type Course = {
  id: string
  title: string
  courseId?: string | null
  checkout_slug?: string | null
  slug?: string
  seat_limit?: number | null
}
export type Person = { id: string; displayName: string | null; email: string }
export function Mentor({ mentors, name = "mentorId" }: { mentors: Person[]; name?: string }) {
  return (
    <label>
      Mentor
      <select name={name} required defaultValue="">
        <option value="">Select mentor</option>
        {mentors.map((m) => (
          <option key={m.id} value={m.id}>
            {m.displayName || m.email}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Programme({
  items,
  name = "programmeId",
  label = "Programme",
}: {
  items: Course[]
  name?: string
  label?: string
}) {
  return (
    <label>
      {label}
      <select required name={name} defaultValue="">
        <option value="">Choose from {items.length}</option>
        {items.map((p) => (
          <option value={p.id} key={p.id}>
            {p.title}
            {p.slug ? " / " + p.slug : ""}
            {p.seat_limit ? " · Max " + p.seat_limit : ""}
          </option>
        ))}
      </select>
    </label>
  )
}
