import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react"
import { Link } from "react-router-dom"
import { useSiteContent } from "@/hooks/useSiteContent"
import "./SkyAIExperience.css"

type FeatureKey = "chat" | "workspace" | "insights" | "prompts" | "notes"
type ChatView = "explain" | "practice" | "summary"
type IconName = "spark" | "chat" | "workspace" | "insights" | "prompts" | "notes" | "arrow" | "check" | "book"

const icons: Record<IconName, string> = {
  spark: "m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z",
  chat: "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2zM7 9h10m-10 4h7",
  workspace: "M4 5h6l2 2h8v13H4zM8 12h8m-8 4h5",
  insights: "M4 3v17h17M8 15v-3m5 3V7m5 8v-5",
  prompts: "m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5",
  notes: "M5 3h10l4 4v14H5zM15 3v5h4M8 12h8m-8 4h6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  check: "m5 12 4 4L19 6",
  book: "M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2zm0 0v15",
}

function Icon({ name }: { name: IconName }) {
  return <svg className="sai-demo__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={icons[name]} /></svg>
}

const features: ReadonlyArray<{ key: FeatureKey; label: string; hint: string; icon: IconName }> = [
  { key: "chat", label: "Chat", hint: "Understand a concept", icon: "chat" },
  { key: "workspace", label: "Workspace", hint: "Organise your next steps", icon: "workspace" },
  { key: "insights", label: "Skill insights", hint: "Find what to practise", icon: "insights" },
  { key: "prompts", label: "Prompt library", hint: "Ask a useful question", icon: "prompts" },
  { key: "notes", label: "My notes", hint: "Keep your takeaways", icon: "notes" },
]

const promptCards: ReadonlyArray<{ title: string; description: string; icon: IconName; target: FeatureKey; chatView?: ChatView }> = [
  { title: "Explain it simply", description: "Break a concept into clear, everyday language.", icon: "book", target: "chat", chatView: "explain" },
  { title: "Check my understanding", description: "Practise with a question and review the reasoning.", icon: "insights", target: "chat", chatView: "practice" },
  { title: "Make a short summary", description: "Pull out the lesson's key points for revision.", icon: "notes", target: "chat", chatView: "summary" },
  { title: "Plan my next session", description: "Turn a topic into a few achievable study steps.", icon: "workspace", target: "workspace" },
]

export function SkyAIExperience({ embedded = false, resumeHref, progress }: { embedded?: boolean; resumeHref?: string; progress?: number }) {
  const { content } = useSiteContent()
  const section = content.sections.skyai
  const sample = content.aiPreview
  const uniqueId = useId().replace(/:/g, "")
  const [active, setActive] = useState<FeatureKey>("chat")
  const [chatView, setChatView] = useState<ChatView>("explain")
  const [answer, setAnswer] = useState<number | null>(null)
  const [completed, setCompleted] = useState<number[]>([])
  const [note, setNote] = useState("")
  const [horizontalTabs, setHorizontalTabs] = useState(false)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const feature = content.aiFeatures[active]
  const lessonHref = resumeHref || "/dashboard/student#skyai"
  const realProgress = typeof progress === "number" && Number.isFinite(progress) ? Math.min(100, Math.max(0, Math.round(progress))) : null

  // A newly published teaching example must not inherit answers or checkmarks
  // from the previous example. The visitor's own note remains theirs.
  useEffect(() => { setAnswer(null); setCompleted([]) }, [sample])
  useEffect(() => {
    const media = window.matchMedia("(max-width: 640px)")
    const update = () => setHorizontalTabs(media.matches)
    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  function addSampleNote() {
    setNote((current) => {
      if (current.includes(sample.summary)) return current
      return (current.trim() ? `${current.trimEnd()}\n\n${sample.summary}` : sample.summary).slice(0, 1200)
    })
  }

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (index + 1) % features.length
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (index - 1 + features.length) % features.length
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = features.length - 1
    else return
    event.preventDefault()
    setActive(features[next].key)
    tabRefs.current[next]?.focus()
  }

  function choosePrompt(target: FeatureKey, view?: ChatView) {
    if (view) setChatView(view)
    setActive(target)
    tabRefs.current[features.findIndex((item) => item.key === target)]?.focus()
  }

  return <section id={embedded ? undefined : "skyai"} className={"se-section se-wash sai-demo" + (embedded ? " se-embedded" : "")} aria-labelledby={embedded ? undefined : `${uniqueId}-heading`}>
    <div className="se-wrap">
      {!embedded && <header className="se-heading">
        <div><p className="se-eyebrow">{section.eyebrow}</p><h2 id={`${uniqueId}-heading`}>{section.title}</h2><p>{section.description}</p></div>
        <Link className="se-btn se-primary" to={lessonHref}>Explore SkyAI<Icon name="arrow" /></Link>
      </header>}

      <div className="sai-demo__product">
        <header className="sai-demo__bar"><strong><Icon name="spark" />SkyAI</strong><span className="sai-demo__example">Interactive guided example</span></header>
        <div className="sai-demo__layout">
          <div className="sai-demo__tabs" role="tablist" aria-label="Explore what SkyAI does" aria-orientation={horizontalTabs ? "horizontal" : "vertical"}>
            {features.map((item, index) => <button key={item.key} ref={(node) => { tabRefs.current[index] = node }} type="button" role="tab" aria-label={item.label} aria-describedby={`${uniqueId}-hint-${item.key}`} id={`${uniqueId}-tab-${item.key}`} aria-controls={`${uniqueId}-panel`} aria-selected={active === item.key} tabIndex={active === item.key ? 0 : -1} onClick={() => setActive(item.key)} onKeyDown={(event) => moveTab(event, index)}>
              <Icon name={item.icon} /><span><b>{item.label}</b><small id={`${uniqueId}-hint-${item.key}`}>{item.hint}</small></span>
            </button>)}
          </div>

          <div className="sai-demo__panel" role="tabpanel" tabIndex={0} id={`${uniqueId}-panel`} aria-labelledby={`${uniqueId}-tab-${active}`}>
            <header className="sai-demo__purpose"><p className="sai-demo__kicker">{active === "chat" ? "Understand · practise · revise" : active === "workspace" ? "Make learning manageable" : active === "insights" ? "Choose your next focus" : active === "prompts" ? "Start with a better question" : "Make the learning yours"}</p><h3>{feature.title}</h3><p>{feature.description}</p></header>

            {active === "chat" && <div className="sai-demo__chat">
              <div className="sai-demo__choices" role="group" aria-label="Try a SkyAI learning action">{([['explain', 'Explain'], ['practice', 'Practise'], ['summary', 'Summarise']] as const).map(([view, label]) => <button key={view} type="button" aria-pressed={chatView === view} onClick={() => setChatView(view)}>{label}</button>)}</div>
              <div className="sai-demo__question"><span>Example question</span><p>{chatView === "practice" ? sample.question : chatView === "summary" ? `Summarise ${sample.conceptTitle} for revision.` : feature.example}</p></div>
              <div className="sai-demo__response" aria-live="polite"><div className="sai-demo__response-label"><Icon name="spark" /><b>{chatView === "practice" ? "Try it yourself" : "Guided response"}</b></div>
                {chatView === "explain" && <><h4>{sample.conceptTitle}</h4><p>{sample.concept}</p><button className="sai-demo__text-action" type="button" onClick={() => setChatView("practice")}>Check your understanding<Icon name="arrow" /></button></>}
                {chatView === "summary" && <><h4>Key takeaway</h4><p>{sample.summary}</p><button className="sai-demo__text-action" type="button" onClick={() => { addSampleNote(); choosePrompt("notes") }}>Use this in my example note<Icon name="arrow" /></button></>}
                {chatView === "practice" && <><div className="sai-demo__answers" role="group" aria-label="Choose an answer">{sample.choices.map((choice, index) => <button type="button" key={choice.label} aria-pressed={answer === index} onClick={() => setAnswer(index)}>{choice.label}</button>)}</div>{answer !== null && sample.choices[answer] && <p className="sai-demo__feedback"><b>{sample.choices[answer].correct ? "That's right. " : "Try the idea once more. "}</b>{sample.concept}</p>}</>}
              </div>
            </div>}

            {active === "workspace" && <div className="sai-demo__workspace">
              <p className="sai-demo__example-prompt">{feature.example}</p>
              <div className="sai-demo__plan-head"><h4>Your example study session</h4><span>{completed.length}/{sample.planSteps.length} steps marked</span></div>
              <ul className="sai-demo__tasks">{sample.planSteps.map((step, index) => <li key={index}><label><input type="checkbox" checked={completed.includes(index)} onChange={(event) => setCompleted((current) => event.target.checked ? [...current, index] : current.filter((value) => value !== index))} /><span><small>Step {String(index + 1).padStart(2, "0")}</small>{step}</span></label></li>)}</ul>
              <div className="sai-demo__plan-foot"><p>Try the checklist. These marks belong to this preview.</p><button className="sai-demo__text-action" type="button" disabled={!completed.length} onClick={() => setCompleted([])}>Reset plan</button></div>
            </div>}

            {active === "insights" && <div className="sai-demo__insights">
              {realProgress !== null ? <div className="sai-demo__progress"><div className="sai-demo__ring" style={{ background: `conic-gradient(var(--se-violet) ${realProgress}%, #e7ddf7 0)` }}><b>{realProgress}%</b></div><div><h4>Current course progress</h4><p>This comes from your course completion. It is not a skill score.</p></div></div> : <div className="sai-demo__insight-intro"><span className="sai-demo__feature-icon"><Icon name="insights" /></span><div><h4>A direction for your next session</h4><p>{feature.example}</p></div></div>}
              <div className="sai-demo__focus-list"><div><span>01</span><p><b>Understand</b>Review the idea behind the lesson.</p><button type="button" aria-label="Try a concept explanation" onClick={() => choosePrompt("chat", "explain")}><Icon name="arrow" /></button></div><div><span>02</span><p><b>Apply</b>Check the reasoning with a practice question.</p><button type="button" aria-label="Try a practice question" onClick={() => choosePrompt("chat", "practice")}><Icon name="arrow" /></button></div><div><span>03</span><p><b>Reflect</b>Write what you understood in your own words.</p><button type="button" aria-label="Write an example note" onClick={() => choosePrompt("notes")}><Icon name="arrow" /></button></div></div>
              {realProgress === null && <p className="sai-demo__small">This shows how to use learning insights. Your personal progress appears after sign-in.</p>}
            </div>}

            {active === "prompts" && <div className="sai-demo__prompts"><p className="sai-demo__example-prompt">{feature.example}</p><div className="sai-demo__prompt-grid">{promptCards.map((item) => <button key={item.title} type="button" onClick={() => choosePrompt(item.target, item.chatView)}><Icon name={item.icon} /><b>{item.title}</b><span>{item.description}</span><small>Try this example<Icon name="arrow" /></small></button>)}</div></div>}

            {active === "notes" && <div className="sai-demo__notes"><label htmlFor={`${uniqueId}-note`}>Your example note</label><textarea id={`${uniqueId}-note`} value={note} onChange={(event) => setNote(event.target.value)} placeholder={feature.example} maxLength={1200} rows={6} /><div className="sai-demo__note-meta"><span>{note.length}/1,200 characters</span><span>Preview session only</span></div><div className="sai-demo__note-actions"><button className="se-btn se-outline" type="button" disabled={note.length >= 1200 || note.includes(sample.summary)} onClick={addSampleNote}>Add the sample takeaway</button><button className="sai-demo__text-action" type="button" disabled={!note} onClick={() => setNote("")}>Clear note</button></div><p className="sai-demo__small">Your note stays here while this preview is open. It is not saved to your account.</p></div>}
          </div>

          <aside className="sai-demo__companion">
            <img src="/images/skylent-approved-skyai.svg" alt="SkyAI violet learning companion" width="230" height="214" draggable={false} loading="lazy" />
            <div><p className="sai-demo__kicker">Built around your learning</p><h4>A little clarity.<br />A useful next step.</h4><p>{sample.intro}</p><Link className="se-btn se-outline" to={lessonHref}>{resumeHref ? "Open your lesson" : "Open my learning"}<Icon name="arrow" /></Link></div>
          </aside>
        </div>
        <footer className="sai-demo__disclosure"><Icon name="spark" /><p><b>Try the tools above.</b> Responses here are prepared examples. Open an enrolled lesson for course-specific SkyAI support.</p></footer>
      </div>
    </div>
  </section>
}

export default SkyAIExperience
