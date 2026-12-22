import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type CSSProperties, type PointerEvent, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { JOURNEYS, STAGES, findJourney, type StageIndex } from "./journey-data"
import { StageArt } from "./JourneyArt"
import { useJourneyLink } from "./JourneyContext"
import "./journey.css"

const SLIDE_MS = 3500
const DISCIPLINE_KEY = "skylent:hero-discipline"
const wrap = (value: number, size: number) => (value + size) % size

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)")
    if (!query) return
    const update = () => setReduced(query.matches)
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])
  return reduced
}

function useDesktopHero() {
  const [desktop, setDesktop] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(min-width: 1024px)").matches)
  useEffect(() => {
    const query = window.matchMedia?.("(min-width: 1024px)")
    if (!query) return
    const update = () => setDesktop(query.matches)
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])
  return desktop
}

function Icon({ path, size = 18 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>
}

const ICONS = {
  layer: "M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  prev: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  pause: "M8 5v14M16 5v14",
  play: "M7 4.5v15l12-7.5z",
}

export function initialJourney() {
  try {
    const params = new URLSearchParams(window.location.search)
    const fromLink = findJourney(params.get("d") ?? params.get("discipline") ?? params.get("utm_content"))
    if (fromLink >= 0) return fromLink
    const saved = findJourney(localStorage.getItem(DISCIPLINE_KEY))
    if (saved >= 0) return saved
  } catch { /* Storage can be unavailable in private browsing. */ }
  return Math.max(0, findJourney("tech"))
}

function remember(id: string) {
  try { localStorage.setItem(DISCIPLINE_KEY, id) } catch { /* Storage can be unavailable in private browsing. */ }
}

export function HeroV4({ pill, proof }: { pill?: ReactNode; proof?: ReactNode }) {
  const reduced = useReducedMotion()
  const desktop = useDesktopHero()
  const { openWorkspace } = useJourneyLink()
  const [journey, setJourney] = useState(initialJourney)
  const [stage, setStage] = useState<StageIndex>(0)
  const [playing, setPlaying] = useState(false)
  const [held, setHeld] = useState(false)
  const [inView, setInView] = useState(true)
  const [cycle, setCycle] = useState(0)
  const [drag, setDrag] = useState(0)
  const [announce, setAnnounce] = useState("")
  const [playedOnce, setPlayedOnce] = useState(false)
  const region = useRef<HTMLDivElement>(null)
  const stageButtons = useRef<(HTMLButtonElement | null)[]>([])
  const pointer = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const current = JOURNEYS[journey]

  useEffect(() => {
    if (desktop && !reduced && !playedOnce) setPlaying(true)
    if (!desktop || reduced) setPlaying(false)
  }, [desktop, reduced, playedOnce])

  useEffect(() => {
    const node = region.current
    if (!node || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= 0.4), { threshold: [0, 0.4] })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const running = playing && !held && inView && !reduced && desktop

  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(() => {
      if (stage === 4) {
        setStage(3)
        setPlaying(false)
        setPlayedOnce(true)
      } else {
        setStage(value => (value + 1) as StageIndex)
      }
    }, SLIDE_MS)
    return () => window.clearTimeout(timer)
  }, [running, stage, journey, cycle])

  const show = useCallback((nextJourney: number, nextStage: number, focus = false) => {
    setPlaying(false)
    setPlayedOnce(true)
    setJourney(nextJourney)
    setStage(nextStage as StageIndex)
    const j = JOURNEYS[nextJourney]
    setAnnounce(`${j.chip}, ${j.project}. ${STAGES[nextStage]}, ${nextStage + 1} of 5. ${j.captions[nextStage]}`)
    if (focus) requestAnimationFrame(() => stageButtons.current[nextStage]?.focus({ preventScroll: true }))
  }, [])

  const step = useCallback((delta: number, focus = false) => {
    show(journey, wrap(stage + delta, STAGES.length), focus)
  }, [journey, stage, show])

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
    if ((event.target as HTMLElement).closest("input,textarea,select")) return
    event.preventDefault()
    step(event.key === "ArrowRight" ? 1 : -1, true)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const p = pointer.current
    if (!p || p.id !== event.pointerId) return
    const dx = event.clientX - p.x, dy = event.clientY - p.y
    if (!p.moved && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy))) return
    if (!p.moved) { p.moved = true; event.currentTarget.setPointerCapture(event.pointerId) }
    setDrag(reduced ? 0 : Math.max(-120, Math.min(120, dx)))
  }
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const p = pointer.current
    if (!p || p.id !== event.pointerId) return
    pointer.current = null
    setDrag(0)
    const dx = event.clientX - p.x
    if (p.moved && event.type === "pointerup" && Math.abs(dx) > 44) step(dx < 0 ? 1 : -1)
  }

  const togglePlay = () => {
    if (playing) { setPlaying(false); return }
    if (stage >= 3) setStage(0)
    setCycle(value => value + 1)
    setPlaying(true)
  }

  const photo = current.photos[stage < 2 ? 0 : 1]

  return <section id="hero" className="individual-hero v4-hero" aria-labelledby="hero-title">
    <div className="portal-width">
      <div className="v4-grid">
        <div className="portal-copy v4-copy">
          <p className="portal-label identity">Sample journey · Mentor review · Portfolio</p>
          <h1 id="hero-title">Let your <em className="v4-mark">work<svg viewBox="0 0 212 17" preserveAspectRatio="none" aria-hidden="true"><path d="M1 11C43 3 130 -4 199 5C218 8 215 12 197 10C129 6 53 11 5 16C2 17 -1 14 1 11Z" fill="currentColor"/></svg></em> introduce you.</h1>
          <p className="v4-intro">Do a real brief, get mentor review, leave with a portfolio piece and interview answers.</p>
          <div className="portal-actions v4-actions">
            <button type="button" className="portal-button v4-try" onClick={() => openWorkspace(journey, stage)}>
              <Icon path={ICONS.layer}/><span>Try a project</span>
            </button>
            <Link className="portal-button secondary" to="/#programmes"><span>See programmes</span></Link>
          </div>
          <p className="v4-trust">Mentor review on every project · Campus partners SSU and JKU · <a href="#mentors">Meet the mentors</a></p>
          {pill}
        </div>

        <div className="v4-side">
          <div className="v4-chips" role="group" aria-label="Choose a discipline">
            {JOURNEYS.map((item, i) => <button key={item.id} type="button" className="v4-chip" aria-pressed={i === journey}
              onClick={() => { remember(item.id); show(i, 0) }}>
              <b>{item.chip}</b><small>{item.project}</small>
            </button>)}
          </div>
          <div className="v4-show" ref={region} role="region" aria-roledescription="carousel" aria-label="Sample project, from brief to interview"
            onKeyDown={onKey} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setHeld(false) }}>
            <div className="v4-viewport" data-dragging={drag !== 0 || undefined} style={{ "--v4-drag": drag + "px" } as CSSProperties}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
              <figure className="v4-slide" data-offset="0" aria-roledescription="slide"
                aria-label={`${stage + 1} of 5: ${STAGES[stage]}`}>
                <div className="v4-photo">
                  <img src={photo.src} alt={photo.alt} width={720} height={480} loading="eager"
                    fetchPriority="high" style={{ objectPosition: photo.position }} draggable={false}/>
                  <span className="v4-who"><b>{current.name}</b> · {current.chip} · Sample journey</span>
                  <small className="v4-credit">Photo: {photo.credit}</small>
                </div>
                <div className="v4-card"><StageArt journey={current} stage={stage}/></div>
                <figcaption className="v4-caption">
                  <span className="v4-step">{String(stage + 1).padStart(2, "0")} · {STAGES[stage]}</span>
                  <b>{current.captions[stage]}</b>
                  <button type="button" className="v4-open" onClick={() => openWorkspace(journey, stage)}>
                    Open in SkyLab <span aria-hidden="true">→</span>
                  </button>
                </figcaption>
              </figure>
            </div>
            <p className="v4-of-five">{stage + 1} of 5 · {STAGES[stage]}</p>
            <div className="v4-controls">
              <button type="button" className="v4-nav" aria-label="Previous stage" onClick={() => step(-1)}><Icon path={ICONS.prev}/></button>
              <div className="v4-stages" role="group" aria-label={`${current.project} stages`}>
                {STAGES.map((name, i) => <button key={name} ref={node => { stageButtons.current[i] = node }} type="button"
                  className="v4-stage" aria-pressed={i === stage} aria-label={`${name}, stage ${i + 1} of 5`} onClick={() => show(journey, i)}>
                  <span className="v4-stage-label">{name}</span>
                  <i className="v4-stage-bar" aria-hidden="true">{i === stage && <em key={`${journey}-${stage}-${cycle}`} data-running={running || undefined}
                    style={{ animationDuration: SLIDE_MS + "ms" }}/>}{i < stage && <em data-done/>}</i>
                </button>)}
              </div>
              <button type="button" className="v4-nav" aria-label="Next stage" onClick={() => step(1)}><Icon path={ICONS.next}/></button>
              {desktop && <button type="button" className="v4-play" onClick={togglePlay}
                aria-label={playing ? "Pause automatic slides" : "Replay automatic slides"} disabled={reduced}>
                <Icon path={playing ? ICONS.pause : ICONS.play} size={15}/>
              </button>}
            </div>
            <p className="v4-sr" role="status" aria-live="polite">{announce}</p>
          </div>
        </div>
      </div>
      {proof}
    </div>
  </section>
}
