import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react"
import {
  SITE_SECTION_KEYS, fetchSiteContent, publishSiteContent, siteContentSchema, sitePreviewSchema,
  type SiteContent, type SiteContentAction, type SiteContentImage, type SiteContentSnapshot,
} from "../../lib/site-content"
import "./SiteContentStudio.css"

type Edit = (change: (draft: SiteContent) => void) => void
function copy<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T }
function newId(prefix: string) { return prefix + "-" + Date.now().toString(36) }
function Field({ label, value, onChange, multiline = false, maxLength = 600, required = false, type = "text", hint }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean;
  maxLength?: number; required?: boolean; type?: "text" | "email"; hint?: string;
}) {
  return <label className="sc-field"><span>{label}{required ? " *" : ""}</span>
    {multiline
      ? <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={3} maxLength={maxLength} required={required} />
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
function MoveButtons({ index, count, move, remove }: { index: number; count: number; move: (direction: number) => void; remove: () => void }) {
  return <div className="sc-item-actions">
    <button type="button" disabled={index === 0} onClick={() => move(-1)} aria-label="Move item up">↑ Up</button>
    <button type="button" disabled={index === count - 1} onClick={() => move(1)} aria-label="Move item down">↓ Down</button>
    <button type="button" className="sc-remove" onClick={remove}>Remove</button>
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
  return <Group title="Homepage hero" open>
    <div className="sc-pair">
      <Field label="Headline first line" value={hero.line1} onChange={(value) => edit((next) => { next.hero.line1 = value })} maxLength={80} required />
      <Field label="Headline second line" value={hero.line2} onChange={(value) => edit((next) => { next.hero.line2 = value })} maxLength={80} />
      <Field label="Accent text" value={hero.accent} onChange={(value) => edit((next) => { next.hero.accent = value })} maxLength={60} hint="Displayed after the second line in the brand colour." />
    </div>
    <Field label="Hero description" value={hero.description} onChange={(value) => edit((next) => { next.hero.description = value })} multiline maxLength={500} required />
    <ImageFields value={hero.image} onChange={(value) => edit((next) => { next.hero.image = value })} title="Hero portrait" />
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

export default function SiteContentStudio() {
  const [saved, setSaved] = useState<SiteContentSnapshot | null>(null)
  const [draft, setDraft] = useState<SiteContent | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [issues, setIssues] = useState<string[]>([])
  const [sampleJson, setSampleJson] = useState("")
  const samples = (content: SiteContent) => JSON.stringify({ labPreview: content.labPreview, aiPreview: content.aiPreview }, null, 2)
  const dirty = Boolean(draft && saved && (JSON.stringify(draft) !== JSON.stringify(saved.content) || sampleJson !== samples(saved.content)))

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
    let preview: ReturnType<typeof sitePreviewSchema.parse>
    try {
      preview = sitePreviewSchema.parse(JSON.parse(sampleJson))
    } catch (cause) {
      setError("Check the SkyLab and SkyAI sample JSON before publishing.")
      const problem = cause as { issues?: Array<{ path: PropertyKey[]; message: string }> }
      setIssues(problem.issues?.map((issue) => issue.path.join(".") + ": " + issue.message) ?? ["The sample content must be valid JSON with labPreview and aiPreview objects."])
      return
    }
    const parsed = siteContentSchema.safeParse({ ...draft, ...preview })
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
    <header className="sc-heading"><div><p className="sc-eyebrow">Website management</p><h2 id="sc-title">Public website content</h2><p>Edit homepage copy, navigation and footer content. Publishing updates the public website.</p></div><a href="/?public=1" target="_blank" rel="noreferrer">Open public website ↗</a></header>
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
          <HeroEditor draft={draft} edit={edit} />
          <Group title="Homepage sections and closing action">
            <p className="sc-hint">Smaller order values appear first. Hidden sections are removed from the homepage.</p>
            {SITE_SECTION_KEYS.map((key) => {
              const section = draft.sections[key]
              return <div className="sc-item" key={key}><h3>{key === "skylab" ? "SkyLab" : key === "skyai" ? "SkyAI" : key[0].toUpperCase() + key.slice(1)}</h3><div className="sc-inline">
                <label className="sc-check"><input type="checkbox" checked={section.visible} onChange={(event) => edit((next) => { next.sections[key].visible = event.target.checked })} />Show section</label>
                <label className="sc-field"><span>Order</span><input type="number" min={0} max={100} step={1} value={section.order} onChange={(event) => edit((next) => { next.sections[key].order = Number(event.target.value) })} /></label>
              </div><Field label="Eyebrow" value={section.eyebrow} maxLength={80} onChange={(value) => edit((next) => { next.sections[key].eyebrow = value })} /><Field label="Heading" value={section.title} maxLength={160} required onChange={(value) => edit((next) => { next.sections[key].title = value })} /><Field label="Description" value={section.description} multiline onChange={(value) => edit((next) => { next.sections[key].description = value })} /></div>
            })}
            <h3>Closing action</h3>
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
          <Group title="SkyLab and SkyAI sample content (advanced)">
            <p className="sc-hint">Edit the labelled teaching examples. Keep labPreview and aiPreview as JSON objects. Charts and slides need at least one item; the practice question needs exactly one correct answer. Real learner progress is not changed here.</p>
            <label className="sc-field"><span>Sample content JSON</span><textarea className="sc-json" rows={22} maxLength={60000} spellCheck={false} value={sampleJson} onChange={(event) => { setSampleJson(event.target.value); setMessage(""); setIssues([]) }} /></label>
          </Group>
          <Group title="Mentor and support cards">
            <Field label="Availability note" value={draft.mentors.note} multiline onChange={(value) => edit((next) => { next.mentors.note = value })} />
            {draft.mentors.cards.map((card, index) => <div className="sc-item" key={index}><h3>Card {index + 1}</h3><Field label="ID" value={card.id} maxLength={80} required onChange={(value) => edit((next) => { next.mentors.cards[index].id = value })} /><div className="sc-pair"><Field label="Name or support title" value={card.name} maxLength={100} required onChange={(value) => edit((next) => { next.mentors.cards[index].name = value })} /><Field label="Role" value={card.role} maxLength={140} onChange={(value) => edit((next) => { next.mentors.cards[index].role = value })} /></div><Field label="Description" value={card.bio} multiline onChange={(value) => edit((next) => { next.mentors.cards[index].bio = value })} />
              <label className="sc-check"><input type="checkbox" checked={Boolean(card.image)} onChange={(event) => edit((next) => { next.mentors.cards[index].image = event.target.checked ? { src: "", alt: "" } : null })} />Add a portrait</label>
              {card.image && <ImageFields value={card.image} onChange={(value) => edit((next) => { next.mentors.cards[index].image = value })} />}
              <OptionalLink title="Card action" value={card.link} onChange={(value) => edit((next) => { next.mentors.cards[index].link = value })} />
              <MoveButtons index={index} count={draft.mentors.cards.length} move={(direction) => edit((next) => moveItem(next.mentors.cards, index, direction))} remove={() => edit((next) => { next.mentors.cards.splice(index, 1) })} />
            </div>)}
            <button type="button" disabled={draft.mentors.cards.length >= 12} onClick={() => edit((next) => { next.mentors.cards.push({ id: newId("mentor"), name: "", role: "", bio: "", image: null, link: null }) })}>Add card</button>
          </Group>
          <Group title="Brand and navigation">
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
          <Group title="Company logos">
            <p className="sc-hint">Only publish logos you are authorised to display. An empty list keeps the placeholder layout.</p>
            <div className="sc-pair"><Field label="Section label" value={draft.companyLogos.label} maxLength={120} onChange={(value) => edit((next) => { next.companyLogos.label = value })} /><Field label="Placeholder label" value={draft.companyLogos.emptyLabel} maxLength={120} onChange={(value) => edit((next) => { next.companyLogos.emptyLabel = value })} /></div>
            {draft.companyLogos.entries.map((logo, index) => <div className="sc-item" key={index}><div className="sc-pair"><Field label="Logo ID" value={logo.id} maxLength={80} required onChange={(value) => edit((next) => { next.companyLogos.entries[index].id = value })} /><Field label="Company name" value={logo.name} maxLength={100} required onChange={(value) => edit((next) => { next.companyLogos.entries[index].name = value })} /></div><Field label="Logo image URL" value={logo.src} maxLength={1500} required onChange={(value) => edit((next) => { next.companyLogos.entries[index].src = value })} /><Field label="Link (optional)" value={logo.href ?? ""} maxLength={1500} onChange={(value) => edit((next) => { if (value) next.companyLogos.entries[index].href = value; else delete next.companyLogos.entries[index].href })} />
              <MoveButtons index={index} count={draft.companyLogos.entries.length} move={(direction) => edit((next) => moveItem(next.companyLogos.entries, index, direction))} remove={() => edit((next) => { next.companyLogos.entries.splice(index, 1) })} />
            </div>)}
            <button type="button" disabled={draft.companyLogos.entries.length >= 12} onClick={() => edit((next) => { next.companyLogos.entries.push({ id: newId("logo"), name: "", src: "" }) })}>Add company logo</button>
          </Group>
        </fieldset>
        <div className="sc-toolbar sc-bottom"><p>Changes are published only after storage confirms the save.</p><button className="sc-publish" type="submit" disabled={saving || (!dirty && saved.source === "published")}>{saving ? "Publishing…" : "Publish changes"}</button></div>
      </form>}
  </section>
}
