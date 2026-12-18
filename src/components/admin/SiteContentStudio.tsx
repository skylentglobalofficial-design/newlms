import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react"
import {
  AI_FEATURE_KEYS, AI_PROMPT_ACTIONS, LAB_KINDS, OVERVIEW_ICONS, SITE_SECTION_KEYS, createDefaultLabExample,
  fetchSiteContent, publishSiteContent, siteContentLinkWarnings, siteContentSchema, sitePreviewSchema,
  type SiteContent, type SiteContentAction, type SiteContentImage, type SiteContentSnapshot, type SiteLabExample, type SiteLabOutput,
} from "../../lib/site-content"
import { useCatalogCourses, useCatalogPrograms } from "../../hooks/useCatalog"
import { catalogueCardRows } from "../programme/catalogue-presentation"
import "./SiteContentStudio.css"

type Edit = (change: (draft: SiteContent) => void) => void
function copy<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T }
function newId(prefix: string) { return prefix + "-" + Date.now().toString(36) }
function Field({ label, value, onChange, multiline = false, maxLength = 600, required = false, type = "text", hint, code = false }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean;
  maxLength?: number; required?: boolean; type?: "text" | "email"; hint?: string; code?: boolean;
}) {
  return <label className="sc-field"><span>{label}{required ? " *" : ""}</span>
    {multiline
      ? <textarea className={code ? "sc-code" : undefined} spellCheck={code ? false : undefined} value={value} onChange={(event) => onChange(event.target.value)} rows={code ? 8 : 3} maxLength={maxLength} required={required} />
      : <input type={type} value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} required={required} />}
    {hint && <small>{hint}</small>}
  </label>
}
function Group({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return <details className="sc-group" open={open}><summary>{title}</summary><div className="sc-group-body">{children}</div></details>
}
function LinkFields({ value, onChange, title = "Action" }: { value: SiteContentAction; onChange: (value: SiteContentAction) => void; title?: string }) {
  return <div className="sc-pair">
    <Field label={title + " label"} value={value.label} onChange={(label) => onChange({ ...value, label })} maxLength={80} required />
    <Field label={title + " destination"} value={value.href} onChange={(href) => onChange({ ...value, href })} maxLength={1500} required hint="Site path, #section, or HTTPS URL" />
  </div>
}
function OptionalLink({ value, onChange, title }: { value: SiteContentAction | null; onChange: (value: SiteContentAction | null) => void; title: string }) {
  return <div>
    <label className="sc-check"><input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked ? { label: "", href: "/courses" } : null)} />{title}</label>
    {value && <LinkFields title={title} value={value} onChange={onChange} />}
  </div>
}
function ImageFields({ value, onChange, title = "Image" }: { value: SiteContentImage; onChange: (value: SiteContentImage) => void; title?: string }) {
  return <div className="sc-pair">
    <Field label={title + " URL"} value={value.src} onChange={(src) => onChange({ ...value, src })} maxLength={1500} required hint="Existing site image path or HTTPS image URL" />
    <Field label={title + " description (alt text)"} value={value.alt} onChange={(alt) => onChange({ ...value, alt })} maxLength={240} required />
  </div>
}
function MoveButtons({ index, count, move, remove, canRemove = true }: { index: number; count: number; move: (direction: number) => void; remove: () => void; canRemove?: boolean }) {
  return <div className="sc-item-actions">
    <button type="button" disabled={index === 0} onClick={() => move(-1)} aria-label="Move item up">↑ Up</button>
    <button type="button" disabled={index === count - 1} onClick={() => move(1)} aria-label="Move item down">↓ Down</button>
    <button type="button" className="sc-remove" disabled={!canRemove} onClick={remove}>Remove</button>
  </div>
}
function moveItem<T>(items: T[], index: number, direction: number) {
  const target = index + direction
  if (target < 0 || target >= items.length) return
  const [item] = items.splice(index, 1)
  items.splice(target, 0, item)
}
function localDateTime(value?: string) {
  if (!value) return ""
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ""
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
function utcDateTime(value: string) {
  return value ? new Date(value).toISOString() : undefined
}

function HeroEditor({ draft, edit }: { draft: SiteContent; edit: Edit }) {
  const hero = draft.hero
  return <Group title="Legacy portrait hero (not used on live homepage)">
    <p className="sc-hint">The homepage headline and photo are managed separately. These fields do not change the live hero.</p>
    <div className="sc-pair">
      <Field label="Headline first line" value={hero.line1} onChange={(value) => edit((next) => { next.hero.line1 = value })} maxLength={80} required />
      <Field label="Headline second line" value={hero.line2} onChange={(value) => edit((next) => { next.hero.line2 = value })} maxLength={80} />
      <Field label="Accent text" value={hero.accent} onChange={(value) => edit((next) => { next.hero.accent = value })} maxLength={60} hint="Displayed after the second line in the brand colour." />
    </div>
    <Field label="Hero description" value={hero.description} onChange={(value) => edit((next) => { next.hero.description = value })} multiline maxLength={500} required />
    <ImageFields value={hero.image} onChange={(value) => edit((next) => { next.hero.image = value })} title="Hero portrait" />
    <div className="sc-pair"><label className="sc-field"><span>Photo treatment</span><select value={hero.imageTreatment} onChange={(event) => edit((next) => { next.hero.imageTreatment = event.target.value as "cutout" | "photo" })}><option value="photo">Full photograph in a frame</option><option value="cutout">Transparent portrait</option></select></label><label className="sc-field"><span>Vertical photo focus (%)</span><input type="number" min={0} max={100} value={hero.imagePosition} onChange={(event) => edit((next) => { next.hero.imagePosition = Number(event.target.value) })}/><small>0 shows more of the top; 100 shows more of the bottom.</small></label></div>
    <LinkFields value={hero.primaryAction} onChange={(value) => edit((next) => { next.hero.primaryAction = value })} title="Primary action" />
    <OptionalLink value={hero.secondaryAction} onChange={(value) => edit((next) => { next.hero.secondaryAction = value })} title="Secondary action" />
    <p className="sc-hint">Use #platform-overview to open the platform overview dialog. Other destinations open as links.</p>
    <h3>Portrait feature cards</h3>
    {hero.featureCards.map((card, index) => <div className="sc-item" key={index}>
      <LinkFields title="Feature card" value={card} onChange={(value) => edit((next) => { next.hero.featureCards[index] = { ...card, ...value } })} />
      <label className="sc-field"><span>Icon</span><select value={card.icon} onChange={(event) => edit((next) => { next.hero.featureCards[index].icon = event.target.value as "lab" | "ai" })}><option value="lab">SkyLab</option><option value="ai">SkyAI</option></select></label>
      <MoveButtons index={index} count={hero.featureCards.length} move={(direction) => edit((next) => moveItem(next.hero.featureCards, index, direction))} remove={() => edit((next) => { next.hero.featureCards.splice(index, 1) })} />
    </div>)}
    <button type="button" disabled={hero.featureCards.length >= 2} onClick={() => edit((next) => { next.hero.featureCards.push({ label: "", href: "/#skylab", icon: "lab" }) })}>Add feature card</button>
    <div className="sc-preview" aria-label="Hero copy preview"><p className="sc-hint">Copy preview</p><h3>{hero.line1}<br />{hero.line2} <em>{hero.accent}</em></h3><p>{hero.description}</p><span>{hero.primaryAction.label}</span></div>
  </Group>
}

function OverviewEditor({ draft, edit }: { draft: SiteContent; edit: Edit }) {
  const overview = draft.platformOverview
  return <Group title="Legacy platform overview">
    <p className="sc-hint">Legacy dialog content is retained. The live homepage uses the approved film slot instead; the final YouTube ID is configured at build time.</p>
    <Field label="Overview heading" value={overview.title} maxLength={160} required onChange={(value) => edit((next) => { next.platformOverview.title = value })} />
    <Field label="Overview introduction" value={overview.description} multiline onChange={(value) => edit((next) => { next.platformOverview.description = value })} />
    {overview.steps.map((step, index) => <div className="sc-item" key={index}>
      <h3>Step {index + 1}</h3>
      <div className="sc-pair"><Field label="Step ID" value={step.id} maxLength={80} required onChange={(value) => edit((next) => { next.platformOverview.steps[index].id = value })} /><Field label="Step title" value={step.title} maxLength={100} required onChange={(value) => edit((next) => { next.platformOverview.steps[index].title = value })} /></div>
      <Field label="What this step does" value={step.description} multiline maxLength={500} required onChange={(value) => edit((next) => { next.platformOverview.steps[index].description = value })} />
      <div className="sc-pair"><Field label="Step destination" value={step.href} maxLength={1500} required onChange={(value) => edit((next) => { next.platformOverview.steps[index].href = value })} /><label className="sc-field"><span>Step icon</span><select value={step.icon} onChange={(event) => edit((next) => { next.platformOverview.steps[index].icon = event.target.value as typeof OVERVIEW_ICONS[number] })}>{OVERVIEW_ICONS.map((icon) => <option value={icon} key={icon}>{icon}</option>)}</select></label></div>
      <MoveButtons index={index} count={overview.steps.length} move={(direction) => edit((next) => moveItem(next.platformOverview.steps, index, direction))} remove={() => edit((next) => { next.platformOverview.steps.splice(index, 1) })} />
    </div>)}
    <button type="button" disabled={overview.steps.length >= 8} onClick={() => edit((next) => { next.platformOverview.steps.push({ id: newId("step"), title: "", description: "", href: "/courses", icon: "book" }) })}>Add overview step</button>
  </Group>
}

const labKindLabels: Record<typeof LAB_KINDS[number], string> = { web: "Web development (HTML, CSS, JavaScript)", sql: "SQL", python: "Python", ml: "Machine learning", c: "C", cpp: "C++", other: "Other workspace" }
const outputLabels: Record<SiteLabOutput["kind"], string> = { text: "Plain output", table: "Results table", steps: "Steps or project brief", "browser-card": "Page card illustration" }
function blankOutput(kind: SiteLabOutput["kind"]): SiteLabOutput {
  if (kind === "table") return { kind, columns: ["Column 1", "Column 2"], rows: [["", ""]] }
  if (kind === "steps") return { kind, items: [{ title: "", description: "" }] }
  if (kind === "browser-card") return { kind, eyebrow: "", title: "", body: "", actionLabel: "" }
  return { kind: "text", text: "" }
}
function LabOutputEditor({ value, onChange }: { value: SiteLabOutput; onChange: (value: SiteLabOutput) => void }) {
  const editOutput = (change: (next: SiteLabOutput) => void) => { const next = copy(value); change(next); onChange(next) }
  return <div className="sc-example-output">
    <label className="sc-field"><span>Example output format</span><select value={value.kind} onChange={(event) => onChange(blankOutput(event.target.value as SiteLabOutput["kind"]))}>{Object.entries(outputLabels).map(([kind, label]) => <option value={kind} key={kind}>{label}</option>)}</select><small>Changing the format starts a new output. Source files and the task remain unchanged.</small></label>
    {value.kind === "text" && <Field label="Prepared output" value={value.text} multiline code maxLength={4000} required onChange={(text) => onChange({ ...value, text })} />}
    {value.kind === "table" && <>
      <p className="sc-hint">Each row has one cell per column. These are authored example results, not a live query.</p>
      <div className="sc-table-scroll"><table className="sc-example-table"><thead><tr>{value.columns.map((column, index) => <th key={index} scope="col">
        <Field label={`Column ${index + 1}`} value={column} maxLength={80} required onChange={(text) => editOutput((next) => { if (next.kind === "table") next.columns[index] = text })} />
        <MoveButtons index={index} count={value.columns.length} canRemove={value.columns.length > 1} move={(direction) => editOutput((next) => { if (next.kind === "table") { moveItem(next.columns, index, direction); next.rows.forEach((row) => moveItem(row, index, direction)) } })} remove={() => editOutput((next) => { if (next.kind === "table") { next.columns.splice(index, 1); next.rows.forEach((row) => row.splice(index, 1)) } })} />
      </th>)}<th scope="col">Row order</th></tr></thead><tbody>{value.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, columnIndex) => <td key={columnIndex}><input aria-label={`Row ${rowIndex + 1}, ${value.columns[columnIndex] || `column ${columnIndex + 1}`}`} value={cell} maxLength={200} onChange={(event) => editOutput((next) => { if (next.kind === "table") next.rows[rowIndex][columnIndex] = event.target.value })} /></td>)}<td><MoveButtons index={rowIndex} count={value.rows.length} canRemove={value.rows.length > 1} move={(direction) => editOutput((next) => { if (next.kind === "table") moveItem(next.rows, rowIndex, direction) })} remove={() => editOutput((next) => { if (next.kind === "table") next.rows.splice(rowIndex, 1) })} /></td></tr>)}</tbody></table></div>
      <div className="sc-inline-actions"><button type="button" disabled={value.columns.length >= 6} onClick={() => editOutput((next) => { if (next.kind === "table") { next.columns.push(`Column ${next.columns.length + 1}`); next.rows.forEach((row) => row.push("")) } })}>Add column</button><button type="button" disabled={value.rows.length >= 12} onClick={() => onChange({ ...value, rows: [...value.rows, value.columns.map(() => "")] })}>Add row</button></div>
    </>}
    {value.kind === "steps" && <>
      {value.items.map((item, index) => <div className="sc-subitem" key={index}><Field label={`Step ${index + 1} title`} value={item.title} maxLength={120} required onChange={(title) => editOutput((next) => { if (next.kind === "steps") next.items[index].title = title })} /><Field label="What this step means" value={item.description} multiline maxLength={400} onChange={(description) => editOutput((next) => { if (next.kind === "steps") next.items[index].description = description })} /><MoveButtons index={index} count={value.items.length} canRemove={value.items.length > 1} move={(direction) => editOutput((next) => { if (next.kind === "steps") moveItem(next.items, index, direction) })} remove={() => editOutput((next) => { if (next.kind === "steps") next.items.splice(index, 1) })} /></div>)}
      <button type="button" disabled={value.items.length >= 8} onClick={() => onChange({ ...value, items: [...value.items, { title: "", description: "" }] })}>Add output step</button>
    </>}
    {value.kind === "browser-card" && <>
      <Field label="Card eyebrow" value={value.eyebrow} maxLength={80} onChange={(eyebrow) => onChange({ ...value, eyebrow })} />
      <Field label="Card title" value={value.title} maxLength={160} required onChange={(title) => onChange({ ...value, title })} />
      <Field label="Card explanation" value={value.body} multiline required onChange={(body) => onChange({ ...value, body })} />
      <Field label="Illustrative button label" value={value.actionLabel} maxLength={80} hint="This shows a prepared state. It does not create a link or run code." onChange={(actionLabel) => onChange({ ...value, actionLabel })} />
    </>}
  </div>
}
function LabExampleEditor({ value, edit }: { value: SiteLabExample; edit: (change: (next: SiteLabExample) => void) => void }) {
  return <details className="sc-example-editor"><summary>Homepage worked example: {value.title || "New example"}</summary><div className="sc-example-body">
    <p className="sc-hint">This content appears in the homepage SkyLab explorer. Files are literal text; HTML and JavaScript are never executed. Use the output fields to show a prepared result.</p>
    <Field label="Example title" value={value.title} maxLength={160} required onChange={(title) => edit((next) => { next.title = title })} />
    <Field label="What the learner should try" value={value.task} multiline required onChange={(task) => edit((next) => { next.task = task })} />
    <LabOutputEditor value={value.output} onChange={(output) => edit((next) => { next.output = output })} />
    <Field label="Result caption and context" value={value.caption} multiline maxLength={400} required hint="Identify any illustrative data or assumptions. The public preview also carries a fixed prepared-example disclosure." onChange={(caption) => edit((next) => { next.caption = caption })} />
    <h4>Source files or starter notes</h4>
    <p className="sc-hint">Add up to six files. A non-code project brief may have no files; its Starter code control stays hidden.</p>
    {value.files.map((file, index) => <div className="sc-subitem" key={index}>
      <Field label={`File ${index + 1} name`} value={file.name} maxLength={80} required onChange={(name) => edit((next) => { next.files[index].name = name })} />
      <Field label="Source code or notes" value={file.code} multiline code maxLength={8000} required hint="Whitespace and angle brackets are preserved as text." onChange={(code) => edit((next) => { next.files[index].code = code })} />
      <MoveButtons index={index} count={value.files.length} move={(direction) => edit((next) => moveItem(next.files, index, direction))} remove={() => edit((next) => { next.files.splice(index, 1) })} />
    </div>)}
    <button type="button" disabled={value.files.length >= 6} onClick={() => edit((next) => { next.files.push({ name: "", code: "" }) })}>Add example file</button>
  </div></details>
}

function LabCatalogueEditor({ draft, edit }: { draft: SiteContent; edit: Edit }) {
  const catalogue = draft.labCatalogue
  return <Group title="SkyLab workspace catalogue">
    <p className="sc-hint">Add, reorder or remove homepage workspaces. Available workspaces need a working destination; planned workspaces show their status without an Open action. Changing this catalogue does not create a code runtime.</p>
    <Field label="Workspace selector heading" value={catalogue.label} maxLength={120} required onChange={(value) => edit((next) => { next.labCatalogue.label = value })} />
    <Field label="Workspace selector description" value={catalogue.description} multiline onChange={(value) => edit((next) => { next.labCatalogue.description = value })} />
    {catalogue.entries.map((entry, index) => <div className="sc-item" key={index}>
      <h3>{entry.name || "New workspace"}</h3>
      <div className="sc-pair"><Field label="Workspace ID" value={entry.id} maxLength={80} required onChange={(value) => edit((next) => { next.labCatalogue.entries[index].id = value })} /><Field label="Workspace name" value={entry.name} maxLength={100} required onChange={(value) => edit((next) => { next.labCatalogue.entries[index].name = value })} /></div>
      <Field label="What learners can do" value={entry.description} multiline required onChange={(value) => edit((next) => { next.labCatalogue.entries[index].description = value })} />
      <Field label="Technologies or topics" value={entry.technologies.join(", ")} maxLength={350} hint="Separate up to eight topics with commas." onChange={(value) => edit((next) => { next.labCatalogue.entries[index].technologies = value ? value.split(",").map((topic) => topic.trim()) : [] })} />
      <div className="sc-pair"><label className="sc-field"><span>Workspace type</span><select value={entry.kind} onChange={(event) => edit((next) => { next.labCatalogue.entries[index].kind = event.target.value as typeof LAB_KINDS[number] })}>{LAB_KINDS.map((kind) => <option value={kind} key={kind}>{labKindLabels[kind]}</option>)}</select></label><label className="sc-field"><span>Availability</span><select value={entry.status} onChange={(event) => edit((next) => { next.labCatalogue.entries[index].status = event.target.value as "available" | "planned" })}><option value="planned">Planned</option><option value="available">Available</option></select></label></div>
      <Field label="Workspace destination" value={entry.href ?? ""} maxLength={1500} required={entry.status === "available"} hint="Use the real lab route when it is ready. A new label alone does not enable a lab." onChange={(value) => edit((next) => { if (value) next.labCatalogue.entries[index].href = value; else delete next.labCatalogue.entries[index].href })} />
      <LabExampleEditor value={entry.example} edit={(change) => edit((next) => change(next.labCatalogue.entries[index].example))} />
      <div className="sc-inline-actions"><button type="button" onClick={() => edit((next) => { next.labCatalogue.entries[index].example = createDefaultLabExample(entry.kind) })}>Use the {labKindLabels[entry.kind]} starter</button><span className="sc-hint">Replaces this workspace's example in the unsaved draft.</span></div>
      <MoveButtons index={index} count={catalogue.entries.length} move={(direction) => edit((next) => moveItem(next.labCatalogue.entries, index, direction))} remove={() => edit((next) => { next.labCatalogue.entries.splice(index, 1) })} />
    </div>)}
    <button type="button" disabled={catalogue.entries.length >= 24} onClick={() => edit((next) => { next.labCatalogue.entries.push({ id: newId("lab"), name: "", description: "", technologies: [], status: "planned", kind: "other", example: createDefaultLabExample("other") }) })}>Add workspace</button>
  </Group>
}

function AiFeatureEditor({ draft, edit }: { draft: SiteContent; edit: Edit }) {
  return <Group title="SkyAI features and meaning">
    <p className="sc-hint">Explain each homepage tab with a practical purpose and an example prompt. These descriptions do not change the learner AI service.</p>
    {AI_FEATURE_KEYS.map((key) => <div className="sc-item" key={key}>
      <h3>{key === "insights" ? "Skill insights" : key === "prompts" ? "Prompt library" : key === "notes" ? "My notes" : key[0].toUpperCase() + key.slice(1)}</h3>
      <div className="sc-pair"><Field label="Tab label" value={draft.aiFeatures[key].label} maxLength={40} required onChange={(value) => edit((next) => { next.aiFeatures[key].label = value })} /><Field label="Tab purpose hint" value={draft.aiFeatures[key].hint} maxLength={100} required onChange={(value) => edit((next) => { next.aiFeatures[key].hint = value })} /></div>
      <Field label="Task heading" value={draft.aiFeatures[key].title} maxLength={100} required onChange={(value) => edit((next) => { next.aiFeatures[key].title = value })} />
      <Field label="What this feature helps with" value={draft.aiFeatures[key].description} multiline required onChange={(value) => edit((next) => { next.aiFeatures[key].description = value })} />
      <Field label="Example question or action" value={draft.aiFeatures[key].example} multiline required onChange={(value) => edit((next) => { next.aiFeatures[key].example = value })} />
    </div>)}
    <h3>Prompt library cards</h3>
    <p className="sc-hint">Choose which prepared interaction each card opens. Copy is editable; these actions do not call an AI service.</p>
    {draft.aiPromptCards.map((card, index) => <div className="sc-item" key={index}>
      <div className="sc-pair"><Field label="Prompt ID" value={card.id} maxLength={80} required onChange={(value) => edit((next) => { next.aiPromptCards[index].id = value })} /><Field label="Prompt card title" value={card.title} maxLength={100} required onChange={(value) => edit((next) => { next.aiPromptCards[index].title = value })} /></div>
      <Field label="How this prompt helps" value={card.description} multiline maxLength={300} required onChange={(value) => edit((next) => { next.aiPromptCards[index].description = value })} />
      <label className="sc-field"><span>Prepared interaction</span><select value={card.action} onChange={(event) => edit((next) => { next.aiPromptCards[index].action = event.target.value as typeof AI_PROMPT_ACTIONS[number] })}>{AI_PROMPT_ACTIONS.map((action) => <option key={action} value={action}>{action === "practice" ? "Practice question" : action === "summary" ? "Summary" : action === "plan" ? "Study plan" : action === "notes" ? "Session note" : "Explanation"}</option>)}</select></label>
      <MoveButtons index={index} count={draft.aiPromptCards.length} move={(direction) => edit((next) => moveItem(next.aiPromptCards, index, direction))} remove={() => edit((next) => { next.aiPromptCards.splice(index, 1) })} />
    </div>)}
    <button type="button" disabled={draft.aiPromptCards.length >= 8} onClick={() => edit((next) => { next.aiPromptCards.push({ id: newId("prompt"), title: "", description: "", action: "explain" }) })}>Add prompt card</button>
  </Group>
}

function AiTeachingEditor({ draft, edit }: { draft: SiteContent; edit: Edit }) {
  const sample = draft.aiPreview
  return <Group title="SkyAI prepared teaching example">
    <p className="sc-hint">Keep the question, explanation, practice choices and plan about the same topic. This is a prepared public example; editing it does not change live AI responses or learner progress.</p>
    <Field label="Legacy showcase introduction" value={sample.intro} maxLength={300} required hint="Used by the older SkyAI showcase. The current homepage uses the tab descriptions above." onChange={(value) => edit((next) => { next.aiPreview.intro = value })} />
    <Field label="Legacy showcase question placeholder" value={sample.placeholder} maxLength={120} required hint="Used by the older showcase input. The current homepage displays prepared questions." onChange={(value) => edit((next) => { next.aiPreview.placeholder = value })} />
    <Field label="Concept title" value={sample.conceptTitle} maxLength={160} required onChange={(value) => edit((next) => { next.aiPreview.conceptTitle = value })} />
    <Field label="Prepared explanation" value={sample.concept} multiline maxLength={1800} required onChange={(value) => edit((next) => { next.aiPreview.concept = value })} />
    <Field label="Key takeaway" value={sample.summary} multiline maxLength={1800} required onChange={(value) => edit((next) => { next.aiPreview.summary = value })} />
    <Field label="Practice question" value={sample.question} multiline maxLength={300} required onChange={(value) => edit((next) => { next.aiPreview.question = value })} />
    {sample.choices.map((choice, index) => <div className="sc-item" key={index}>
      <Field label={`Answer ${index + 1}`} value={choice.label} maxLength={160} required onChange={(value) => edit((next) => { next.aiPreview.choices[index].label = value })} />
      <label className="sc-check"><input type="radio" name="skyai-correct-answer" checked={choice.correct} onChange={() => edit((next) => { next.aiPreview.choices.forEach((item, itemIndex) => { item.correct = itemIndex === index }) })} />Correct answer</label>
      <MoveButtons index={index} count={sample.choices.length} canRemove={sample.choices.length > 1} move={(direction) => edit((next) => moveItem(next.aiPreview.choices, index, direction))} remove={() => edit((next) => { next.aiPreview.choices.splice(index, 1) })} />
    </div>)}
    <button type="button" disabled={sample.choices.length >= 6} onClick={() => edit((next) => { next.aiPreview.choices.push({ label: "", correct: next.aiPreview.choices.length === 0 }) })}>Add practice answer</button>
    <h3>Example study plan</h3>
    {sample.planSteps.map((step, index) => <div className="sc-item" key={index}>
      <Field label={`Study step ${index + 1}`} value={step} multiline maxLength={300} required onChange={(value) => edit((next) => { next.aiPreview.planSteps[index] = value })} />
      <MoveButtons index={index} count={sample.planSteps.length} canRemove={sample.planSteps.length > 1} move={(direction) => edit((next) => moveItem(next.aiPreview.planSteps, index, direction))} remove={() => edit((next) => { next.aiPreview.planSteps.splice(index, 1) })} />
    </div>)}
    <button type="button" disabled={sample.planSteps.length >= 12} onClick={() => edit((next) => { next.aiPreview.planSteps.push("") })}>Add study step</button>
  </Group>
}

function CatalogueOrderEditor({ draft, edit }: { draft: SiteContent; edit: Edit }) {
  const courses = useCatalogCourses()
  const programmes = useCatalogPrograms()
  const rows = useMemo(() => catalogueCardRows(programmes.data ?? [], courses.data ?? []), [programmes.data, courses.data])
  const [selected, setSelected] = useState("")
  const featured = draft.cataloguePresentation.featuredKeys
  const options = rows.filter((row) => !featured.includes(row.key))
  const loading = courses.loading || programmes.loading
  const unavailable = courses.offline || programmes.offline
  return <Group title="Catalogue order">
    <p className="sc-hint">Choose existing published listings to show first on the homepage and Courses page. Other current listings follow in their normal order. Subjects, cover images and facts still come from the catalogue record.</p>
    {loading && <p className="sc-hint" role="status">Loading published listings…</p>}
    {unavailable && <div className="sc-warning"><p>The catalogue could not be confirmed. Saved ordering is preserved; try loading it before adding a listing.</p><button type="button" onClick={() => { void courses.reload(); void programmes.reload() }}>Reload catalogue</button></div>}
    {featured.map((key, index) => {
      const row = rows.find((item) => item.key === key)
      return <div className="sc-catalogue-order" key={key}><div><strong>{row?.title ?? key}</strong><small>{row ? row.type : loading ? "Checking publication…" : unavailable ? "Publication could not be checked" : "Not in the current public catalogue; skipped on the website"}</small></div><MoveButtons index={index} count={featured.length} move={(direction) => edit((next) => moveItem(next.cataloguePresentation.featuredKeys, index, direction))} remove={() => edit((next) => { next.cataloguePresentation.featuredKeys.splice(index, 1) })} /></div>
    })}
    {!featured.length && <p className="sc-hint">Using the normal catalogue order.</p>}
    <div className="sc-inline-actions"><label className="sc-field"><span>Published listing</span><select value={selected} disabled={loading || unavailable || !options.length} onChange={(event) => setSelected(event.target.value)}><option value="">Choose a course or programme</option>{options.map((row) => <option key={row.key} value={row.key}>{row.title} · {row.type}</option>)}</select></label><button type="button" disabled={loading || unavailable || featured.length >= 50 || !options.some((row) => row.key === selected)} onClick={() => { edit((next) => { next.cataloguePresentation.featuredKeys.push(selected) }); setSelected("") }}>Show this listing first</button></div>
  </Group>
}

function TestimonialsEditor({ draft, edit }: { draft: SiteContent; edit: Edit }) {
  const stories = draft.testimonials
  return <Group title="Learner &amp; Outcomes Wall">
    <p className="sc-hint">Confirm the learner’s permission before publishing. Without a photo, the wall shows initials. Unpublished stories stay private.</p>
    <Field label="Learner stories eyebrow" value={stories.eyebrow} maxLength={80} onChange={(value) => edit((next) => { next.testimonials.eyebrow = value })} />
    <Field label="Learner stories heading" value={stories.title} maxLength={160} required onChange={(value) => edit((next) => { next.testimonials.title = value })} />
    <Field label="Learner stories introduction" value={stories.description} multiline onChange={(value) => edit((next) => { next.testimonials.description = value })} />
    {!stories.entries.length && <p className="sc-hint">No learner stories yet. The homepage will not show an empty section.</p>}
    {stories.entries.map((entry, index) => <div className="sc-item" key={index}>
      <h3>{entry.name || "New learner story"}<span className="sc-state">{entry.published && entry.consentConfirmed ? "Published" : "Draft"}</span></h3>
      <div className="sc-pair"><Field label="Story ID" value={entry.id} maxLength={80} required onChange={(value) => edit((next) => { next.testimonials.entries[index].id = value })} /><Field label="Learner name" value={entry.name} maxLength={100} required onChange={(value) => edit((next) => { next.testimonials.entries[index].name = value })} /></div>
      <div className="sc-pair"><Field label="Role or background" value={entry.role} maxLength={140} onChange={(value) => edit((next) => { next.testimonials.entries[index].role = value })} /><Field label="Course or programme" value={entry.course} maxLength={160} onChange={(value) => edit((next) => { next.testimonials.entries[index].course = value })} /></div>
      <Field label="Project built or outcome" value={entry.outcome ?? ""} maxLength={180} onChange={value => edit(next => { next.testimonials.entries[index].outcome = value })} />
      <Field label="Short quote (optional)" value={entry.quote} multiline maxLength={1600} onChange={(value) => edit((next) => { next.testimonials.entries[index].quote = value })} />
      <Field label="LinkedIn or GitHub URL (optional)" value={entry.sourceUrl ?? ""} maxLength={1500} hint="An approved public review, profile or story page." onChange={(value) => edit((next) => { if (value) next.testimonials.entries[index].sourceUrl = value; else delete next.testimonials.entries[index].sourceUrl })} />
      <label className="sc-check"><input type="checkbox" checked={Boolean(entry.image)} onChange={(event) => edit((next) => { next.testimonials.entries[index].image = event.target.checked ? { src: "", alt: "" } : null })} />Add an approved learner portrait</label>
      {entry.image && <ImageFields title="Learner portrait" value={entry.image} onChange={(value) => edit((next) => { next.testimonials.entries[index].image = value })} />}
      <label className="sc-check"><input type="checkbox" checked={entry.consentConfirmed} onChange={(event) => edit((next) => { const story = next.testimonials.entries[index]; story.consentConfirmed = event.target.checked; if (!story.consentConfirmed) story.published = false })} />I verified this outcome and have permission to publish the story and portrait</label>
      <label className="sc-check"><input type="checkbox" checked={entry.published} disabled={!entry.consentConfirmed} onChange={(event) => edit((next) => { next.testimonials.entries[index].published = event.target.checked })} />Publish on the homepage and course pages</label>
      <MoveButtons index={index} count={stories.entries.length} move={(direction) => edit((next) => moveItem(next.testimonials.entries, index, direction))} remove={() => edit((next) => { next.testimonials.entries.splice(index, 1) })} />
    </div>)}
    <button type="button" disabled={stories.entries.length >= 24} onClick={() => edit((next) => { next.testimonials.entries.push({ id: newId("story"), name: "", role: "", course: "", outcome: "", quote: "", image: null, published: false, consentConfirmed: false }) })}>Add learner story</button>
  </Group>
}

export default function SiteContentStudio() {
  const [saved, setSaved] = useState<SiteContentSnapshot | null>(null)
  const [draft, setDraft] = useState<SiteContent | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [issues, setIssues] = useState<string[]>([])
  const [sampleJson, setSampleJson] = useState("")
  const samples = (content: SiteContent) => JSON.stringify(content.labPreview, null, 2)
  const dirty = Boolean(draft && saved && (JSON.stringify(draft) !== JSON.stringify(saved.content) || sampleJson !== samples(saved.content)))
  const linkWarnings = draft ? siteContentLinkWarnings(draft) : []

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError(""); setMessage(""); setIssues([])
    try {
      const data = await fetchSiteContent(true, signal)
      if (signal?.aborted) return
      setSaved(data); setDraft(copy(data.content))
      setSampleJson(samples(data.content))
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "Website content could not be loaded.")
    } finally { if (!signal?.aborted) setLoading(false) }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = "" }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const edit: Edit = (change) => {
    setDraft((current) => { if (!current) return current; const next = copy(current); change(next); return next })
    setMessage(""); setIssues([])
  }

  async function publish(event: FormEvent) {
    event.preventDefault()
    if (!draft || !saved || saving) return
    let showcase: SiteContent["labPreview"]
    try {
      showcase = sitePreviewSchema.shape.labPreview.parse(JSON.parse(sampleJson))
    } catch (cause) {
      setError("Check the /os project showcase JSON before publishing.")
      const problem = cause as { issues?: Array<{ path: PropertyKey[]; message: string }> }
      setIssues(problem.issues?.map((issue) => issue.path.join(".") + ": " + issue.message) ?? ["The project showcase must be a valid JSON object."])
      return
    }
    const parsed = siteContentSchema.safeParse({ ...draft, labPreview: showcase })
    if (!parsed.success) {
      setIssues(parsed.error.issues.map((issue) => issue.path.join(".") + ": " + issue.message))
      setError("Check these fields before publishing.")
      return
    }
    setSaving(true); setError(""); setIssues([]); setMessage("")
    try {
      const data = await publishSiteContent(parsed.data, saved.updatedAt)
      setSaved(data); setDraft(copy(data.content))
      setSampleJson(samples(data.content))
      setMessage("Published. The public website now uses this content.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Content was not published. Your edits are still in this form.")
    } finally { setSaving(false) }
  }

  return <section className="sc-studio" aria-labelledby="sc-title">
    <header className="sc-heading"><div><p className="sc-eyebrow">Website management</p><h2 id="sc-title">Public website content</h2><p>Manage published content and visibility. The approved live homepage headline, navigation composition and section order are fixed; legacy fields are labelled below.</p></div><a href="/?public=1" target="_blank" rel="noreferrer">Open public website ↗</a></header>
    <p className="sc-scope">Course prices, curriculum, enrolment and degree records stay in their catalogue editors. Image fields use existing site paths or HTTPS URLs.</p>
    {error && <div className="sc-error" role="alert"><p>{error}</p>{issues.length > 0 && <ul>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}</div>}
    {message && <p className="sc-success" role="status">{message}</p>}
    {loading ? <p role="status">Loading published website content…</p> : !draft || !saved ? <button type="button" onClick={() => void load()}>Try loading again</button> :
      <form noValidate onSubmit={(event) => void publish(event)}>
        <div className="sc-toolbar">
          <p>{saved.source === "default" ? "Using built-in content; no custom publication yet." : "Last published " + new Date(saved.updatedAt!).toLocaleString()}{dirty && <strong> · Unsaved changes</strong>}</p>
          <div><button type="button" disabled={saving} onClick={() => void load()}>{dirty ? "Discard edits & reload" : "Reload"}</button><button className="sc-publish" type="submit" disabled={saving || (!dirty && saved.source === "published")}>{saving ? "Publishing…" : "Publish changes"}</button></div>
        </div>
        <fieldset className="sc-editable" disabled={saving}>
          <TestimonialsEditor draft={draft} edit={edit} />
          <Group title="Sample class and SkyLab walkthrough">
            <Field label="90-second sample video URL" value={draft.sampleClassUrl ?? ""} maxLength={1500}
              hint="Use an approved MP4 or WebM file. Leave empty to show the interactive SQL lesson."
              onChange={value => edit(next => { if (value) next.sampleClassUrl = value; else delete next.sampleClassUrl })} />
          </Group>
          <Group title="Companies and partner colleges">
            <p className="sc-hint">Verified campus partners appear on the colleges page. Hiring and community partners appear on the homepage and course pages. Leave the logo blank to show the name alone.</p>
            <div className="sc-pair"><Field label="Section label" value={draft.companyLogos.label} maxLength={120} onChange={(value) => edit((next) => { next.companyLogos.label = value })} /><Field label="Placeholder label" value={draft.companyLogos.emptyLabel} maxLength={120} onChange={(value) => edit((next) => { next.companyLogos.emptyLabel = value })} /></div>
            {draft.companyLogos.entries.map((logo, index) => <div className="sc-item" key={index}><div className="sc-pair"><Field label="Logo ID" value={logo.id} maxLength={80} required onChange={(value) => edit((next) => { next.companyLogos.entries[index].id = value })} /><Field label="Company or college name" value={logo.name} maxLength={100} required onChange={(value) => edit((next) => { next.companyLogos.entries[index].name = value })} /></div><Field label="Logo URL (optional SVG or PNG)" value={logo.src} maxLength={1500} onChange={(value) => edit((next) => { next.companyLogos.entries[index].src = value })} /><Field label="Link (optional)" value={logo.href ?? ""} maxLength={1500} onChange={(value) => edit((next) => { if (value) next.companyLogos.entries[index].href = value; else delete next.companyLogos.entries[index].href })} />
              <label className="sc-field">Relationship
                <select value={logo.category ?? ""} onChange={event => edit(next => {
                  const row = next.companyLogos.entries[index]
                  row.category = event.target.value as typeof logo.category
                  row.verified = row.published = false
                })}>
                  <option disabled value="">Choose a relationship</option>
                  <option value="community">Mentor / Community Network</option>
                  <option value="hiring">Hiring Partner</option>
                  <option value="campus">Campus Partner</option>
                </select>
              </label>
              <label className="sc-check"><input type="checkbox" checked={!!logo.verified} disabled={!logo.category}
                onChange={event => edit(next => {
                  const row = next.companyLogos.entries[index]
                  row.verified = event.target.checked
                  if (!row.verified) row.published = false
                })}/>I verified this relationship and have permission to display it</label>
              <label className="sc-check"><input type="checkbox" disabled={!logo.verified} checked={!!logo.published}
                onChange={event => edit(next => { next.companyLogos.entries[index].published = event.target.checked })}/>Publish this entry</label>
              <MoveButtons index={index} count={draft.companyLogos.entries.length} move={(direction) => edit((next) => moveItem(next.companyLogos.entries, index, direction))} remove={() => edit((next) => { next.companyLogos.entries.splice(index, 1) })} />
            </div>)}
            <button type="button" disabled={draft.companyLogos.entries.length >= 36} onClick={() => edit((next) => { next.companyLogos.entries.push({ id: newId("logo"), name: "", src: "", category: "community", verified: false, published: false }) })}>Add company or college</button>
          </Group>
          <HeroEditor draft={draft} edit={edit} />
          <OverviewEditor draft={draft} edit={edit} />
          <CatalogueOrderEditor draft={draft} edit={edit} />
          <Group title="Homepage sections and closing action">
            <p className="sc-hint">Live homepage section order and short editorial headings are locked to the approved design. Visibility controls are live. The stored order and section copy are retained for legacy and related surfaces.</p>
            {SITE_SECTION_KEYS.map((key) => {
              const section = draft.sections[key]
              return <div className="sc-item" key={key}><h3>{key === "skylab" ? "SkyLab" : key === "skyai" ? "SkyAI" : key[0].toUpperCase() + key.slice(1)}</h3><div className="sc-inline">
                <label className="sc-check"><input type="checkbox" checked={section.visible} onChange={(event) => edit((next) => { next.sections[key].visible = event.target.checked })} />Show section</label>
                <label className="sc-field"><span>Stored legacy order (read only)</span><input type="number" value={section.order} readOnly /></label>
              </div><Field label="Eyebrow" value={section.eyebrow} maxLength={80} onChange={(value) => edit((next) => { next.sections[key].eyebrow = value })} /><Field label="Heading" value={section.title} maxLength={160} required onChange={(value) => edit((next) => { next.sections[key].title = value })} /><Field label="Description" value={section.description} multiline onChange={(value) => edit((next) => { next.sections[key].description = value })} /></div>
            })}
            <h3>Legacy closing action</h3><p className="sc-hint">The approved live homepage closing headline and CTA are fixed.</p>
            <Field label="Eyebrow" value={draft.closing.eyebrow} maxLength={80} onChange={(value) => edit((next) => { next.closing.eyebrow = value })} />
            <Field label="Heading" value={draft.closing.title} maxLength={160} required onChange={(value) => edit((next) => { next.closing.title = value })} />
            <Field label="Description" value={draft.closing.description} multiline onChange={(value) => edit((next) => { next.closing.description = value })} />
            <LinkFields value={draft.closing.primaryAction} onChange={(value) => edit((next) => { next.closing.primaryAction = value })} title="Primary action" />
            <OptionalLink value={draft.closing.secondaryAction} onChange={(value) => edit((next) => { next.closing.secondaryAction = value })} title="Secondary action" />
          </Group>
          <Group title="Top announcement">
            <label className="sc-check"><input type="checkbox" checked={Boolean(draft.announcement)} onChange={(event) => edit((next) => { next.announcement = event.target.checked ? { id: newId("campaign"), message: "", dismissible: true } : null })} />Enable an announcement</label>
            {draft.announcement && <><Field label="Campaign ID" value={draft.announcement.id} maxLength={80} required hint="Change this for a new campaign so previous dismissals do not hide it." onChange={(value) => edit((next) => { next.announcement!.id = value })} /><Field label="Message" value={draft.announcement.message} multiline maxLength={280} required onChange={(value) => edit((next) => { next.announcement!.message = value })} />
              <OptionalLink value={draft.announcement.cta ?? null} onChange={(value) => edit((next) => { if (value) next.announcement!.cta = value; else delete next.announcement!.cta })} title="Announcement action" />
              <div className="sc-pair"><label className="sc-field"><span>Start (optional)</span><input type="datetime-local" value={localDateTime(draft.announcement.startsAt)} onChange={(event) => edit((next) => { next.announcement!.startsAt = utcDateTime(event.target.value) })} /></label><label className="sc-field"><span>End (optional)</span><input type="datetime-local" value={localDateTime(draft.announcement.endsAt)} onChange={(event) => edit((next) => { next.announcement!.endsAt = utcDateTime(event.target.value) })} /></label></div>
              <p className="sc-hint">Dates use your device's time zone. Leave blank for an immediate start or no end date.</p>
              <label className="sc-check"><input type="checkbox" checked={draft.announcement.dismissible !== false} onChange={(event) => edit((next) => { next.announcement!.dismissible = event.target.checked })} />Allow visitors to dismiss this campaign</label>
            </>}
          </Group>
          <LabCatalogueEditor draft={draft} edit={edit} />
          <AiFeatureEditor draft={draft} edit={edit} />
          <AiTeachingEditor draft={draft} edit={edit} />
          <Group title="Project showcase on /os (advanced)">
            <p className="sc-hint">This presentation controls the chart, slides and feedback on /os and the approved homepage learning/work examples. The workspace catalogue above controls dedicated SkyLab listings. This JSON object contains the labPreview fields only.</p>
            <label className="sc-field"><span>/os project showcase JSON</span><textarea className="sc-json" rows={22} maxLength={60000} spellCheck={false} value={sampleJson} onChange={(event) => { setSampleJson(event.target.value); setMessage(""); setIssues([]) }} /></label>
          </Group>
          <Group title="Weekly course effort">
            <p className="sc-hint" role="status">
              {draft.cataloguePresentation.courseEfforts?.filter(row=>row.slug.trim()&&row.weekly_effort.trim()).length??0} course estimates entered here · {draft.mentors.cards.filter(row=>row.id.startsWith("industry-mentor-")&&row.name.trim()&&row.role.trim()&&row.bio.trim()).length} complete mentor profiles.
              {!draft.sections.mentors.visible&&" The mentor section is hidden."} Confirm workload with the instructor and obtain permission before publishing a profile or learner project.
            </p>
            <p className="sc-hint">Use the last part of a course URL, such as product-management. Only add a confirmed time commitment. Remove a row to hide it.</p>
            {draft.cataloguePresentation.courseEfforts?.map((row,index)=><div className="sc-item" key={index}>
              <div className="sc-pair">
                <Field label="Course slug" value={row.slug} required maxLength={100} onChange={value=>edit(next=>{next.cataloguePresentation.courseEfforts![index].slug=value})}/>
                <Field label="Weekly effort" hint="Include units, e.g. 4–6 hrs/week" value={row.weekly_effort} required maxLength={80} onChange={value=>edit(next=>{next.cataloguePresentation.courseEfforts![index].weekly_effort=value})}/>
              </div>
              <button type="button" onClick={()=>edit(next=>{next.cataloguePresentation.courseEfforts?.splice(index,1)})}>Remove effort</button>
            </div>)}
            <button type="button" disabled={(draft.cataloguePresentation.courseEfforts?.length??0)>=100}
              onClick={()=>edit(next=>{(next.cataloguePresentation.courseEfforts??=[]).push({slug:"",weekly_effort:""})})}>Add weekly effort</button>
          </Group>
          <Group title="Mentor and support cards">
            <label className="sc-check"><input type="checkbox" checked={Boolean(draft.mentors.founderPhoto)}
              onChange={event=>edit(next=>{
                if(event.target.checked)next.mentors.founderPhoto={src:"",alt:"Tarini Prasad Tripathy"}
                else delete next.mentors.founderPhoto
              })}/>Use a founder photo on About</label>
            {draft.mentors.founderPhoto&&<ImageFields value={draft.mentors.founderPhoto} onChange={value=>edit(next=>{next.mentors.founderPhoto=value})}/>}
            <p className="sc-hint">Add verified mentors and senior reviewers with their permission. Keep the generated industry-mentor- ID, enter a role and company, and add a short bio. Portraits and LinkedIn profiles are optional.</p>
            <Field label="Availability note" value={draft.mentors.note} multiline onChange={(value) => edit((next) => { next.mentors.note = value })} />
            {draft.mentors.cards.map((card, index) => <div className="sc-item" key={index}><h3>Card {index + 1}</h3><Field label="ID" value={card.id} maxLength={80} required onChange={(value) => edit((next) => { next.mentors.cards[index].id = value })} /><div className="sc-pair"><Field label="Name or support title" value={card.name} maxLength={100} required onChange={(value) => edit((next) => { next.mentors.cards[index].name = value })} /><Field label="Role / company" value={card.role} maxLength={140} onChange={(value) => edit((next) => { next.mentors.cards[index].role = value })} /></div><Field label="Description" value={card.bio} multiline onChange={(value) => edit((next) => { next.mentors.cards[index].bio = value })} />
              <label className="sc-check"><input type="checkbox" checked={Boolean(card.image)} onChange={(event) => edit((next) => { next.mentors.cards[index].image = event.target.checked ? { src: "", alt: "" } : null })} />Add a portrait</label>
              {card.image && <ImageFields value={card.image} onChange={(value) => edit((next) => { next.mentors.cards[index].image = value })} />}
              <OptionalLink title={card.id.startsWith("industry-mentor-")?"LinkedIn profile":"Card action"} value={card.link} onChange={(value) => edit((next) => { next.mentors.cards[index].link = value })} />
              <MoveButtons index={index} count={draft.mentors.cards.length} move={(direction) => edit((next) => moveItem(next.mentors.cards, index, direction))} remove={() => edit((next) => { next.mentors.cards.splice(index, 1) })} />
            </div>)}
            <button type="button" disabled={draft.mentors.cards.length >= 12} onClick={()=>edit(next=>{
              next.mentors.cards.push({id:newId("industry-mentor"),name:"",role:"",bio:"",image:null,link:null})
            })}>Add mentor or senior reviewer</button>
            <button type="button" disabled={draft.mentors.cards.length >= 12} onClick={() => edit((next) => { next.mentors.cards.push({ id: newId("mentor"), name: "", role: "", bio: "", image: null, link: null }) })}>Add card</button>
          </Group>
          <Group title="Brand and navigation">
            <p className="sc-hint">These settings feed shared public shells. The approved homepage navigation uses its fixed section links.</p>
            <div className="sc-pair"><Field label="Brand name" value={draft.brand.name} maxLength={60} required onChange={(value) => edit((next) => { next.brand.name = value })} /><Field label="Tagline" value={draft.brand.tagline} maxLength={200} onChange={(value) => edit((next) => { next.brand.tagline = value })} /></div>
            {draft.navigation.map((item, index) => <div className="sc-item" key={index}><Field label="Navigation ID" value={item.id} maxLength={80} required onChange={(value) => edit((next) => { next.navigation[index].id = value })} /><LinkFields title="Navigation item" value={item} onChange={(value) => edit((next) => { next.navigation[index] = { ...item, ...value } })} /><MoveButtons index={index} count={draft.navigation.length} move={(direction) => edit((next) => moveItem(next.navigation, index, direction))} remove={() => edit((next) => { next.navigation.splice(index, 1) })} /></div>)}
            <button type="button" disabled={draft.navigation.length >= 8} onClick={() => edit((next) => { next.navigation.push({ id: newId("nav"), label: "", href: "/" }) })}>Add navigation item</button>
          </Group>
          <Group title="Footer">
            <Field label="Footer description" value={draft.footer.description} maxLength={400} multiline onChange={(value) => edit((next) => { next.footer.description = value })} />
            <div className="sc-pair"><Field label="Support email" value={draft.footer.supportEmail} maxLength={160} required type="email" onChange={(value) => edit((next) => { next.footer.supportEmail = value })} /><Field label="Address" value={draft.footer.address} maxLength={300} onChange={(value) => edit((next) => { next.footer.address = value })} /></div>
            <Field label="Copyright" value={draft.footer.copyright} maxLength={200} onChange={(value) => edit((next) => { next.footer.copyright = value })} />
            {draft.footer.columns.map((column, columnIndex) => <div className="sc-item" key={columnIndex}><Field label="Column title" value={column.title} maxLength={80} required onChange={(value) => edit((next) => { next.footer.columns[columnIndex].title = value })} />
              {column.links.map((link, linkIndex) => <div className="sc-link-row" key={linkIndex}><LinkFields value={link} onChange={(value) => edit((next) => { next.footer.columns[columnIndex].links[linkIndex] = value })} /><MoveButtons index={linkIndex} count={column.links.length} move={(direction) => edit((next) => moveItem(next.footer.columns[columnIndex].links, linkIndex, direction))} remove={() => edit((next) => { next.footer.columns[columnIndex].links.splice(linkIndex, 1) })} /></div>)}
              <button type="button" disabled={column.links.length >= 10} onClick={() => edit((next) => { next.footer.columns[columnIndex].links.push({ label: "", href: "/" }) })}>Add link</button>
              <MoveButtons index={columnIndex} count={draft.footer.columns.length} move={(direction) => edit((next) => moveItem(next.footer.columns, columnIndex, direction))} remove={() => edit((next) => { next.footer.columns.splice(columnIndex, 1) })} />
            </div>)}
            <button type="button" disabled={draft.footer.columns.length >= 6} onClick={() => edit((next) => { next.footer.columns.push({ title: "", links: [{ label: "", href: "/" }] }) })}>Add footer column</button>
          </Group>
        </fieldset>
        {linkWarnings.length > 0 && <div className="sc-warning" role="status"><strong>Review homepage links</strong><ul>{linkWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul><p>These checks do not block publication. Section visibility can affect where a public link appears or leads.</p></div>}
        <div className="sc-toolbar sc-bottom"><p>Changes are published only after storage confirms the save.</p><button className="sc-publish" type="submit" disabled={saving || (!dirty && saved.source === "published")}>{saving ? "Publishing…" : "Publish changes"}</button></div>
      </form>}
  </section>
}
