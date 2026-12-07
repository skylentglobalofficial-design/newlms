import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react"
import { Link } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { useSiteContent } from "@/hooks/useSiteContent"
import { aiSampleRevisions, appendSampleTakeaway, skyAILearningAction } from "@/lib/homepage-demo-state"
import type { AiFeatureKey } from "@/lib/site-content"
import "./SkyAIExperience.css"

type ChatView = "explain" | "practice" | "summary"
type IconName = "spark" | "chat" | "workspace" | "insights" | "prompts" | "notes" | "arrow" | "book"
const icons: Record<IconName, string> = {
  spark: "m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z",
  chat: "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2zM7 9h10m-10 4h7",
  workspace: "M4 5h6l2 2h8v13H4zM8 12h8m-8 4h5",
  insights: "M4 3v17h17M8 15v-3m5 3V7m5 8v-5",
  prompts: "m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5",
  notes: "M5 3h10l4 4v14H5zM15 3v5h4M8 12h8m-8 4h6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  book: "M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2zm0 0v15",
}
function Icon({ name }: { name: IconName }) {
  return <svg className="sai-demo__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={icons[name]} /></svg>
}
const features: ReadonlyArray<{ key: AiFeatureKey; icon: IconName }> = [
  { key: "chat", icon: "chat" }, { key: "workspace", icon: "workspace" },
  { key: "insights", icon: "insights" }, { key: "prompts", icon: "prompts" }, { key: "notes", icon: "notes" },
]
const promptActions = {
  explain: { target: "chat", view: "explain", icon: "book" },
  practice: { target: "chat", view: "practice", icon: "insights" },
  summary: { target: "chat", view: "summary", icon: "notes" },
  plan: { target: "workspace", view: undefined, icon: "workspace" },
  notes: { target: "notes", view: undefined, icon: "notes" },
} as const

export function SkyAIExperience({ embedded = false, resumeHref, progress }: { embedded?: boolean; resumeHref?: string; progress?: number }) {
  const { content } = useSiteContent()
  const { user } = useAuth()
  const section = content.sections.skyai
  const sample = content.aiPreview
  const uniqueId = useId().replace(/:/g, "")
  const [active, setActive] = useState<AiFeatureKey>("chat")
  const [chatView, setChatView] = useState<ChatView>("explain")
  const [answer, setAnswer] = useState<number | null>(null)
  const [completed, setCompleted] = useState<number[]>([])
  const [note, setNote] = useState("")
  const [noteNotice, setNoteNotice] = useState("")
  const [horizontalTabs, setHorizontalTabs] = useState(false)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const feature = content.aiFeatures[active]
  const learningAction = skyAILearningAction(user?.role ?? null, resumeHref)
  const realProgress = typeof progress === "number" && Number.isFinite(progress) ? Math.min(100, Math.max(0, Math.round(progress))) : null
  const revisions = aiSampleRevisions(sample)

  // Refreshes and unrelated CMS edits preserve visitor work. Only the relevant
  // teaching content invalidates an answer or a checklist; notes remain untouched.
  useEffect(() => { setAnswer(null) }, [revisions.practice])
  useEffect(() => { setCompleted([]) }, [revisions.plan])
  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)")
    const update = () => setHorizontalTabs(media.matches)
    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  function addSampleNote() {
    const result = appendSampleTakeaway(note, sample.summary)
    setNote(result.note)
    setNoteNotice(result.status === "too-long"
      ? "There is not enough room for the complete takeaway. Your note has been kept as it is."
      : result.status === "already-present" ? "This takeaway is already in your note." : "Sample takeaway added.")
  }
  function focusTab(index: number) {
    tabRefs.current[index]?.focus({ preventScroll: true })
    tabRefs.current[index]?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" })
  }
  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index
    if (event.key === "ArrowRight" || (!horizontalTabs && event.key === "ArrowDown")) next = (index + 1) % features.length
    else if (event.key === "ArrowLeft" || (!horizontalTabs && event.key === "ArrowUp")) next = (index - 1 + features.length) % features.length
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = features.length - 1
    else return
    event.preventDefault()
    setActive(features[next].key)
    focusTab(next)
  }
  function choosePrompt(target: AiFeatureKey, view?: ChatView) {
    if (view) setChatView(view)
    setActive(target)
    focusTab(features.findIndex(item => item.key === target))
  }
  const actionState = learningAction.returnTo ? { returnTo: learningAction.returnTo } : undefined

  return <section id={embedded ? undefined : "skyai"} className={"se-section se-wash sai-demo" + (embedded ? " se-embedded" : "")} aria-labelledby={embedded ? undefined : uniqueId + "-heading"}>
    <div className="se-wrap">
      {!embedded && <header className="se-heading">
        <div><p className="se-eyebrow">{section.eyebrow}</p><h2 id={uniqueId + "-heading"}>{section.title}</h2><p>{section.description}</p></div>
        <Link className="se-btn se-primary" to={learningAction.href} state={actionState}>{learningAction.label}<Icon name="arrow" /></Link>
      </header>}
      <div className="sai-demo__product">
        <div className="sai-demo__layout">
          <div className="sai-demo__tabs" role="tablist" aria-label="Explore what SkyAI does" aria-orientation={horizontalTabs ? "horizontal" : "vertical"}>
            {features.map((item, index) => {
              const copy = content.aiFeatures[item.key]
              return <button key={item.key} ref={node => { tabRefs.current[index] = node }} type="button" role="tab" aria-label={copy.label} aria-describedby={uniqueId + "-hint-" + item.key} id={uniqueId + "-tab-" + item.key} aria-controls={uniqueId + "-panel"} aria-selected={active === item.key} tabIndex={active === item.key ? 0 : -1} onClick={() => setActive(item.key)} onKeyDown={event => moveTab(event, index)}>
                <Icon name={item.icon} /><span><b>{copy.label}</b><small id={uniqueId + "-hint-" + item.key}>{copy.hint}</small></span>
              </button>
            })}
          </div>
          <div className="sai-demo__panel" role="tabpanel" tabIndex={0} id={uniqueId + "-panel"} aria-labelledby={uniqueId + "-tab-" + active}>
            <header className="sai-demo__purpose"><div><span className="sai-demo__sample-label">Guided example</span><h3>{feature.title}</h3><p>{feature.description}</p></div><img src="/images/skylent-approved-skyai.svg" alt="" aria-hidden="true" width="90" height="84" draggable={false} loading="lazy" /></header>

            {active === "chat" && <div className="sai-demo__chat">
              <div className="sai-demo__choices" role="group" aria-label="Try a SkyAI learning action">{([["explain", "Explain"], ["practice", "Practise"], ["summary", "Summarise"]] as const).map(([view, label]) => <button key={view} type="button" aria-pressed={chatView === view} onClick={() => setChatView(view)}>{label}</button>)}</div>
              <div className="sai-demo__question"><span>Example question</span><p>{chatView === "practice" ? sample.question : chatView === "summary" ? "Summarise " + sample.conceptTitle + " for revision." : feature.example}</p></div>
              <div className="sai-demo__response" aria-live="polite">
                <div className="sai-demo__response-label"><Icon name="spark" /><b>{chatView === "practice" ? "Try it yourself" : "Prepared response"}</b></div>
                {chatView === "explain" && <><h4>{sample.conceptTitle}</h4><p>{sample.concept}</p><button className="sai-demo__text-action" type="button" onClick={() => setChatView("practice")}>Check your understanding<Icon name="arrow" /></button></>}
                {chatView === "summary" && <><h4>Key takeaway</h4><p>{sample.summary}</p><button className="sai-demo__text-action" type="button" onClick={() => { addSampleNote(); choosePrompt("notes") }}>Add to my example note<Icon name="arrow" /></button></>}
                {chatView === "practice" && <><div className="sai-demo__answers" role="group" aria-label="Choose an answer">{sample.choices.map((choice, index) => <button type="button" key={choice.label} aria-pressed={answer === index} onClick={() => setAnswer(index)}>{choice.label}</button>)}</div>{answer !== null && sample.choices[answer] && <p className="sai-demo__feedback"><b>{sample.choices[answer].correct ? "That's right. " : "Try the idea once more. "}</b>{sample.concept}</p>}</>}
              </div>
            </div>}

            {active === "workspace" && <div className="sai-demo__workspace">
              <p className="sai-demo__example-prompt">{feature.example}</p>
              <div className="sai-demo__plan-head"><h4>Your example study session</h4><span>{completed.length}/{sample.planSteps.length} steps marked</span></div>
              <ul className="sai-demo__tasks">{sample.planSteps.map((step, index) => <li key={index}><label><input type="checkbox" checked={completed.includes(index)} onChange={event => setCompleted(current => event.target.checked ? current.includes(index) ? current : [...current, index] : current.filter(value => value !== index))} /><span><small>Step {String(index + 1).padStart(2, "0")}</small>{step}</span></label></li>)}</ul>
              <div className="sai-demo__plan-foot"><p>Checkmarks belong to this preview.</p><button className="sai-demo__text-action" type="button" disabled={!completed.length} onClick={() => setCompleted([])}>Reset plan</button></div>
            </div>}

            {active === "insights" && <div className="sai-demo__insights">
              {realProgress !== null ? <div className="sai-demo__progress"><div className="sai-demo__ring" style={{ background: "conic-gradient(var(--se-violet) " + realProgress + "%, #e7ddf7 0)" }}><b>{realProgress}%</b></div><div><h4>Current course progress</h4><p>This comes from course completion, not a skill score.</p></div></div> : <p className="sai-demo__example-prompt">{feature.example}</p>}
              <div className="sai-demo__focus-list"><div><span>01</span><p><b>Understand</b>Review the idea behind the lesson.</p><button type="button" aria-label="Try a concept explanation" onClick={() => choosePrompt("chat", "explain")}><Icon name="arrow" /></button></div><div><span>02</span><p><b>Apply</b>Check your reasoning with a practice question.</p><button type="button" aria-label="Try a practice question" onClick={() => choosePrompt("chat", "practice")}><Icon name="arrow" /></button></div><div><span>03</span><p><b>Reflect</b>Explain what you understood in your own words.</p><button type="button" aria-label="Write an example note" onClick={() => choosePrompt("notes")}><Icon name="arrow" /></button></div></div>
              {realProgress === null && <p className="sai-demo__small">This example suggests a next step. Personal progress comes from your enrolled learning.</p>}
            </div>}

            {active === "prompts" && <div className="sai-demo__prompts"><p className="sai-demo__example-prompt">{feature.example}</p>{content.aiPromptCards.length ? <div className="sai-demo__prompt-grid">{content.aiPromptCards.map(item => {
              const action = promptActions[item.action]
              return <button key={item.id} type="button" onClick={() => choosePrompt(action.target, action.view)}><Icon name={action.icon} /><b>{item.title}</b><span>{item.description}</span><small>Try this example<Icon name="arrow" /></small></button>
            })}</div> : <div className="sai-demo__empty"><p>No prompt cards are published yet. Start with a concept explanation or a study plan.</p><button className="sai-demo__text-action" type="button" onClick={() => choosePrompt("chat", "explain")}>Try an explanation<Icon name="arrow" /></button></div>}</div>}

            {active === "notes" && <div className="sai-demo__notes"><label htmlFor={uniqueId + "-note"}>Your example note</label><textarea id={uniqueId + "-note"} value={note} onChange={event => { setNote(event.target.value); setNoteNotice("") }} placeholder={feature.example} maxLength={1200} rows={5} aria-describedby={uniqueId + "-note-meta " + uniqueId + "-note-disclosure"} /><div className="sai-demo__note-meta" id={uniqueId + "-note-meta"}><span>{note.length}/1,200 characters</span><span>Preview session only</span></div><div className="sai-demo__note-actions"><button className="se-btn se-outline" type="button" disabled={note.includes(sample.summary)} onClick={addSampleNote}>Add the sample takeaway</button><button className="sai-demo__text-action" type="button" disabled={!note} onClick={() => { setNote(""); setNoteNotice("") }}>Clear note</button></div>{noteNotice && <p className="sai-demo__note-notice" role="status">{noteNotice}</p>}<p className="sai-demo__small" id={uniqueId + "-note-disclosure"}>Your note stays here while this preview is open. It is not saved to your account.</p></div>}
          </div>
        </div>
        <footer className="sai-demo__disclosure"><Icon name="spark" /><p>These are prepared examples. Open an enrolled lesson for course-specific SkyAI support.</p>{embedded && <Link className="se-btn se-outline" to={learningAction.href} state={actionState}>{learningAction.label}<Icon name="arrow" /></Link>}</footer>
      </div>
    </div>
  </section>
}
export default SkyAIExperience
