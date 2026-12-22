import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  JOURNEYS, STAGES, type ProjectState, type StageIndex, freshProject, isComplete, metric, summary, detail, resumeLine, caseStudyText,
} from "./journey-data"
import { BriefArt, BuildArt, FolioArt } from "./JourneyArt"
import { useJourneyLink, writeShareableUrl } from "./JourneyContext"
import { initialJourney } from "./HeroV4"
import "./journey.css"

type Project = ProjectState & { step: StageIndex; sample: boolean }
const newProject = (): Project => ({ ...freshProject(), step: 0, sample: false })
const STAGE_ICONS = [
  "M4 19V5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h12",
  "m3 16 12-12a3.5 3.5 0 0 1 5 5L8 21l-6 1z",
  "M5 3h14q2 0 2 2v11q0 2-2 2H9l-6 3V5q0-2 2-2zm3 7 3 3 5-6",
  "M2 7q0-2 2-2h6l2 2h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM2 11h20",
  "M2 9h20v12H2zM8 9V5h8v4",
]

function Glyph({ path }: { path: string }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>
}

function Action({ children, onClick, primary = true }: { children: ReactNode; onClick: () => void; primary?: boolean }) {
  return <button type="button" className={"jl-action" + (primary ? " is-primary" : "")} onClick={onClick}>{children}{primary && <span aria-hidden="true"> →</span>}</button>
}

export function SkyLabWorkspaceV4({ fullLab }: { fullLab?: ReactNode }) {
  const { request } = useJourneyLink()
  const [k, setK] = useState(initialJourney)
  const [projects, setProjects] = useState<Project[]>(() => JOURNEYS.map(newProject))
  const [fromHero, setFromHero] = useState(false)
  const section = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const stageTabs = useRef<(HTMLButtonElement | null)[]>([])
  const j = JOURNEYS[k]
  const s = projects[k]
  const view: Project = s.sample && s.step >= 3 ? { ...s, a: true, b: true, level: 100, budget: 45 } : s
  const ok = isComplete(j, view)

  const update = (patch: Partial<Project> | ((p: Project) => Partial<Project>)) =>
    setProjects(all => all.map((p, i) => i === k ? { ...p, ...(typeof patch === "function" ? patch(p) : patch) } : p))

  useEffect(() => {
    if (!request) return
    setK(request.journey)
    setFromHero(true)
    setProjects(all => all.map((p, i) => i === request.journey
      ? { ...p, step: request.stage, sample: request.stage >= 3 && !isComplete(JOURNEYS[i], p) }
      : p))
    writeShareableUrl(JOURNEYS[request.journey].id, request.stage)
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    requestAnimationFrame(() => {
      section.current?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" })
      heading.current?.focus({ preventScroll: true })
    })
  }, [request])

  const goto = (step: number, focusTab = true) => {
    const next = Math.max(0, Math.min(4, step)) as StageIndex
    update(p => ({ step: next, sample: next < 3 ? false : p.sample }))
    writeShareableUrl(j.id, next)
    if (focusTab) requestAnimationFrame(() => stageTabs.current[next]?.focus({ preventScroll: true }))
  }
  const toggle = (key: "a" | "b") => update(p => ({ [key]: !p[key], previous: null, edit: false, returning: false, group: false, trial: false }))
  const reset = () => update({ ...freshProject(), answer: s.answer, reply: s.reply })
  const fix = () => update(p => ({ previous: { a: p.a, b: p.b }, a: true, b: true, edit: false, trial: false }))
  const undo = () => update(p => ({ ...(p.previous ?? { a: false, b: false }), previous: null, edit: false, trial: false }))
  const save = () => {
    const blob = new Blob([caseStudyText(j, view, s.sample)], { type: "text/plain;charset=utf-8" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = `SkyLab-${j.id}-case-study.txt`
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 20000)
  }
  const art = {
    ticket: () => update(p => ({ returning: !p.returning, trial: false })),
    riders: () => update(p => ({ group: !p.group, trial: false })),
    group: () => update(p => ({ edit: !p.edit })),
    test: () => update({ trial: true }),
  }

  const canvasLabel = [j.subject + " brief", j.workspace.tool, "Revision preview", "Portfolio", "Interview"][s.step]
  const canvasNote = ["Sample project", "Interactive", "Sample feedback", s.sample ? j.name + "’s example" : "Your version", j.role][s.step]
  const status = s.step === 1 ? detail(j, s) : `${j.project}, ${STAGES[s.step]}`

  let canvas: ReactNode
  if (s.step === 0) canvas = <BriefArt journey={j} quiz={false}/>
  else if (s.step >= 3) canvas = <FolioArt journey={j} s={view} label={s.step === 4 ? "Interview prep" : undefined}/>
  else canvas = <BuildArt journey={j} s={s} act={s.step === 1 ? art : undefined}/>

  let tools: ReactNode
  if (s.step === 0) tools = <>
    <span className="jl-cap">The brief</span>
    <p>{j.workspace.brief}</p>
    <p className="jl-q">{j.lesson}</p>
    <div className="jl-answers">{j.answers.map((answer, i) =>
      <button key={answer} type="button" aria-pressed={s.answer === i} onClick={() => update({ answer: i })}>{answer}</button>)}</div>
    {s.answer >= 0 && <p className={"jl-explain" + (s.answer === j.right ? " is-right" : "")} role="status">{s.answer === j.right ? "Exactly. " : "Try again. "}{j.why}</p>}
    <div className="jl-buttons"><Action onClick={() => goto(1)}>Build in SkyLab</Action></div>
  </>
  else if (s.step === 1) tools = <>
    <span className="jl-cap">Your turn</span>
    <h4>{j.workspace.buildHead}</h4>
    <p>{j.workspace.description}</p>
    <div className="jl-settings">
      {j.workspace.switches.map((label, i) => {
        const key = i ? "b" : "a"
        return <button key={label} type="button" className="jl-switch" role="switch" aria-checked={s[key]} onClick={() => toggle(key)}>{label}<i aria-hidden="true"/></button>
      })}
      {j.kind === "cafe" && <label className="jl-range"><span>Sales vs plan<output>{s.level}%</output></span>
        <input type="range" min={70} max={120} step={5} value={s.level} onChange={e => update({ level: +e.target.value })}/></label>}
      {j.kind === "campaign" && <label className="jl-range"><span>Sampling budget<output>{s.budget}%</output></span>
        <input type="range" min={10} max={90} step={5} value={s.budget} onChange={e => update({ budget: +e.target.value })}/></label>}
    </div>
    <p className="jl-inline" aria-live="polite">{detail(j, s)}</p>
    <div className="jl-buttons"><Action onClick={() => goto(2)}>Get feedback</Action><Action primary={false} onClick={reset}>Reset draft</Action></div>
  </>
  else if (s.step === 2) tools = <>
    <span className="jl-cap">Reviewed by {j.workspace.mentor} · Illustrative</span>
    <h4>{ok ? "Review your revision." : "Try this revision."}</h4>
    <p>{j.note}</p>
    <div className="jl-compare"><s>{metric(j, { ...s, a: false, b: false })}</s><span aria-hidden="true">→</span><b>{metric(j, { ...s, a: true, b: true })}</b></div>
    <p>{ok ? summary(j, s) : "Your draft · " + metric(j, s)}</p>
    <div className="jl-buttons">{ok
      ? <><Action onClick={() => goto(3)}>See portfolio</Action>{s.previous && <Action primary={false} onClick={undo}>Compare draft</Action>}</>
      : <><Action onClick={fix}>{j.change}</Action><Action primary={false} onClick={() => goto(1)}>Edit draft</Action></>}</div>
  </>
  else if (s.step === 3) tools = <>
    <span className="jl-cap">Show your work</span>
    <h4>From project to portfolio.</h4>
    <p>{j.workspace.brief}</p>
    <p className="jl-q">Draft résumé line</p>
    <p className="jl-explain">{resumeLine(j, view)}</p>
    <div className="jl-buttons"><Action onClick={() => goto(4)}>Practise interview</Action><Action primary={false} onClick={save}>Save case study</Action></div>
  </>
  else tools = <>
    <span className="jl-cap">{s.sample ? "Example" : "Mock interview"} · {j.role}</span>
    <h4>{j.ask}</h4>
    <label className="jl-reply-label" htmlFor="jl-reply">Your response</label>
    <textarea id="jl-reply" maxLength={650} placeholder="I noticed … so I changed …" value={s.reply} onChange={e => update({ reply: e.target.value })}/>
    <details className="jl-hint"><summary>See an example answer</summary><p>{j.reply}</p></details>
    <p className="jl-next"><b>Next step</b> · {j.next}</p>
    <p className="jl-ai">AI helps here with review hints and interview practice. The work and the decision stay yours.</p>
    <div className="jl-buttons"><Action onClick={save}>Save case study</Action><Action primary={false} onClick={() => goto(1)}>Edit project</Action></div>
  </>

  return <section id="try-a-project" ref={section} className="stone v4-lab" aria-labelledby="v4-lab-title">
    <div className="portal-width">
      {fromHero && <p className="jl-here">You’re on: {j.chip}, {STAGES[s.step]} · <a href="#hero">Back to the story</a></p>}
      <div className="jl-head">
        <div>
          <p className="portal-label">SkyLab · Try a project</p>
          <h2 id="v4-lab-title">Try the work <em>before you enrol.</em></h2>
        </div>
        <p>Every programme follows the same five stages: read a brief, build in SkyLab, act on mentor review, publish a portfolio piece and practise the interview. Pick a field and try a short sample.</p>
      </div>
      <div className="jl-fields" role="group" aria-label="Choose a sample project">
        {JOURNEYS.map((item, i) => <button key={item.id} type="button" aria-pressed={i === k} onClick={() => { setK(i); writeShareableUrl(item.id, projects[i].step) }}>
          <img src={item.photos[0].src} alt="" width={28} height={28} loading="lazy" style={{ objectPosition: item.photos[0].position }}/>
          <span><b>{item.chip}</b><small>{item.project}</small></span>
          {isComplete(item, projects[i]) && <em className="jl-done" aria-label="revised">✓</em>}
        </button>)}
      </div>
      <div className="jl-workspace" data-kind={j.kind} data-step={s.step}>
        <div className="jl-top">
          <div className="jl-subject"><b>{j.subject}</b><small>{j.name}’s sample project · {j.chip} · Sample journey</small></div>
          <h3 ref={heading} tabIndex={-1}>{j.workspace.heading}</h3>
          <p className="jl-status" role="status">{status}</p>
        </div>
        <div className="jl-stages" role="group" aria-label="Project stages">
          {STAGES.map((name, i) => <button key={name} ref={node => { stageTabs.current[i] = node }} type="button" aria-pressed={i === s.step} onClick={() => goto(i, false)}>
            <i>{i + 1}</i>{name}
          </button>)}
        </div>
        <div className="jl-body">
          <div className="jl-canvas">
            <div className="jl-canvas-bar"><Glyph path={STAGE_ICONS[s.step]}/>{canvasLabel}<span>{canvasNote}</span></div>
            <div className="jl-canvas-space">{canvas}</div>
          </div>
          <div className="jl-tools">
            {s.step >= 3 && <button type="button" className="jl-version" onClick={() => update(p => ({ sample: !p.sample }))}>
              {s.sample ? "View my version" : `View ${j.name}’s example`} <span aria-hidden="true">→</span></button>}
            {tools}
            <div className="jl-mobile-nav">
              <button type="button" className="jl-action" disabled={s.step === 0} onClick={() => goto(s.step - 1, false)}>Back</button>
              <button type="button" className="jl-action is-primary" disabled={s.step === 4} onClick={() => goto(s.step + 1, false)}>Next</button>
            </div>
          </div>
        </div>
      </div>
      <div className="jl-foot">
        <p>Illustrative exercise with sample figures. It does not issue a credential or a verified result.</p>
        {fullLab}
      </div>
    </div>
  </section>
}

export function LazySkyLabWorkspaceV4({ fullLab }: { fullLab?: ReactNode }) {
  const { request } = useJourneyLink()
  const [ready, setReady] = useState(false)
  const marker = useRef<HTMLElement>(null)

  useEffect(() => {
    if (request) setReady(true)
  }, [request])

  useEffect(() => {
    if (ready) return
    const node = marker.current
    if (!node || typeof IntersectionObserver === "undefined") { setReady(true); return }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setReady(true)
    }, { rootMargin: "480px 0px" })
    observer.observe(node)
    return () => observer.disconnect()
  }, [ready])

  if (ready) return <SkyLabWorkspaceV4 fullLab={fullLab}/>
  return <section ref={marker} id="try-a-project" className="v4-lab-placeholder stone" aria-hidden="true">
    <div className="portal-width"><p>SkyLab loads as you reach it.</p></div>
  </section>
}
