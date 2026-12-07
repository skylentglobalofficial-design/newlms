import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import {
  ADMIN_PROGRAM_TYPES, ProgramContentRequestError, createAdminProgram, getAdminProgram, listAdminProgramCourses,
  listAdminPrograms, newProgramMetadata, programMetadata, updateAdminProgram,
  type AdminProgram, type AdminProgramAvailability, type AdminProgramCourse, type AdminProgramSummary,
  type AdminProgramType, type ProgramMetadataInput,
} from "../../lib/admin-programs"
import "./ProgramContentStudio.css"

const typeLabel = (value: string) => value.toLowerCase().replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase())
function Field({ label, value, onChange, maxLength = 400, multiline = false, required = false, hint }: {
  label: string; value: string; onChange: (value: string) => void; maxLength?: number; multiline?: boolean; required?: boolean; hint?: string;
}) {
  return <label className="ps-field"><span>{label}{required ? " *" : ""}</span>{multiline
    ? <textarea rows={4} value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} required={required} />
    : <input value={value} onChange={(event) => onChange(event.target.value)} maxLength={maxLength} required={required} />}
    {hint && <small>{hint}</small>}</label>
}
function LinesField({ label, value, onChange }: { label: string; value: string[]; onChange: (value: string[]) => void }) {
  return <Field label={label} value={value.join("\n")} onChange={(raw) => onChange(raw.split("\n"))} maxLength={12030} multiline hint="One item per line. Up to 30 items, 400 characters each." />
}
function cleanMetadata(value: ProgramMetadataInput): ProgramMetadataInput {
  const lines = (items: string[]) => items.map((item) => item.trim()).filter(Boolean)
  return { ...value, whoIsItFor: lines(value.whoIsItFor), whatYouWillLearn: lines(value.whatYouWillLearn),
    learningExperience: lines(value.learningExperience), examSections: lines(value.examSections) }
}

export default function ProgramContentStudio() {
  const [programs, setPrograms] = useState<AdminProgramSummary[]>([])
  const [courses, setCourses] = useState<AdminProgramCourse[]>([])
  const [saved, setSaved] = useState<AdminProgram | null>(null)
  const [draft, setDraft] = useState<ProgramMetadataInput | null>(null)
  const [slug, setSlug] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState("")
  const [issues, setIssues] = useState<string[]>([])
  const [message, setMessage] = useState("")
  const [courseSearch, setCourseSearch] = useState("")
  const dirty = Boolean(draft && (saved ? JSON.stringify(draft) !== JSON.stringify(programMetadata(saved)) : slug || JSON.stringify(draft) !== JSON.stringify(newProgramMetadata())))

  function report(cause: unknown) {
    setError(cause instanceof Error ? cause.message : "Programme authoring is unavailable.")
    setIssues(cause instanceof ProgramContentRequestError ? cause.issues.map((issue) => issue.path + ": " + issue.message) : [])
  }
  async function loadLists() {
    const [nextPrograms, nextCourses] = await Promise.all([listAdminPrograms(), listAdminProgramCourses()])
    setPrograms(nextPrograms); setCourses(nextCourses); setReady(true)
  }
  async function initialize() {
    setLoading(true); setError(""); setIssues([])
    try { await loadLists() } catch (cause) { report(cause) } finally { setLoading(false) }
  }
  useEffect(() => { void initialize() }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = "" }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  async function selectProgram(id: string) {
    if (!id) { setSaved(null); setDraft(null); setSlug(""); return }
    setLoading(true); setError(""); setIssues([]); setMessage("")
    try {
      const program = await getAdminProgram(id)
      setSaved(program); setDraft(programMetadata(program)); setSlug(program.slug)
    } catch (cause) { report(cause) } finally { setLoading(false) }
  }
  function createDraft() {
    setSaved(null); setDraft(newProgramMetadata()); setSlug(""); setError(""); setIssues([]); setMessage("")
  }
  function edit<K extends keyof ProgramMetadataInput>(key: K, value: ProgramMetadataInput[K]) {
    setDraft((current) => current ? { ...current, [key]: value } : current); setMessage(""); setIssues([])
  }
  function changeLink(courseId: string, checked: boolean) {
    if (!draft) return
    edit("linkedCourseIds", checked ? [...draft.linkedCourseIds, courseId] : draft.linkedCourseIds.filter((id) => id !== courseId))
  }
  function moveLink(index: number, direction: number) {
    if (!draft) return
    const next = [...draft.linkedCourseIds], target = index + direction
    if (target < 0 || target >= next.length) return
    const [id] = next.splice(index, 1); next.splice(target, 0, id); edit("linkedCourseIds", next)
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft || saving) return
    setSaving(true); setError(""); setIssues([]); setMessage("")
    try {
      const metadata = cleanMetadata(draft)
      const result = saved ? await updateAdminProgram(saved.id, metadata, saved.updatedAt) : await createAdminProgram({ ...metadata, slug })
      setSaved(result); setDraft(programMetadata(result)); setSlug(result.slug)
      setMessage(result.catalogueVisible ? "Programme saved and shown in the public catalogue." : "Programme saved and hidden from the public catalogue. Existing learners keep access.")
      try { await loadLists() } catch { setMessage("Programme saved. Reload this editor to refresh the programme list.") }
    } catch (cause) { report(cause) } finally { setSaving(false) }
  }
  const matchingCourses = courses.filter((course) => (course.title + " " + course.slug).toLowerCase().includes(courseSearch.toLowerCase()))

  return <section className="ps-studio" aria-labelledby="ps-title">
    <header className="ps-heading"><div><p className="ps-eyebrow">Catalogue management</p><h2 id="ps-title">Programme content</h2><p>Manage programme descriptions, learning information and the courses included in each pathway.</p></div><Link to="/courses?type=professional" target="_blank" rel="noreferrer">View catalogue ↗</Link></header>
    <p className="ps-note">Use Show in public catalogue to publish or hide a listing. Hiding stops new programme enrolments; existing learners keep access. Linked courses keep their own publication status. Setting Open still requires a supported programme path and an active offer.</p>
    {error && <div className="ps-error" role="alert"><p>{error}</p>{issues.length > 0 && <ul>{issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>}</div>}
    {message && <p className="ps-success" role="status">{message}</p>}
    <div className="ps-toolbar"><label className="ps-field"><span>Existing programme</span><select value={saved?.id ?? ""} disabled={loading || saving || dirty || !ready} onChange={(event) => void selectProgram(event.target.value)}><option value="">Choose a programme</option>{programs.map((program) => <option value={program.id} key={program.id}>{program.name}{program.catalogueVisible === false ? " · Hidden" : ""}</option>)}</select></label>
      <button type="button" onClick={createDraft} disabled={loading || saving || dirty || !ready}>New programme</button>
      <button type="button" disabled={loading || saving} onClick={() => { if (saved) void selectProgram(saved.id); else { setDraft(null); setSlug(""); void initialize() } }}>{dirty ? "Discard edits" : "Reload"}</button>
    </div>
    {loading ? <p role="status">Loading programme content…</p> : !ready ? <button type="button" onClick={() => void initialize()}>Try again</button> : !draft ? <p className="ps-empty">Choose an existing programme or create a new one.</p> : <form noValidate onSubmit={(event) => void submit(event)}>
      <fieldset disabled={saving} className="ps-form">
        <section className="ps-card"><h3>Public listing</h3><label className="ps-visibility"><input type="checkbox" checked={draft.catalogueVisible} onChange={(event) => edit("catalogueVisible", event.target.checked)} /><span><strong>Show in public catalogue</strong><small>Uncheck to hide this programme from the homepage, catalogue and new enrolments. This preserves courses and learner progress.</small></span></label><div className="ps-grid">
          <Field label="Programme name" value={draft.name} onChange={(value) => edit("name", value)} maxLength={180} required />
          {saved ? <label className="ps-field"><span>Permanent slug</span><input value={slug} readOnly /><small>The saved slug is kept stable for existing links.</small></label> : <Field label="Slug" value={slug} onChange={setSlug} maxLength={100} required hint="Lowercase words separated by dashes; cannot change after creation." />}
          <label className="ps-field"><span>Programme type</span><select value={draft.programType} onChange={(event) => edit("programType", event.target.value as AdminProgramType)}>{ADMIN_PROGRAM_TYPES.map((type) => <option value={type} key={type}>{typeLabel(type)}</option>)}</select></label>
          <label className="ps-field"><span>Availability</span><select value={draft.enrollmentStatus ?? ""} onChange={(event) => edit("enrollmentStatus", event.target.value ? event.target.value as AdminProgramAvailability : null)}><option value="">Not specified</option><option value="COMING_SOON">Coming soon</option><option value="WAITLIST">Waitlist</option><option value="OPEN">Open</option></select></label>
          <Field label="Level" value={draft.level} onChange={(value) => edit("level", value)} maxLength={100} />
          <Field label="Duration" value={draft.duration} onChange={(value) => edit("duration", value)} maxLength={100} />
          <Field label="Learning format" value={draft.format} onChange={(value) => edit("format", value)} maxLength={160} />
          <Field label="Certificate information" value={draft.cert} onChange={(value) => edit("cert", value)} maxLength={240} />
          <Field label="Upcoming batch" value={draft.upcomingBatch} onChange={(value) => edit("upcomingBatch", value)} maxLength={240} />
          <label className="ps-field"><span>Career support</span><select value={draft.careerSupport === null ? "" : String(draft.careerSupport)} onChange={(event) => edit("careerSupport", event.target.value === "" ? null : event.target.value === "true")}><option value="">Not specified</option><option value="true">Included</option><option value="false">Not included</option></select></label>
        </div><Field label="Description" value={draft.desc} onChange={(value) => edit("desc", value)} maxLength={8000} multiline required /><Field label="Programme outcome" value={draft.outcome} onChange={(value) => edit("outcome", value)} maxLength={1000} multiline /></section>
        <section className="ps-card"><h3>Learning and assessment</h3><div className="ps-grid"><LinesField label="Who this programme is for" value={draft.whoIsItFor} onChange={(value) => edit("whoIsItFor", value)} /><LinesField label="What learners will learn" value={draft.whatYouWillLearn} onChange={(value) => edit("whatYouWillLearn", value)} /><LinesField label="Learning experience" value={draft.learningExperience} onChange={(value) => edit("learningExperience", value)} /><LinesField label="Exam sections" value={draft.examSections} onChange={(value) => edit("examSections", value)} /></div><Field label="Exam pattern" value={draft.examPattern ?? ""} onChange={(value) => edit("examPattern", value || null)} maxLength={2000} multiline /></section>
        <section className="ps-card"><h3>Included courses and outline</h3><p className="ps-note">Public pages use the outlines of linked published courses. Edit their modules and lessons in <Link to="/dashboard/admin#curriculum">Course &amp; Lecture Studio</Link>. Reordering or removing a link here does not delete its course, lessons or learner progress.</p>
          <div className="ps-selected">{draft.linkedCourseIds.length === 0 ? <p>No courses linked yet.</p> : draft.linkedCourseIds.map((id, index) => {
            const course = courses.find((item) => item.id === id) ?? saved?.linkedCourses.find((item) => item.id === id)
            return <div className="ps-course-row" key={id}><div><strong>{course?.title ?? "Course unavailable"}</strong><small>{course?.publicationStatus === "DRAFT" ? "Draft · hidden from public outline" : course?.slug ?? id}</small></div><div className="ps-actions"><button type="button" aria-label="Move course up" disabled={index === 0} onClick={() => moveLink(index, -1)}>↑</button><button type="button" aria-label="Move course down" disabled={index === draft.linkedCourseIds.length - 1} onClick={() => moveLink(index, 1)}>↓</button><button type="button" onClick={() => changeLink(id, false)}>Unlink</button></div></div>
          })}</div>
          <Field label="Find an existing course" value={courseSearch} onChange={setCourseSearch} maxLength={160} />
          <div className="ps-course-picker">{matchingCourses.map((course) => <label key={course.id}><input type="checkbox" checked={draft.linkedCourseIds.includes(course.id)} disabled={!draft.linkedCourseIds.includes(course.id) && draft.linkedCourseIds.length >= 40} onChange={(event) => changeLink(course.id, event.target.checked)} /><span>{course.title}<small>{course.slug} · {course.publicationStatus.toLowerCase()}</small></span></label>)}{!matchingCourses.length && <p>No matching courses.</p>}</div>
          {saved && saved.legacyCurriculum.length > 0 && <details className="ps-legacy"><summary>Existing programme outline · read only ({saved.legacyCurriculum.length} modules)</summary><p className="ps-note">This legacy outline is preserved. Link authored courses to manage the taught outline without replacing existing lesson IDs.</p>{saved.legacyCurriculum.map((module) => <article key={module.id}><h4>{module.title}</h4>{module.description && <p>{module.description}</p>}{module.topics.length > 0 && <ul>{module.topics.map((topic, index) => <li key={index}>{topic}</li>)}</ul>}{module.nodes.length > 0 && <ol>{module.nodes.map((node) => <li key={node.id}>{node.title}{node.duration ? " · " + node.duration : ""}</li>)}</ol>}</article>)}</details>}
        </section>
      </fieldset>
      <div className="ps-toolbar ps-save"><p>{saved ? "Last saved " + new Date(saved.updatedAt).toLocaleString() : "New programme"}{dirty ? " · Unsaved changes" : ""}</p><button className="ps-primary" type="submit" disabled={saving || Boolean(saved && !dirty)}>{saving ? "Saving…" : saved ? "Save programme" : "Create programme"}</button></div>
    </form>}
  </section>
}
