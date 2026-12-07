import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react"
import { useSiteContent } from "@/hooks/useSiteContent"
import type { SiteLabEntry, SiteLabOutput } from "@/lib/site-content"
import { Action, Icon } from "./ApprovedEcosystem"
import "./HomeLabExplorer.css"

/** Literal, authored examples only: neither the output nor starter files execute code. */
function LabOutput({ output, name }: { output: SiteLabOutput; name: string }) {
  if (output.kind === "table") return <div className="home-labs__table-scroll" tabIndex={0} role="region" aria-label={name + " example table"}>
    <table><caption className="se-sr">{name} · prepared output</caption><thead><tr>{output.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{output.rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>
  if (output.kind === "steps") return <ol className="home-labs__result-steps">{output.items.map((item, index) => <li key={index}>
    <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><div><h4>{item.title}</h4>{item.description && <p>{item.description}</p>}</div>
  </li>)}</ol>
  if (output.kind === "browser-card") return <div className="home-labs__browser-output">
    {output.eyebrow && <span className="home-labs__browser-eyebrow">{output.eyebrow}</span>}<h4>{output.title}</h4><p>{output.body}</p>
    {output.actionLabel && <span className="home-labs__sample-action">{output.actionLabel}<Icon name="check"/></span>}
  </div>
  return <p className="home-labs__text-output">{output.text}</p>
}

export function HomeLabExplorer() {
  const { content } = useSiteContent()
  const section = content.sections.skylab
  const catalogue = content.labCatalogue
  const tabs = useRef<Array<HTMLButtonElement | null>>([])
  const id = useId()
  const [selection, setSelection] = useState("")
  const [fileName, setFileName] = useState("")
  const [view, setView] = useState<"output" | "code">("output")
  const selected = catalogue.entries.find(entry => entry.id === selection)
    ?? catalogue.entries.find(entry => entry.status === "available")
    ?? catalogue.entries[0]
  useEffect(() => {
    setFileName("")
    setView("output")
  }, [selected?.id, selected?.kind])
  if (!selected) return null

  const example = selected.example
  const currentFile = example.files.find(file => file.name === fileName) ?? example.files[0]
  const showingCode = view === "code" && Boolean(currentFile)
  const choose = (entry: SiteLabEntry) => { setSelection(entry.id); setFileName(""); setView("output") }
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = catalogue.entries.length - 1
    const next = event.key === "ArrowRight" ? (index + 1) % (last + 1)
      : event.key === "ArrowLeft" ? (index + last) % (last + 1)
      : event.key === "Home" ? 0 : event.key === "End" ? last : -1
    if (next < 0) return
    event.preventDefault()
    choose(catalogue.entries[next])
    tabs.current[next]?.focus({ preventScroll: true })
    tabs.current[next]?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" })
  }
  return <section className="se-section home-labs" id="skylab" aria-labelledby={id + "-heading"}>
    <div className="se-wrap">
      <header className="se-heading">
        <div><p className="se-eyebrow">{section.eyebrow}</p><h2 id={id + "-heading"}>{section.title}</h2><p>{section.description}</p></div>
        <Action to="/labs" outline>Explore all labs</Action>
      </header>
      <div className="home-labs__surface">
        <div className="home-labs__chooser">
          <p>{catalogue.label}</p>
          <div className="home-labs__tabs" role="tablist" aria-label={catalogue.label} aria-orientation="horizontal">
            {catalogue.entries.map((entry, index) => <button type="button" role="tab"
              id={id + "-tab-" + entry.id} aria-controls={id + "-panel"} aria-selected={selected.id === entry.id}
              tabIndex={selected.id === entry.id ? 0 : -1} key={entry.id}
              ref={element => { tabs.current[index] = element }} onClick={() => choose(entry)}
              onKeyDown={event => keyDown(event, index)}>
              {entry.name}{entry.status === "planned" && <small>Planned</small>}
            </button>)}
          </div>
        </div>
        <div className="home-labs__workspace" role="tabpanel" id={id + "-panel"} aria-labelledby={id + "-tab-" + selected.id} tabIndex={0}>
          <div className="home-labs__intro">
            <span className={"home-labs__status " + (selected.status === "available" ? "is-available" : "")}>
              <i aria-hidden="true"/>{selected.status === "available" ? "Practice lab available" : "Workspace planned"}
            </span>
            <h3>{example.title}</h3><p className="home-labs__task">{example.task}</p>
            <ul className="home-labs__tags" aria-label="Topics">{selected.technologies.map(technology => <li key={technology}>{technology}</li>)}</ul>
            <p className="home-labs__description">{selected.description}</p>
            {selected.status === "available" && selected.href
              ? <Action to={selected.href}>Open this lab</Action>
              : <p className="home-labs__planned">Explore this example while the workspace is being prepared.</p>}
          </div>
          <div className="home-labs__example">
            <div className="home-labs__example-head">
              <span><Icon name="lab"/>Prepared example</span>
              {example.files.length > 0 && <div className="home-labs__view-switch" role="group" aria-label="View the example">
                <button type="button" aria-pressed={!showingCode} onClick={() => setView("output")}>Output</button>
                <button type="button" aria-pressed={showingCode} onClick={() => setView("code")}>Starter code</button>
              </div>}
            </div>
            {showingCode && currentFile ? <>
              <div className="home-labs__files" role="group" aria-label="Starter files">
                {example.files.length === 1 ? <span>{currentFile.name}</span> : example.files.map(file => <button key={file.name} type="button" aria-pressed={file.name === currentFile.name} onClick={() => setFileName(file.name)}>{file.name}</button>)}
              </div>
              <div className="home-labs__code-screen"><pre tabIndex={0} aria-label={currentFile.name + " read-only source"}><code>{currentFile.code}</code></pre></div>
            </> : <div className="home-labs__output" aria-live="polite"><LabOutput output={example.output} name={selected.name}/></div>}
            <p className="home-labs__caption">{example.caption}</p>
          </div>
        </div>
        <footer className="home-labs__footer"><span>This walkthrough displays prepared results; it does not run code.</span>{catalogue.description && <span>{catalogue.description}</span>}</footer>
      </div>
    </div>
  </section>
}
