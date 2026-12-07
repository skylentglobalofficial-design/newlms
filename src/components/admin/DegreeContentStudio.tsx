import { useEffect, useRef, useState, type FormEvent } from "react"
import { degreeDocumentFrom, safeDegreeUrl } from "../../lib/degree-catalogue"
import { degreePath, type DegreeLevel, type DegreeSection, type DeliveryMode } from "../../lib/degrees"
import {
  createDegreeInstitution, fetchAdminDegrees, fetchDegreeInstitutions, saveDegreeRecord,
  type AdminDegreeRecord, type DegreeInstitutionRecord, type DegreePublicationStatus, type DegreeWriteInput,
} from "../../lib/degrees-admin-api"
import "./DegreeContentStudio.css"

type StageForm = { label: string; subjects: string; teaching: string; original?: Record<string, unknown> }
type DegreeForm = {
  slug: string; title: string; level: DegreeLevel; deliveryMode: DeliveryMode; discipline: string
  status: DegreePublicationStatus; sample: boolean; institutionSlug: string
  description: string; duration: string; eligibility: string; tuitionFee: string; intake: string
  skills: string; careerRoles: string; stages: StageForm[]; originalCurriculum?: unknown
  heroSrc: string; heroAlt: string; heroCaption: string; heroStandIn: boolean
  overview: string; outcomes: string; admissions: string; brochureUrl: string
  enquiryLabel: string; brochureLabel: string; sectionTitles: Record<DegreeSection, string>
  expectedUpdatedAt?: string
}
const SECTION_LABELS: Record<DegreeSection, string> = { overview: "Overview", curriculum: "Curriculum", outcomes: "Outcomes", admissions: "Admissions" }
const STATUS_LABELS: Record<DegreePublicationStatus, string> = { DRAFT: "Draft", PUBLISHED: "Published", COMING_SOON: "Coming soon (private)", ARCHIVED: "Archived" }
const lines = (text: string) => text.split("\n").map(value => value.trim()).filter(Boolean)
const objectFrom = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}

function blankForm(): DegreeForm {
  return {
    slug: "", title: "", level: "UNDERGRADUATE", deliveryMode: "ONLINE", discipline: "",
    status: "DRAFT", sample: true, institutionSlug: "", description: "", duration: "", eligibility: "", tuitionFee: "", intake: "",
    skills: "", careerRoles: "", stages: [], heroSrc: "", heroAlt: "", heroCaption: "", heroStandIn: true,
    overview: "", outcomes: "", admissions: "", brochureUrl: "", enquiryLabel: "", brochureLabel: "", sectionTitles: { overview: "", curriculum: "", outcomes: "", admissions: "" },
  }
}
function formFrom(record: AdminDegreeRecord): DegreeForm {
  const document = degreeDocumentFrom(record.curriculum)
  const raw = objectFrom(record.curriculum)
  const originalStages = Array.isArray(record.curriculum) ? record.curriculum : Array.isArray(raw.stages) ? raw.stages : []
  return {
    ...blankForm(), slug: record.slug, title: record.title, level: record.level, deliveryMode: record.deliveryMode,
    discipline: record.discipline, status: record.status, sample: record.sample, institutionSlug: record.institution?.slug ?? "",
    description: record.description ?? "", duration: record.duration ?? "", eligibility: record.eligibility ?? "",
    tuitionFee: record.tuitionFee ?? "", intake: record.intake ?? "", skills: (record.skills ?? []).join("\n"), careerRoles: (record.careerRoles ?? []).join("\n"),
    stages: document.stages.map((stage, index) => ({ label: stage.label, subjects: stage.subjects.join("\n"), teaching: stage.teaching ?? "", original: objectFrom(originalStages[index]) })),
    originalCurriculum: record.curriculum,
    expectedUpdatedAt: record.updatedAt,
    heroSrc: document.content.heroAsset?.src ?? "", heroAlt: document.content.heroAsset?.alt ?? "", heroCaption: document.content.heroAsset?.caption ?? "", heroStandIn: document.content.heroAsset?.standIn !== false,
    overview: document.content.overview ?? "", outcomes: (document.content.outcomes ?? []).join("\n"), admissions: document.content.admissions ?? "",
    brochureUrl: document.content.brochureUrl ?? "", enquiryLabel: document.content.enquiryLabel ?? "", brochureLabel: document.content.brochureLabel ?? "",
    sectionTitles: { ...blankForm().sectionTitles, ...document.content.sectionTitles },
  }
}
function toInput(form: DegreeForm, status: DegreePublicationStatus): DegreeWriteInput {
  const originalDocument = objectFrom(form.originalCurriculum)
  const originalContent = objectFrom(originalDocument.content)
  return {
    slug: form.slug.trim(), title: form.title.trim(), level: form.level, deliveryMode: form.deliveryMode, discipline: form.discipline.trim(),
    status, sample: form.sample, institutionSlug: form.institutionSlug, description: form.description.trim(), duration: form.duration.trim(),
    eligibility: form.eligibility.trim(), tuitionFee: form.tuitionFee.trim(), intake: form.intake.trim(),
    skills: lines(form.skills), careerRoles: lines(form.careerRoles),
    curriculum: {
      ...originalDocument, schemaVersion: 1,
      stages: form.stages.map(stage => ({ ...stage.original, label: stage.label.trim(), subjects: lines(stage.subjects), teaching: stage.teaching.trim() || undefined })),
      content: {
        ...originalContent,
        heroAsset: form.heroSrc.trim() ? { src: safeDegreeUrl(form.heroSrc), alt: form.heroAlt.trim(), caption: form.heroCaption.trim() || undefined, standIn: form.heroStandIn } : undefined,
        overview: form.overview.trim() || undefined, outcomes: lines(form.outcomes), admissions: form.admissions.trim() || undefined,
        brochureUrl: form.brochureUrl.trim() ? safeDegreeUrl(form.brochureUrl) : undefined,
        enquiryLabel: form.enquiryLabel.trim() || undefined, brochureLabel: form.brochureLabel.trim() || undefined,
        sectionTitles: Object.fromEntries(Object.entries(form.sectionTitles).filter(([, value]) => value.trim()).map(([key, value]) => [key, value.trim()])),
      },
    },
  }
}
function validateForm(form: DegreeForm): string | null {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) return "Use lowercase letters, numbers and single hyphens for the degree URL."
  if (!form.title.trim() || !form.discipline.trim()) return "Add a degree title and discipline."
  if (form.heroSrc.trim() && !safeDegreeUrl(form.heroSrc)) return "Use an HTTPS image URL or a site path starting with /."
  if (form.heroSrc.trim() && !form.heroAlt.trim()) return "Describe the hero image for readers who cannot see it."
  if (form.brochureUrl.trim() && !safeDegreeUrl(form.brochureUrl)) return "Use an HTTPS brochure URL or a site path starting with /."
  if (form.stages.some(stage => !stage.label.trim() || !lines(stage.subjects).length)) return "Each curriculum stage needs a title and at least one subject."
  if (lines(form.skills).length > 50 || lines(form.careerRoles).length > 50) return "Use no more than 50 skills or career pathways."
  if ([...lines(form.skills), ...lines(form.careerRoles)].some(value => value.length > 100)) return "Keep each skill or career pathway within 100 characters."
  return null
}

/** Uses the existing superadmin/CSRF-protected degree endpoints. No props required. */
export default function DegreeContentStudio() {
  const [records, setRecords] = useState<AdminDegreeRecord[]>([])
  const [institutions, setInstitutions] = useState<DegreeInstitutionRecord[]>([])
  const [form, setForm] = useState<DegreeForm>(blankForm)
  const [selected, setSelected] = useState<string | undefined>()
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [institutionForm, setInstitutionForm] = useState({ name: "", slug: "", awardingBody: "", city: "", country: "" })
  const [institutionOpen, setInstitutionOpen] = useState(false)
  const [reload, setReload] = useState(0)
  const saving = useRef(false)
  const editor = useRef<HTMLFormElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError("")
    void Promise.all([fetchAdminDegrees(controller.signal), fetchDegreeInstitutions(controller.signal)])
      .then(([degrees, partners]) => {
        if (!controller.signal.aborted) { setRecords(degrees); setInstitutions(partners) }
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Degree content could not be loaded.") })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [reload])

  function change<K extends keyof DegreeForm>(key: K, value: DegreeForm[K]) {
    setForm(current => ({ ...current, [key]: value }))
    setDirty(true)
    setNotice("")
  }
  function choose(record?: AdminDegreeRecord) {
    if (busy || (dirty && !window.confirm("Discard the unsaved degree changes?"))) return
    setSelected(record?.slug)
    setForm(record ? formFrom(record) : blankForm())
    setDirty(false); setError(""); setNotice("")
  }
  function changeStage(index: number, key: "label" | "subjects" | "teaching", value: string) {
    change("stages", form.stages.map((stage, i) => i === index ? { ...stage, [key]: value } : stage))
  }
  function moveStage(index: number, offset: number) {
    const stages = [...form.stages]
    const next = index + offset
    if (next < 0 || next >= stages.length) return
    ;[stages[index], stages[next]] = [stages[next], stages[index]]
    change("stages", stages)
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving.current) return
    const issue = validateForm(form)
    if (issue) { setError(issue); return }
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const status = (submitter?.value || form.status) as DegreePublicationStatus
    saving.current = true; setBusy(true); setError(""); setNotice("")
    try {
      const saved = await saveDegreeRecord(toInput(form, status), selected, form.expectedUpdatedAt)
      setRecords(current => [...current.filter(item => item.slug !== saved.slug), saved].sort((a, b) => a.title.localeCompare(b.title)))
      setSelected(saved.slug); setForm(formFrom(saved)); setDirty(false)
      setNotice(saved.status === "PUBLISHED" ? "Published. This record is now available in the public degree catalogue." : saved.status === "ARCHIVED" ? "Archived. This record is hidden from the public degree catalogue." : "Saved. This record remains private until it is published.")
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The degree could not be saved.") }
    finally { saving.current = false; setBusy(false) }
  }
  async function addInstitution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving.current) return
    saving.current = true; setBusy(true); setError("")
    try {
      const saved = await createDegreeInstitution({
        name: institutionForm.name.trim(), slug: institutionForm.slug.trim(),
        awardingBody: institutionForm.awardingBody.trim() || undefined,
        city: institutionForm.city.trim() || undefined, country: institutionForm.country.trim() || undefined,
      })
      setInstitutions(current => [...current, saved].sort((a, b) => a.name.localeCompare(b.name)))
      change("institutionSlug", saved.slug)
      setInstitutionOpen(false)
      setInstitutionForm({ name: "", slug: "", awardingBody: "", city: "", country: "" })
      setNotice("Institution added. Save the degree to attach it.")
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The institution could not be added.") }
    finally { saving.current = false; setBusy(false) }
  }

  const field = (key: keyof DegreeForm, label: string, options: { maxLength?: number; required?: boolean; type?: string; placeholder?: string; wide?: boolean } = {}) => (
    <label className={options.wide ? "dcs-field dcs-field--wide" : "dcs-field"}>
      <span>{label}{options.required ? " *" : ""}</span>
      <input value={String(form[key] ?? "")} onChange={event => change(key, event.target.value as never)} type={options.type ?? "text"} maxLength={options.maxLength ?? 255} required={options.required} placeholder={options.placeholder} disabled={key === "slug" && Boolean(selected)} />
    </label>
  )
  const area = (key: "description" | "overview" | "outcomes" | "skills" | "careerRoles" | "admissions" | "eligibility", label: string, maxLength = 5000, hint?: string) => (
    <label className="dcs-field dcs-field--wide"><span>{label}</span><textarea rows={key === "description" ? 3 : 4} value={form[key]} onChange={event => change(key, event.target.value)} maxLength={maxLength} />{hint ? <small>{hint}</small> : null}</label>
  )
  const filtered = records.filter(record => (record.title + " " + record.slug + " " + record.discipline).toLowerCase().includes(search.toLowerCase()))
  return (
    <section className="dcs" aria-labelledby="degree-studio-title">
      <header className="dcs-header"><div><p className="dcs-eyebrow">Public catalogue</p><h2 id="degree-studio-title">Degree content</h2><p>Add pathways, edit their content and control publication from one place.</p></div><button className="dcs-button dcs-button--primary" type="button" onClick={() => choose()} disabled={busy}>+ Add degree</button></header>
      {error ? <div className="dcs-alert" role="alert">{error} <button type="button" onClick={() => setReload(value => value + 1)} disabled={busy}>Reload catalogue</button></div> : null}
      {notice ? <p className="dcs-success" role="status">{notice}</p> : null}
      <div className="dcs-layout">
        <aside className="dcs-library" aria-label="Degree records">
          <label className="dcs-field"><span>Find a degree</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Title or discipline" /></label>
          {loading ? <p role="status">Loading records…</p> : filtered.length ? <ul>{filtered.map(record => (
            <li key={record.slug}><button type="button" className={selected === record.slug ? "is-active" : ""} aria-pressed={selected === record.slug} onClick={() => choose(record)} disabled={busy}><strong>{record.title}</strong><span>{STATUS_LABELS[record.status]} · {record.deliveryMode === "ONLINE" ? "Online" : "Campus"}</span></button></li>
          ))}</ul> : <p className="dcs-muted">{records.length ? "No matching degrees." : "No degree records yet. Add your first pathway."}</p>}
        </aside>
        <div className="dcs-editor">
          <form onSubmit={submit} ref={editor}>
            <fieldset disabled={busy || loading} className="dcs-fieldset">
              <div className="dcs-editor-title"><h3>{selected ? "Edit pathway" : "New pathway"}</h3><span>{dirty ? "Unsaved changes" : STATUS_LABELS[form.status]}</span>
                {selected && form.status === "PUBLISHED" ? <a href={degreePath(form)} target="_blank" rel="noopener noreferrer">View public page ↗</a> : null}
              </div>
              <div className="dcs-fields">
                {field("title", "Degree title", { required: true, maxLength: 255, wide: true })}
                {field("slug", "URL name", { required: true, maxLength: 120, placeholder: "bsc-data-science" })}
                {field("discipline", "Discipline", { required: true, maxLength: 100 })}
                <label className="dcs-field"><span>Level</span><select value={form.level} onChange={event => change("level", event.target.value as DegreeLevel)}><option value="UNDERGRADUATE">Undergraduate</option><option value="POSTGRADUATE">Postgraduate</option></select></label>
                <label className="dcs-field"><span>Delivery mode</span><select value={form.deliveryMode} onChange={event => change("deliveryMode", event.target.value as DeliveryMode)}><option value="ONLINE">Online</option><option value="CAMPUS">On campus</option></select></label>
                <label className="dcs-field"><span>Institution</span><select value={form.institutionSlug} onChange={event => change("institutionSlug", event.target.value)}><option value="">Not confirmed</option>{institutions.map(institution => <option key={institution.slug} value={institution.slug}>{institution.name}</option>)}</select></label>
                <label className="dcs-field"><span>Publication status</span><select value={form.status} onChange={event => change("status", event.target.value as DegreePublicationStatus)}>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><small>Only Published records are public.</small></label>
                <label className="dcs-check dcs-field--wide"><input type="checkbox" checked={form.sample} onChange={event => change("sample", event.target.checked)} /><span>Proposed pathway — institution, intake or final details are not yet confirmed.</span></label>
                {area("description", "Short introduction", 10000, "Shown in the hero and catalogue card. Keep this concise.")}
              </div>

              <details className="dcs-group" open><summary>Hero image &amp; page actions</summary><div className="dcs-fields">
                {field("heroSrc", "Image URL or site path", { maxLength: 2000, placeholder: "/images/degree-cover.webp", wide: true })}
                {field("heroAlt", "Image description", { maxLength: 500, required: Boolean(form.heroSrc.trim()), wide: true })}
                {field("heroCaption", "Image caption", { maxLength: 300, wide: true })}
                <label className="dcs-check dcs-field--wide"><input type="checkbox" checked={form.heroStandIn} onChange={event => change("heroStandIn", event.target.checked)} /><span>Illustrative image; it does not depict the actual institution.</span></label>
                <p className="dcs-hint dcs-field--wide">Leave the image empty to use the clean academic illustration. Use a suitable image you have permission to publish.</p>
                {field("brochureUrl", "Brochure URL", { maxLength: 2000, wide: true, placeholder: "https://…" })}
                {field("enquiryLabel", "Enquiry button label", { maxLength: 80, placeholder: "Ask about this degree" })}
                {field("brochureLabel", "Brochure button label", { maxLength: 80, placeholder: "View brochure" })}
                {(["overview", "curriculum", "outcomes", "admissions"] as DegreeSection[]).map(key => <label className="dcs-field" key={key}><span>{SECTION_LABELS[key]} section title</span><input maxLength={80} placeholder={SECTION_LABELS[key]} value={form.sectionTitles[key]} onChange={event => change("sectionTitles", { ...form.sectionTitles, [key]: event.target.value })} /></label>)}
              </div></details>

              <details className="dcs-group" open><summary>Overview &amp; programme facts</summary><div className="dcs-fields">
                {area("overview", "Full programme overview", 10000)}
                {field("duration", "Duration", { maxLength: 100, placeholder: "Only if confirmed" })}
                {field("intake", "Intake", { maxLength: 100, placeholder: "Only if confirmed" })}
                {field("tuitionFee", "Tuition fee", { maxLength: 100, wide: true, placeholder: "Include currency and any relevant qualification" })}
              </div></details>

              <details className="dcs-group" open><summary>Curriculum</summary><div className="dcs-stages">
                {!form.stages.length ? <p className="dcs-muted">Add years, semesters or modules. An empty curriculum is shown as not yet published.</p> : null}
                {form.stages.map((stage, index) => <div className="dcs-stage" key={index}>
                  <div className="dcs-stage__head"><strong>Stage {index + 1}</strong><div><button type="button" aria-label={"Move stage " + (index + 1) + " up"} onClick={() => moveStage(index, -1)} disabled={index === 0}>↑</button><button type="button" aria-label={"Move stage " + (index + 1) + " down"} onClick={() => moveStage(index, 1)} disabled={index === form.stages.length - 1}>↓</button><button type="button" onClick={() => change("stages", form.stages.filter((_, i) => i !== index))}>Remove</button></div></div>
                  <label className="dcs-field"><span>Stage title</span><input required maxLength={150} value={stage.label} onChange={event => changeStage(index, "label", event.target.value)} placeholder="Year 1" /></label>
                  <label className="dcs-field"><span>Subjects — one per line</span><textarea required rows={4} maxLength={10000} value={stage.subjects} onChange={event => changeStage(index, "subjects", event.target.value)} /></label>
                  <label className="dcs-field"><span>Teaching or assessment note</span><input maxLength={1000} value={stage.teaching} onChange={event => changeStage(index, "teaching", event.target.value)} /></label>
                </div>)}
                <button className="dcs-button" type="button" onClick={() => change("stages", [...form.stages, { label: "", subjects: "", teaching: "" }])}>+ Add curriculum stage</button>
              </div></details>

              <details className="dcs-group" open><summary>Outcomes &amp; admissions</summary><div className="dcs-fields">
                {area("outcomes", "Learning outcomes", 10000, "One outcome per line.")}
                {area("skills", "Skills", 5000, "One skill per line; up to 50.")}
                {area("careerRoles", "Career pathways", 5000, "One role per line; up to 50.")}
                {area("eligibility", "Eligibility", 5000)}
                {area("admissions", "Admissions information", 10000)}
              </div></details>

              <footer className="dcs-actions"><p>Changes are saved to the degree record. Publishing makes them visible immediately.</p><div>
                <button className="dcs-button" type="submit" value={form.status}>{busy ? "Saving…" : "Save changes"}</button>
                {form.status !== "PUBLISHED" ? <button className="dcs-button dcs-button--primary" type="submit" value="PUBLISHED">Publish pathway</button> : <button className="dcs-button" type="submit" value="DRAFT">Move to draft</button>}
                {selected && form.status !== "ARCHIVED" ? <button className="dcs-button dcs-button--quiet" type="submit" value="ARCHIVED">Archive</button> : null}
              </div></footer>
            </fieldset>
          </form>
          <div className="dcs-institution">
            <button className="dcs-link-button" type="button" aria-expanded={institutionOpen} onClick={() => setInstitutionOpen(value => !value)} disabled={busy}>+ Add an institution</button>
            {institutionOpen ? <form onSubmit={addInstitution}><fieldset className="dcs-fieldset" disabled={busy}><h3>Add institution</h3><p className="dcs-muted">Create a record to associate with this degree. No verification or partnership status is implied.</p><div className="dcs-fields">
              {(["name", "slug", "awardingBody", "city", "country"] as const).map(key => <label className="dcs-field" key={key}><span>{{ name: "Institution name", slug: "URL name", awardingBody: "Awarding body", city: "City", country: "Country" }[key]}</span><input required={key === "name" || key === "slug"} pattern={key === "slug" ? "[a-z0-9]+(?:-[a-z0-9]+)*" : undefined} maxLength={key === "name" || key === "awardingBody" ? 255 : key === "slug" ? 120 : 100} value={institutionForm[key]} onChange={event => setInstitutionForm(current => ({ ...current, [key]: event.target.value }))} /></label>)}
            </div><button className="dcs-button" type="submit">Save institution</button></fieldset></form> : null}
          </div>
        </div>
      </div>
    </section>
  )
}
