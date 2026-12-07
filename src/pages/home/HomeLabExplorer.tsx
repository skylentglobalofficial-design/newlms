import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react"
import { Link } from "react-router-dom"
import { useSiteContent } from "@/hooks/useSiteContent"
import type { SiteLabEntry } from "@/lib/site-content"
import { Action, Icon, SectionTitle } from "./ApprovedEcosystem"
import "./HomeLabExplorer.css"

type Example = { files: Array<{ name: string; code: string }>; output: string; caption: string }
// Read-only starter examples. These previews never run user code or claim to be a live runtime.
const examples: Record<SiteLabEntry["kind"], Example> = {
  web: {
    files: [
      { name: "index.html", code: '<main class="card">\n  <span>My first project</span>\n  <h1>Make something useful.</h1>\n  <button id="hello">Say hello</button>\n</main>' },
      { name: "styles.css", code: ".card {\n  padding: 32px;\n  border-radius: 18px;\n  background: #f2eaff;\n}\nbutton { background: #6c36dd; color: white; }" },
      { name: "script.js", code: 'const button = document.querySelector("#hello");\n\nbutton.addEventListener("click", () => {\n  button.textContent = "Hello, builder!";\n});' },
    ],
    output: "Hello, builder!",
    caption: "HTML, CSS and JavaScript come together in one example.",
  },
  sql: {
    files: [{ name: "category_sales.sql", code: "SELECT category,\n       SUM(amount) AS revenue\nFROM orders\nWHERE status = 'completed'\nGROUP BY category\nORDER BY revenue DESC;" }],
    output: "category       revenue\nElectronics      42000\nHome             18500\nBooks             7200",
    caption: "Illustrative output from a small teaching dataset.",
  },
  python: {
    files: [{ name: "quality_check.py", code: 'rows = [{"amount": 120}, {"amount": None},\n        {"amount": 80}]\n\nvalid = [r for r in rows if r["amount"] is not None]\ntotal = sum(r["amount"] for r in valid)\nprint(f"Valid rows: {len(valid)} | Total: {total}")' }],
    output: "Valid rows: 2 | Total: 200",
    caption: "A starter example of checking data before using it.",
  },
  ml: {
    files: [{ name: "validation_notes.py", code: "# A useful model starts with careful evaluation.\n\nsteps = [\n    'Separate training and validation data',\n    'Check for target leakage',\n    'Compare against a simple baseline',\n    'Explain the errors, not just the score',\n]" }],
    output: "Training data → Fit\nValidation data → Evaluate\nNew observations → Check assumptions",
    caption: "A guided example of fitting and evaluating a model.",
  },
  c: {
    files: [{ name: "main.c", code: '#include <stdio.h>\n\nint main(void) {\n    int values[] = {2, 4, 6};\n    int total = 0;\n    for (int i = 0; i < 3; i++) total += values[i];\n    printf("Total: %d\\n", total);\n    return 0;\n}' }],
    output: "Total: 12",
    caption: "Read-only starter example for the planned C workspace.",
  },
  cpp: {
    files: [{ name: "main.cpp", code: '#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> values{2, 4, 6};\n    int total = 0;\n    for (int value : values) total += value;\n    std::cout << "Total: " << total;\n}' }],
    output: "Total: 12",
    caption: "Read-only starter example for the planned C++ workspace.",
  },
  other: {
    files: [{ name: "workspace", code: "Explore a problem.\nTry an approach.\nInspect the result.\nExplain what you learned." }],
    output: "Your process becomes part of your project.",
    caption: "Workspace introduction.",
  },
}

export function HomeLabExplorer() {
  const { content } = useSiteContent()
  const section = content.sections.skylab
  const catalogue = content.labCatalogue
  const tabs = useRef<Array<HTMLButtonElement | null>>([])
  const id = useId()
  const [selection, setSelection] = useState("")
  const [fileIndex, setFileIndex] = useState(0)
  const [output, setOutput] = useState(false)
  const selected = catalogue.entries.find(entry => entry.id === selection)
    ?? catalogue.entries.find(entry => entry.status === "available")
    ?? catalogue.entries[0]
  useEffect(() => {
    setFileIndex(0)
    setOutput(false)
  }, [selected?.id, selected?.kind])
  if (!selected) return null
  const example = examples[selected.kind]
  const activeFileIndex = Math.min(fileIndex, example.files.length - 1)
  const currentFile = example.files[activeFileIndex]
  const choose = (entry: SiteLabEntry) => { setSelection(entry.id); setFileIndex(0); setOutput(false) }
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = catalogue.entries.length - 1
    const next = event.key === "ArrowRight" ? (index + 1) % (last + 1)
      : event.key === "ArrowLeft" ? (index + last) % (last + 1)
      : event.key === "Home" ? 0 : event.key === "End" ? last : -1
    if (next < 0) return
    event.preventDefault()
    choose(catalogue.entries[next])
    tabs.current[next]?.focus()
  }
  return <section className="se-section home-labs" id="skylab">
    <div className="se-wrap">
      <SectionTitle eyebrow={section.eyebrow} title={section.title} description={section.description}
        action={<Action to="/labs" outline>Explore labs</Action>}/>
      <div className="home-labs__surface">
        <header className="home-labs__bar">
          <strong><Icon name="lab"/> SkyLab <span>From practice to projects</span></strong>
          <span className="home-labs__preview-label">Interactive walkthrough</span>
        </header>
        <div className="home-labs__chooser">
          <p>{catalogue.label}</p>
          <div className="home-labs__tabs" role="tablist" aria-label={catalogue.label}>
            {catalogue.entries.map((entry, index) => <button type="button" role="tab"
              id={id+"-tab-"+entry.id} aria-controls={id+"-panel"} aria-selected={selected.id === entry.id}
              tabIndex={selected.id === entry.id ? 0 : -1} key={entry.id}
              ref={element => { tabs.current[index] = element }} onClick={() => choose(entry)}
              onKeyDown={event => keyDown(event, index)}>
              {entry.name}{entry.status === "planned" && <small>Planned</small>}
            </button>)}
          </div>
        </div>
        <div className="home-labs__workspace" role="tabpanel" id={id+"-panel"} aria-labelledby={id+"-tab-"+selected.id} tabIndex={0}>
          <div className="home-labs__intro">
            <span className={"home-labs__status "+(selected.status === "available" ? "is-available" : "")}>
              <i aria-hidden="true"/>{selected.status === "available" ? "Available practice lab" : "Planned workspace"}
            </span>
            <h3>{selected.name}</h3><p>{selected.description}</p>
            <ul className="home-labs__tags" aria-label="Topics">{selected.technologies.map(technology => <li key={technology}>{technology}</li>)}</ul>
            <div className="home-labs__workflow" aria-label="Learning workflow">
              <span><Icon name="book"/>Understand</span><Icon name="arrow"/><span><Icon name="lab"/>Practise</span><Icon name="arrow"/><span><Icon name="layers"/>Build</span>
            </div>
            {selected.status === "available" && selected.href
              ? <Action to={selected.href}>Open this lab</Action>
              : <p className="home-labs__planned">This workspace is on the roadmap. Explore the starter example while it takes shape.</p>}
            <Link className="home-labs__project-link" to="/os">See how a project comes together <Icon name="arrow"/></Link>
          </div>
          <div className="home-labs__editor">
            <div className="home-labs__editor-head"><span className="home-labs__dots" aria-hidden="true"><i/><i/><i/></span><span>Starter example</span><span className="home-labs__read-only">Read only</span></div>
            <div className="home-labs__files" role="group" aria-label="Example files">
              {example.files.map((file, index) => <button key={file.name} type="button" aria-pressed={!output && index === activeFileIndex} onClick={() => {setFileIndex(index);setOutput(false)}}>{file.name}</button>)}
              <button type="button" className="home-labs__output-toggle" aria-pressed={output} onClick={() => setOutput(true)}>Example output <Icon name="play"/></button>
            </div>
            <div className="home-labs__screen" aria-live="polite">
              {output && selected.kind === "web" ? <div className="home-labs__web-preview"><span>My first project</span><h4>Make something useful.</h4><p>{example.output}</p><span className="home-labs__web-note">Example button state after a click</span></div>
                : <pre aria-label={output ? "Illustrative output" : currentFile.name}><code>{output ? example.output : currentFile.code}</code></pre>}
            </div>
            <p className="home-labs__caption">{output ? example.caption : "Explore the code, then switch to its illustrative output. This walkthrough does not execute code."}</p>
          </div>
        </div>
        {catalogue.description && <p className="home-labs__footer">{catalogue.description}</p>}
      </div>
    </div>
  </section>
}
