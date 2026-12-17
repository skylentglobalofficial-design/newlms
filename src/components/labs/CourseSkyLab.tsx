import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { apiV1 } from "@/lib/api-base"
import { ensureCsrfToken } from "@/lib/auth-api"
import "./CourseSkyLab.css"

type Activity = {
  id: string
  key: string
  courseSlug: string
  courseTitle: string
  title: string
  isLockedAssignment: boolean
  blocked: boolean
  complete: boolean
  started: boolean
  submittedAt?: string
  submittedReason?: string
  response?: string
  grade?: number
  feedback?: string
}
type Result = {
  brief?: string
  text?: string
  revision?: number
  submittedAt?: string
  submittedReason?: string
}
const api = apiV1() + "/lms/skylab"

export function CourseSkyLab({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const [params, setParams] = useSearchParams()
  const [loaded, setLoaded] = useState<{ owner: string; rows: Activity[] } | null>(null)
  const rows = loaded?.owner === user?.id ? loaded?.rows : null
  const [failure, setFailure] = useState(false)
  const [attempt, reload] = useState(0)
  const slug = params.get("course") ?? params.get("track")
  const key = params.get("activity")
  const samples = params.get("samples") === "1"
  useEffect(() => {
    if (!user || samples) return
    setFailure(false)
    const controller = new AbortController()
    fetch(api, { credentials: "include", signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw Error()
        const payload = await response.json()
        if (!controller.signal.aborted) setLoaded({ owner: user.id, rows: payload.data })
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailure(true)
      })
    return () => controller.abort()
  }, [user?.id, samples, attempt])
  if (!ready) return <p role="status">Opening SkyLab…</p>
  if (!user || samples)
    return (
      <>
        {params.has("course") && !user ? (
          <div className="course-lab">
            <h1>Open your course project</h1>
            <Link className="portal-button" to={"/login?returnTo=" + encodeURIComponent("/labs?" + params)}>
              Sign in to SkyLab →
            </Link>
          </div>
        ) : (
          children
        )}
      </>
    )
  if (failure)
    return (
      <div className="course-lab">
        <p>We couldn’t load your course projects.</p>
        <button onClick={() => reload((v) => v + 1)}>Retry</button>
      </div>
    )
  if (!rows) return <p role="status">Loading your projects…</p>
  const list = slug ? rows.filter((item) => item.courseSlug === slug) : rows
  const item = list.find((a) => a.key === key) ?? list.find((a) => !a.complete && !a.blocked) ?? list[0]
  if (!item)
    return params.has("course") ? (
      <div className="course-lab">
        <h1>Course workspace</h1>
        <p>
          There’s no available SkyLab project for this course yet. Check your enrolment or open the lessons.
        </p>
        <Link to={"/learn/" + encodeURIComponent(slug ?? "")}>View course →</Link>
      </div>
    ) : (
      <>{children}</>
    )
  return (
    <div className="course-lab">
      <div className="lab-scope">
        <label>
          SkyLab · Enrolled projects
          <select
            value={item.id}
            onChange={(e) => {
              const selected = rows.find((row) => row.id === e.target.value)!
              setParams({ course: selected.courseSlug, activity: selected.key })
            }}
          >
            {rows.map((row) => (
              <option key={row.id} value={row.id}>
                {row.courseTitle} · {row.title}
              </option>
            ))}
          </select>
        </label>
        <Link to={"/learn/" + item.courseSlug}>Course lessons</Link>
        <Link to="/labs?samples=1">Practice examples</Link>
      </div>
      {item.blocked ? (
        <section className="lab-panel">
          <h2>{item.title}</h2>
          <p>Complete the preceding activity before opening this one.</p>
        </section>
      ) : (
        <Editor key={item.id} item={item} refresh={() => reload((v) => v + 1)} />
      )}
    </div>
  )
}

type Action = "start" | "save" | "complete" | "MANUAL_SUBMIT" | "LOCK_EXIT"
type Output = { headers: string[]; rows: string[][]; truncated: boolean } | { error: string }

function Editor({ item, refresh }: { item: Activity; refresh: () => void }) {
  const locked = item.isLockedAssignment
  const [text, setText] = useState(item.response ?? "")
  const [brief, setBrief] = useState("")
  const [csv, setCsv] = useState("")
  const [state, setState] = useState<"ready" | "starting" | "working" | "submitting" | "finished" | "failed">(
    item.submittedAt ? "finished" : "ready",
  )
  const [receipt, setReceipt] = useState<Result>(item)
  const [status, setStatus] = useState("")
  const [output, setOutput] = useState<Output>()
  const [running, setRunning] = useState(false)
  const session = useRef(crypto.randomUUID())
  const token = useRef("")
  const current = useRef(text),
    rev = useRef(0)
  const panel = useRef<HTMLElement>(null)
  const confirm = useRef<HTMLDialogElement>(null)
  const active = useRef(false),
    ending = useRef(false)
  const timer = useRef<number | undefined>(undefined),
    worker = useRef<Worker | undefined>(undefined)
  const alive = useRef(true)
  const cleanup = useRef<() => void>(() => {})
  const finalAction = useRef<Action>("LOCK_EXIT")
  const lastSaved = useRef(-1)
  const pendingSave = useRef<number | null>(null)
  function write(action: Action): Promise<Result> {
    const body = JSON.stringify({
      session: session.current,
      revision: rev.current,
      action,
      text: current.current,
    })
    return fetch(api + "/" + item.id, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": token.current },
      credentials: "include",
      keepalive: action === "LOCK_EXIT" || action === "MANUAL_SUBMIT",
      body,
    }).then(async (r) => {
      const payload = await r.json()
      if (!r.ok) throw Error(payload.error ?? "Unable to save this activity.")
      return payload.data
    })
  }
  function showReceipt(result: Result) {
    if (!alive.current) return
    setReceipt(result)
    if (result.text !== undefined) setText(result.text)
    setState("finished")
    refresh()
  }
  function finish(action: Action) {
    if (ending.current) return
    ending.current = true
    active.current = false
    finalAction.current = action
    cleanup.current()
    if (alive.current) setState("submitting")
    // The keepalive POST carries the latest buffer and the lock together. The server
    // writes both in one transaction, even if an earlier save is still in flight.
    const result = write(action)
    if (document.fullscreenElement === panel.current && document.fullscreenElement)
      void document.exitFullscreen().catch(() => {})
    result.then(showReceipt).catch(() => {
      if (!alive.current) return
      setStatus(
        "Submission is unconfirmed. Your editor is locked. Retry or reload to check the server receipt.",
      )
      setState("failed")
    })
  }
  // If the network was unavailable on exit, retry the same frozen buffer
  // on reconnect while this document survives. Never reopen the editor.
  useEffect(() => {
    if (!locked || state !== "failed") return
    const resend = () => {
      if (!ending.current) return
      ending.current = false
      finish(finalAction.current)
    }
    window.addEventListener("online", resend)
    return () => window.removeEventListener("online", resend)
  }, [locked, state])

  function save(heartbeat = false) {
    if (!active.current) return
    const version = rev.current
    if (locked && (pendingSave.current === version || (!heartbeat && lastSaved.current === version))) return
    pendingSave.current = version
    void write("save")
      .then((result) => {
        if (!active.current) return
        if (result.submittedAt) {
          active.current = false
          ending.current = true
          cleanup.current()
          showReceipt(result)
          return
        }
        lastSaved.current = Math.max(lastSaved.current, version)
        if (version === rev.current) setStatus("Saved")
      })
      .catch(() => {
        if (active.current && version === rev.current) {
          setStatus("Save interrupted. Reconnecting…")
          clearTimeout(timer.current)
          timer.current = window.setTimeout(() => save(true), 3500)
        }
      })
      .finally(() => {
        if (pendingSave.current === version) pendingSave.current = null
      })
  }
  function protect() {
    const exit = () => {
      if (active.current) finish("LOCK_EXIT")
    }
    const hidden = () => {
      if (document.visibilityState === "hidden") exit()
    }
    const fullscreen = () => {
      if (!document.fullscreenElement) exit()
    }
    // A captured blur on a text field also fires on an ordinary click on Save.
    // Listen for window blur only.
    const events = ["blur", "popstate", "beforeunload", "pagehide"] as const
    const heartbeat = window.setInterval(() => save(true), 20000)
    const reconnect = () => save(true)
    window.addEventListener("online", reconnect)
    if (locked) {
      events.forEach((name) => window.addEventListener(name, exit))
      document.addEventListener("visibilitychange", hidden)
      document.addEventListener("fullscreenchange", fullscreen)
    }
    cleanup.current = () => {
      clearInterval(heartbeat)
      window.removeEventListener("online", reconnect)
      clearTimeout(timer.current)
      events.forEach((name) => window.removeEventListener(name, exit))
      document.removeEventListener("visibilitychange", hidden)
      document.removeEventListener("fullscreenchange", fullscreen)
      worker.current?.terminate()
    }
  }
  async function start() {
    if (active.current || ending.current) return
    confirm.current?.close()
    setState("starting")
    setStatus("")
    if (locked && panel.current?.requestFullscreen) void panel.current.requestFullscreen().catch(() => {})
    try {
      token.current = await ensureCsrfToken()
      const data = await write("start")
      const prompt = data.brief ?? ""
      const starter = prompt.match(/~~~sql\n([\s\S]*?)\n~~~/)?.[1]
      const dataset = prompt.match(/~~~csv\n([\s\S]*?)\n~~~/)?.[1] ?? ""
      const value = data.text ?? starter ?? (dataset ? "SELECT * FROM project_data LIMIT 10" : "")
      current.current = value
      rev.current = data.revision ?? 0
      if (!alive.current) {
        if (locked) finish("LOCK_EXIT")
        return
      }
      setText(value)
      setCsv(dataset)
      setBrief(prompt.replace(/~~~(?:sql|csv)\n[\s\S]*?\n~~~/g, "").trim())
      active.current = true
      protect()
      setState("working")
      if (locked && (document.hidden || !document.hasFocus())) finish("LOCK_EXIT")
    } catch (e) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      setStatus(e instanceof Error ? e.message : "Please reconnect and try again.")
      setState("ready")
    }
  }
  useEffect(() => {
    alive.current = true
    if (!locked) void start()
    return () => {
      alive.current = false
      if (locked && active.current) finish("LOCK_EXIT")
      else if (active.current) {
        void write("save").catch(() => {})
        active.current = false
      }
      cleanup.current()
    }
  }, [])
  useEffect(() => {
    if (item.submittedAt && !active.current && !ending.current) {
      setState("finished")
      setReceipt(item)
      setText(item.response ?? "")
    }
  }, [item.submittedAt])
  function run() {
    worker.current?.terminate()
    const sqlWorker = new Worker(new URL("../../lib/public-sql.worker.ts", import.meta.url), {
      type: "module",
    })
    worker.current = sqlWorker
    setRunning(true)
    const close = (value: Output) => {
      clearTimeout(timeout)
      sqlWorker.terminate()
      if (alive.current) {
        setOutput(value)
        setRunning(false)
      }
    }
    const timeout = setTimeout(() => close({ error: "Query timed out. Simplify it and retry." }), 5000)
    sqlWorker.onmessage = (e) => close(e.data)
    sqlWorker.onerror = () => close({ error: "Could not start the SQL engine." })
    sqlWorker.postMessage({ sql: current.current, projectCsv: csv })
  }
  return (
    <section className="lab-panel" ref={panel}>
      <div className="lab-meta">
        {locked ? "Practical assignment · Lock Mode" : "Guided project · Practice"}
      </div>
      <h1>{item.title}</h1>
      <p>{item.courseTitle}</p>
      {state === "ready" && locked && item.started ? (
        <>
          <p>
            Already started. Return to the original window or check for a submission receipt after the
            connection timeout.
          </p>
          <button onClick={refresh}>Check status</button>
        </>
      ) : (
        state === "ready" &&
        locked && (
          <>
            <p>
              Prepare before starting. Keep this window active and type your work in the editor. You have one
              attempt.
            </p>
            <button onClick={() => confirm.current?.showModal()}>Start practical assignment →</button>
            <dialog ref={confirm} aria-labelledby="lock-title">
              <h2 id="lock-title">Start Lock Mode?</h2>
              <p>
                Once started, SkyLab enters Lock Mode. Switching tabs, leaving the window, or pressing Back
                will automatically lock and submit your assignment.
              </p>
              <p>
                Paste is disabled. Leaving fullscreen or losing connection for 90 seconds can also submit your
                last saved work.
              </p>
              <div className="lab-controls">
                <button className="quiet" onClick={() => confirm.current?.close()}>
                  Cancel
                </button>
                <button onClick={() => void start()}>Start Lock Mode</button>
              </div>
            </dialog>
          </>
        )
      )}
      {state === "working" && (
        <>
          <p className="lab-brief">{brief}</p>
          {csv && (
            <details>
              <summary>project_data · View input data</summary>
              <pre>{csv}</pre>
            </details>
          )}
          <label>
            Your work
            <textarea
              aria-label="Your work"
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              value={text}
              maxLength={10000}
              onPaste={(e) => {
                if (locked) {
                  e.preventDefault()
                  setStatus("Paste is disabled in Lock Mode.")
                }
              }}
              onDrop={(e) => {
                if (locked) e.preventDefault()
              }}
              onChange={(e) => {
                if (!active.current) return
                current.current = e.target.value
                setText(current.current)
                rev.current++
                setStatus("Saving…")
                clearTimeout(timer.current)
                timer.current = window.setTimeout(() => save(), locked ? 3500 : 350)
              }}
            />
          </label>
          <div className="lab-controls">
            <button className="quiet" disabled={running} onClick={run}>
              {running ? "Running…" : "Run SQL"}
            </button>
            {locked && (
              <span role="status" className="save-status">
                {status}
              </span>
            )}
            <button className="quiet" onClick={() => save()}>
              Save
            </button>
            {locked ? (
              <button onClick={() => finish("MANUAL_SUBMIT")}>Submit &amp; lock</button>
            ) : (
              <button
                onClick={async () => {
                  try {
                    await write("complete")
                    refresh()
                    setStatus("Practice complete. You can keep editing.")
                  } catch {
                    setStatus("Could not mark complete. Please retry.")
                  }
                }}
              >
                Mark complete
              </button>
            )}
          </div>
          {output &&
            ("error" in output ? (
              <p>{output.error}</p>
            ) : (
              <div className="lab-table">
                <table>
                  <thead>
                    <tr>
                      {output.headers.map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {output.rows.map((row, i) => (
                      <tr key={i}>
                        {row.map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {output.truncated && <p>First 100 rows shown.</p>}
              </div>
            ))}
        </>
      )}
      {state === "finished" ? (
        <>
          <h2>Submitted &amp; locked</h2>
          <p className="lab-meta">
            {receipt.submittedReason} ·{" "}
            {receipt.submittedAt &&
              new Date(receipt.submittedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}{" "}
            IST
          </p>
          <pre>{text || "No answer entered."}</pre>
          {item.grade != null && <p>Grade · {item.grade}</p>}
          {item.feedback && <p>{item.feedback}</p>}
        </>
      ) : locked && state === "working" ? null : (
        <p role="status">
          {state === "starting" ? "Opening…" : state === "submitting" ? "Submitting…" : status}
        </p>
      )}
      {state === "failed" && (
        <button
          onClick={() => {
            ending.current = false
            finish(finalAction.current)
          }}
        >
          Retry submission
        </button>
      )}
      {state === "ready" && !locked && status && <button onClick={() => void start()}>Retry</button>}
    </section>
  )
}
