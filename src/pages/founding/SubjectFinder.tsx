import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { askSiteAi, checkSiteAiAvailable, type SiteAiTurn } from "@/lib/skylent-api"
import { CloseIcon } from "@/components/CloseIcon"
import { catalogueHref, interestFor, modeOf, type Subject } from "./programme-discovery"
import { money, programmeHref, type useProgrammes } from "./PublicCatalogue"

type Props = {
  catalogue: ReturnType<typeof useProgrammes>
  subjects: Subject[]
  close: () => void
  explore: (subject: string) => void
}

function AskSkyAI() {
  const [available, setAvailable] = useState<boolean>()
  const [turns, setTurns] = useState<SiteAiTurn[]>([])
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const request = useRef<AbortController | null>(null)
  const thread = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    void checkSiteAiAvailable(AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]))
      .then(ok => { if (!controller.signal.aborted) setAvailable(ok) })
    return () => { controller.abort(); request.current?.abort() }
  }, [])
  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [turns])
  async function send(e: FormEvent) {
    e.preventDefault()
    if (!draft.trim() || request.current || !available) return
    const next: SiteAiTurn[] = [...turns, {role: "user", content: draft.trim()}]
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setFailed(false)
    try {
      const result = await askSiteAi(next, AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]))
      if (controller.signal.aborted) return
      if (!result.answer) throw Error("Empty reply")
      // The catalogue alone owns destinations and prices. Never navigate on generated text.
      setTurns([...next, {role: "assistant", content: result.answer}])
      setDraft("")
    } catch {
      if (!controller.signal.aborted) setFailed(true)
    } finally {
      if (!controller.signal.aborted) setBusy(false)
      request.current = null
    }
  }
  if (!available) return <p role="status">{available === false
    ? "SkyAI chat is unavailable. You can still use the subject finder above."
    : "Checking SkyAI chat…"}</p>
  return <form onSubmit={send} className="subject-chat">
    <label htmlFor="subject-question">Ask SkyAI about a course</label>
    <div ref={thread} role="log" aria-label="Conversation with SkyAI">
      {turns.map((turn,i) => <p key={i}><strong>{turn.role === "user" ? "You" : "SkyAI"}</strong> {turn.content}</p>)}
    </div>
    <div className="finder-input">
      <input id="subject-question" value={draft} maxLength={600} required placeholder="What fits my interests?" readOnly={busy} onChange={e => setDraft(e.target.value)}/>
      <button className="portal-button" type="submit" disabled={busy || !draft.trim()}>{busy ? "Asking…" : "Ask"}</button>
    </div>
    {failed && <p role="alert">Couldn’t get a reply. Try again or use the finder above.</p>}
    <small>AI can make mistakes. Confirm fees and dates on the course page. Leave out personal details.</small>
  </form>
}

export function SubjectFinder({catalogue, subjects, close, explore}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [choice, setChoice] = useState("")
  const [mode, setMode] = useState("")
  const current = subjects.find(s => s.name === choice)
  const matches = current?.rows.filter(p => !mode || modeOf(p) === mode) ?? []
  // Restore focus while the native dialog is still connected to the page.
  useLayoutEffect(() => {
    const dialog = ref.current!
    const opener = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (opener instanceof HTMLElement) opener.focus({preventScroll:true})
    }
  }, [])
  return <dialog ref={ref} className="portal-dialog subject-finder" aria-labelledby="finder-title"
    onCancel={close} onClick={e => {if (e.target === e.currentTarget) close()}}>
    <div>
      <div className="portal-line"><h2 id="finder-title">Find your direction</h2>
        <button type="button" aria-label="Close" onClick={close}><CloseIcon/></button>
      </div>
      {catalogue.status !== "ready" ? <p role="status">{catalogue.status === "loading" ? "Loading subjects…" :
        <>We couldn’t load the catalogue. <button type="button" onClick={catalogue.reload}>Try again</button></>}</p>
        : !subjects.length ? <p>No subjects are listed right now.</p> : <>
        <p>What would you enjoy doing? Choose a task to see matching programmes.</p>
        <div className="finder-options" role="group" aria-label="Choose a task">
          {subjects.map(s => <button key={s.name} type="button" aria-pressed={s.name === choice}
            onClick={() => {setChoice(s.name); setMode("")}}>{interestFor(s)}</button>)}
        </div>
        {current && <>
          <label>Study format
            <select value={mode} onChange={e=>setMode(e.target.value)}>
              <option value="">Any format</option><option>Self-paced</option><option>Live online</option>
            </select>
          </label>
          <div className="finder-results" aria-live="polite">
            {!matches.length ? <p>No {mode.toLowerCase()} options listed for {current.name}. Try another format.</p> :
              <><strong>{current.name} · {matches.length} {matches.length === 1 ? "match" : "matches"}</strong>
              {matches.slice(0,3).map(p => <Link key={p.id} to={programmeHref(p)}>{p.title} →
                <small>{modeOf(p)} · {p.duration_label} · {p.fee_inr ? money(p.fee_inr) : "Free"}</small>
              </Link>)}
              <Link className="fl-text-link" to={catalogueHref(current.name, mode)}>Check availability →</Link></>}
          </div>
          <button type="button" className="portal-button" onClick={()=>explore(current.name)}>Preview {current.name} work →</button>
        </>}
      </>}
      <AskSkyAI/>
      <Link className="fl-text-link" to="/path">Explore your goals step by step →</Link>
    </div>
  </dialog>
}
