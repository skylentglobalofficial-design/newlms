import {mutate} from "../components/workspace/CampusActions"
import {Cohorts} from "../components/workspace/Cohorts"
import { reviewRubric } from "@/config/review-rubric"
import { MentorStudio } from "../components/workspace/MentorStudio"
import { ProgressTable } from "../components/workspace/ProgressTable"
import { WorkspaceSkeleton, Masthead, sessionTime, useWorkspace, Waiting } from "../components/workspace/Workspace"
import { useState, useEffect, useRef, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { C, T } from '../tokens'
import { GlassSurface } from '../components/foundation'
import { AuthDashboardShell, type AuthNavItem } from '../components/AuthDashboardShell'
import { getRoleAccent } from '../role-themes'
import { useAuth } from '../context/AuthContext'
import {
  createFacultyLecture,
  createFacultyModule,
  deleteFacultyLecture,
  deleteFacultyMaterial,
  fetchFacultyDashboard,
  fetchFacultyDoubts,
  fetchFacultySubmissionDetail,
  gradeFacultySubmission,
  resolveFacultyDoubt,
  updateFacultyLecture,
  updateFacultyModule,
  uploadFacultyLessonMaterial,
  type FacultyDashboard,
  type FacultyDoubtItem,
  type FacultySubmission,
  type FacultySubmissionDetail,
} from '../lib/faculty-api'

const NAV_ITEMS: AuthNavItem[] = [
  { id: 'overview', label: 'Mentor Studio', short: 'Home' },
  {id:'cohorts',label:'Live cohorts',short:'Batches'},
  { id: 'classes', label: 'Assigned Courses', short: 'Courses' },
  { id: 'curriculum', label: 'Session materials', short: 'Author' },
  { id: 'assignments', label: 'Review queue', short: 'Grade' },
  { id: 'assessments', label: 'Learner questions', short: 'Doubts' },
  { id: 'learners', label: 'Progress', short: 'Learners' },
  { id: 'settings', label: 'Grading rubric', short: 'Settings' },
]

const accent = getRoleAccent('faculty')

const canvasSectionStyle = {
  background: '#ffffff',
  border: '1px solid var(--sk-public-line,#e0e3d8)',
  borderTop: '1px solid var(--sk-public-line,#e0e3d8)',
  borderRadius: 16,
  padding: '22px 24px',
  boxShadow: '0 10px 28px -12px rgba(15, 23, 42, 0.08)',
} as const

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  borderRadius: 10,
  border: '1px solid var(--sk-public-strong-line,#c5cbb9)',
  background: '#ffffff',
  color: 'var(--sk-public-ink,#20251d)',
  fontSize: 13.5,
  fontFamily: 'var(--font-body)',
} as const

function NavIcon({ id }: { id: string }) {
  const stroke = 'currentColor'
  const s = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke, strokeWidth: 1.8 }
  if (id === 'overview') return <svg {...s}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
  if (id === 'classes') return <svg {...s}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
  if (id === 'curriculum') return <svg {...s}><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
  if (id === 'assignments') return <svg {...s}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
  if (id === 'assessments') return <svg {...s}><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
  if (id === 'learners') return <svg {...s}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
  return <svg {...s}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const base64 = result.includes(',') ? result.split(',')[1] ?? '' : result
      resolve(base64)
    }
    reader.onerror = () =>reject(new Error('Could not read file'))
    reader.readAsDataURL(file)
  })
}

function FacultyLectureAuthoringStudio({
  courses,
  onReload,
  library=false,
  storage,
}: {
  library?:boolean
  storage:boolean
  courses: FacultyDashboard['courses']
  onReload: () => void
}) {
  const [selectedCourseSlug, setSelectedCourseSlug] = useState<string>(courses[0]?.slug ?? '')
  const currentCourse = courses.find((c) => c.slug === selectedCourseSlug) ?? courses[0]
  const modules = currentCourse?.modules ?? []
  const [selectedModuleId, setSelectedModuleId] = useState<string>(modules[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [nodeType, setNodeType] = useState<'NOTES' | 'VIDEO' | 'ASSIGNMENT'>('NOTES')
  const [summary, setSummary] = useState('')
  const [due,setDue]=useState('')
  const [editDue,setEditDue]=useState('')
  const [referenceUrl, setReferenceUrl] = useState('')
  const fileInput=useRef<HTMLInputElement>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [newModTitle, setNewModTitle] = useState('')
  const [editingModId, setEditingModId] = useState<string | null>(null)
  const [editModTitle, setEditModTitle] = useState('')
  const [editingLecId, setEditingLecId] = useState<string | null>(null)
  const [editLecTitle, setEditLecTitle] = useState('')
  const [editLecType, setEditLecType] = useState('NOTES')
  const [editLecSummary, setEditLecSummary] = useState('')
  const [editLecUrl, setEditLecUrl] = useState('')
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errMsg, setErrMsg] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (currentCourse && currentCourse.modules?.[0] && !currentCourse.modules.some((m) => m.id === selectedModuleId)) {
      setSelectedModuleId(currentCourse.modules[0].id)
    }
  }, [currentCourse?.slug, currentCourse?.modules?.length])

  async function handleCreateModule(e: FormEvent) {
    e.preventDefault()
    if (!currentCourse?.id || !newModTitle.trim()) return
    setSubmitting(true)
    setStatusMsg(null)
    setErrMsg(null)
    try {
      const created = await createFacultyModule(currentCourse.id, { title: newModTitle.trim() })
      setNewModTitle('')
      setSelectedModuleId(created.id)
      setStatusMsg(`Added Module ${created.position}: "${created.title}" to ${currentCourse.title}.`)
      onReload()
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not add module')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSaveEditModule(e: FormEvent, modId: string) {
    e.preventDefault()
    if (!currentCourse?.id || !editModTitle.trim()) return
    setStatusMsg(null)
    setErrMsg(null)
    try {
      await updateFacultyModule(currentCourse.id, modId, { title: editModTitle.trim() })
      setEditingModId(null)
      setStatusMsg('Updated module title.')
      onReload()
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not update module')
    }
  }

  function controls(kind:"lecture"|"module",id:string,index:number,count:number,empty=false){
    async function run(action:string){
      if(!currentCourse?.id)return
      try {
       if(action==="delete"){
        if(!window.confirm("Remove this empty module?"))return
        await mutate("/faculty/courses/"+currentCourse.id+"/modules/"+id,{},"DELETE")
       }else await mutate("/campus/curriculum",{courseId:currentCourse.id,kind,id,action})
       onReload()
      }catch(e){setErrMsg(e instanceof Error?e.message:"Unable to update curriculum.")}
    }
    return <div className="campus-tools">
     {index>0&&<button type="button" className="folio-link" onClick={()=>run("up")}>Move up ↑</button>}
     {index<count-1&&<button type="button" className="folio-link" onClick={()=>run("down")}>Move down ↓</button>}
     {empty&&<button type="button" className="folio-link" onClick={()=>run("delete")}>Delete empty module</button>}
    </div>
  }

  async function handleCreateLecture(e: FormEvent) {
    e.preventDefault()
    if (submitting) return
    if(pendingFile && (!storage || !pendingFile.size || pendingFile.size > 32 * 1024 * 1024)) {setErrMsg("Use a file up to 32 MB or add a link.");return}
    if (!title.trim()) { setErrMsg("Enter a lesson title."); return }
    if (!currentCourse?.id || !modules.some(m=>m.id===selectedModuleId)) {
      setErrMsg('Select an assigned course and module first.')
      return
    }
    setSubmitting(true)
    setStatusMsg(null)
    setErrMsg(null)
    try {
      const created = await createFacultyLecture(currentCourse.id, {
        moduleId: selectedModuleId,
        title: title.trim(),
        summary: summary.trim() || undefined,
        dueAt:due?new Date(due).toISOString():undefined,
        referenceUrl: referenceUrl.trim() || undefined,
        nodeType,
      })
      let fileNote = ''
      if (pendingFile) {
        try {
        const dataBase64 = await fileToBase64(pendingFile)
        const saved = await uploadFacultyLessonMaterial(currentCourse.id, created.id, {
          fileName: pendingFile.name,
          contentType: pendingFile.type || 'application/octet-stream',
          dataBase64,
        })
        fileNote = ` with "${saved.fileName}"`
        } catch {
          setErrMsg("Lesson saved. The file upload failed. Attach the file to the saved lesson in Session materials.")
          setTitle("")
          setSummary("")
          setReferenceUrl("")
          setPendingFile(null)
          if(fileInput.current) fileInput.current.value=""
          onReload()
          return
        }
      }
      if(fileInput.current) fileInput.current.value=""
      setTitle('')
      setSummary('')
      setReferenceUrl('')
      setPendingFile(null)
      setStatusMsg(`Added ${created.nodeType} lecture "${created.title}"${fileNote} to ${currentCourse.title}.`)
      onReload()
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not add lecture')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSaveEditLecture(e: FormEvent, lectureId: string) {
    e.preventDefault()
    if (!currentCourse?.id) return
    setStatusMsg(null)
    setErrMsg(null)
    try {
      await updateFacultyLecture(currentCourse.id, lectureId, {
        title: editLecTitle.trim(),
        nodeType: editLecType,
        summary: editLecSummary.trim() || null,
        dueAt:editDue?new Date(editDue).toISOString():null,
        referenceUrl: editLecUrl.trim() || null,
      })
      setEditingLecId(null)
      setStatusMsg('Updated lecture content and video link! Changes are now live for students.')
      onReload()
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not update lecture')
    }
  }

  async function handleDeleteLecture(lectureId: string, lecTitle: string) {
    if (!currentCourse?.id) return
    setStatusMsg(null)
    setErrMsg(null)
    try {
      await deleteFacultyLecture(currentCourse.id, lectureId)
      setStatusMsg(`Removed lecture "${lecTitle}".`)
      onReload()
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not remove lecture')
    }
  }

  async function handleAttachFile(courseId: string, lectureId: string, file: File | null) {
    if (!file) return
    setStatusMsg(null)
    setErrMsg(null)
    try {
      const dataBase64 = await fileToBase64(file)
      const saved = await uploadFacultyLessonMaterial(courseId, lectureId, {
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        dataBase64,
      })
      setStatusMsg(`Uploaded "${saved.fileName}" (${Math.max(1, Math.round(saved.byteSize / 1024))} KB) to lecture!`)
      onReload()
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not upload study material')
    }
  }

  async function handleDeleteMaterial(courseId: string, materialId: string, fileName: string) {
    setStatusMsg(null)
    setErrMsg(null)
    try {
      await deleteFacultyMaterial(courseId, materialId)
      setStatusMsg(`Removed "${fileName}".`)
      onReload()
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not remove file')
    }
  }

  if (!courses.length) return <section className="folio-panel"><h2>Session materials</h2><p>Your administrator can assign a course before you upload a lesson.</p></section>
  return (<div className="folio-stack">

      {statusMsg ? (
        <div role="status" style={{ padding: '12px 16px', borderRadius: 12, background: '#ecfdf5', border: '1px solid #6ee7b7', color: '#065f46', fontSize: 13.5, fontWeight: 700 }}>
          ✓ {statusMsg}
        </div>
      ) : null}
      {errMsg ? (
        <div role="alert" style={{ padding: '12px 16px', borderRadius: 12, background: '#fef2f2', border: '1px solid #fca5a5', color: '#991b1b', fontSize: 13.5, fontWeight: 700 }}>
          {errMsg}
        </div>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))', gap: 18, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16 }}>
          {library ? <label className="folio-panel">Course
            <select style={inputStyle} value={currentCourse.slug} onChange={e=>setSelectedCourseSlug(e.target.value)}>
              {courses.map(c=><option value={c.slug} key={c.id}>{c.title}</option>)}
            </select>
          </label> : <form className="folio-panel folio-stack mentor-materials" onSubmit={handleCreateLecture}>
            <div>
              <span className="folio-kicker">Session library</span>
              <h2>Publish a lesson</h2>
              <p>Add a recording, brief or file to an assigned course.</p>
            </div>
            <label>Course
              <select
                value={currentCourse?.slug ?? ''}
                onChange={(e) => {setSelectedCourseSlug(e.target.value); setSelectedModuleId(courses.find(c=>c.slug===e.target.value)?.modules?.[0]?.id ?? "")}}
                style={inputStyle}
              >
                {courses.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title} ({c.moduleCount} modules · {c.lessonCount} lessons)
                  </option>
                ))}
              </select>
            </label>

            <div className="folio-grid">
              <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: 'var(--sk-public-ink,#20251d)' }}>
                Module
                <select
                  value={selectedModuleId}
                  onChange={(e) => setSelectedModuleId(e.target.value)}
                  required
                  style={inputStyle}
                >
                  <option value="">Choose module…</option>
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      M{m.position}: {m.title}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: 'var(--sk-public-ink,#20251d)' }}>
                Format
                <select
                  value={nodeType}
                  onChange={(e) => setNodeType(e.target.value as typeof nodeType)}
                  style={inputStyle}
                >
                  <option value="NOTES">Notes or PDF</option>
                  <option value="VIDEO">Video lecture</option>
                  <option value="ASSIGNMENT">SQL, code or project assignment</option>
                </select>
              </label>
            </div>
            {nodeType==="ASSIGNMENT"&&<label>Due date · local time<input style={inputStyle} type="datetime-local" value={due} onChange={e=>setDue(e.target.value)}/></label>}
            <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: 'var(--sk-public-ink,#20251d)' }}>
              Lesson title
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Finding repeat orders with SQL"
                required
                style={inputStyle}
              />
            </label>

            <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: 'var(--sk-public-ink,#20251d)' }}>
              Notes or assignment brief
              <textarea
                rows={4}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Explain the task and what to submit…"
                style={inputStyle}
              />
            </label>

            <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: 'var(--sk-public-ink,#20251d)' }}>
              Recording or material link (optional)
              <input
                type="url"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or https://.../video.mp4"
                style={inputStyle}
              />
            </label>

            <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 700, color: 'var(--sk-public-brand,#454e32)' }}>
              <span>Attach material (optional)</span><small>{storage?"PDF, video, slides, notes, image or dataset · up to 32 MB":"File storage is unavailable. Add a link above or publish notes."}</small>
              <input
                type="file"
                accept=".mp4,.webm,.mov,.pdf,.ppt,.pptx,.doc,.docx,.csv,.xlsx,.zip,.txt,.md,.png,.jpg,.webp"
                ref={fileInput}
                disabled={!storage}
                onChange={(e) => setPendingFile(e.target.files?.[0] ?? null)}
                style={{ ...inputStyle, padding: '7px 10px', background: 'var(--sk-public-tint,#eef0e7)', borderColor: 'var(--sk-public-brand,#454e32)' }}
              />
            </label>

            <button className="folio-button" type="submit" disabled={submitting}>
              {submitting ? 'Saving & Uploading…' : 'Publish lesson →'}
            </button>
          </form>}

          <details className="folio-panel">
            <summary>Add a module to {currentCourse?.title}</summary>
            <form onSubmit={handleCreateModule}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                value={newModTitle}
                onChange={(e) => setNewModTitle(e.target.value)}
                placeholder="New module title (e.g. Module 6: Live Case Workshop)"
                required
                style={{ ...inputStyle, flex: '1 1 220px', width: 'auto' }}
              />
              <button
                type="submit"
                disabled={submitting}
                style={{
                  padding: '9px 16px',
                  borderRadius: 10,
                  background: 'var(--sk-public-ink,#20251d)',
                  color: '#ffffff',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                + Add Module
              </button>
            </div>
            </form>
          </details>
        </div>

        {library && <div style={canvasSectionStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <div>
              <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--sk-public-brand,#454e32)' }}>
                Course materials
              </span>
              <h3 style={{ margin: '2px 0 0', fontSize: 18, color: 'var(--sk-public-ink,#20251d)' }}>{currentCourse?.title}</h3>
            </div>
            {currentCourse ? (
              <Link
                to={`/learn/${currentCourse.slug}`}
                style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--sk-public-brand,#454e32)', textDecoration: 'none' }}
              >
                Open Student Player (/learn/{currentCourse.slug}) →
              </Link>
            ) : null}
          </div>

          {modules.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--sk-public-muted,#5a6253)' }}>No modules found on this course.</p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {modules.map((m,index) => (
                <div key={m.id} style={{ padding: 12, borderRadius: 12, background: 'var(--sk-public-wash,#F7F8FC)', border: '1px solid var(--sk-public-line,#e0e3d8)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                    <strong style={{ fontSize: 13.5, color: 'var(--sk-public-ink,#20251d)' }}>
                      Module {m.position}: {m.title} ({m.lectures.length} lectures)
                    </strong>
                    {controls("module",m.id,index,modules.length,!m.lectures.length)}
                    <button
                      type="button"
                      onClick={() => {
                        if (editingModId === m.id) setEditingModId(null)
                        else {
                          setEditingModId(m.id)
                          setEditModTitle(m.title)
                        }
                      }}
                      style={{
                        padding: '3px 9px',
                        borderRadius: 6,
                        border: '1px solid var(--sk-public-strong-line,#c5cbb9)',
                        background: '#ffffff',
                        color: 'var(--sk-public-ink,#20251d)',
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {editingModId === m.id ? 'Close' : '✏️ Rename Module'}
                    </button>
                  </div>

                  {editingModId === m.id ? (
                    <form onSubmit={(e) => void handleSaveEditModule(e, m.id)} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                      <input
                        value={editModTitle}
                        onChange={(e) => setEditModTitle(e.target.value)}
                        required
                        style={{ ...inputStyle, flex: 1 }}
                      />
                      <button
                        type="submit"
                        style={{ padding: '6px 12px', borderRadius: 8, background: 'var(--sk-public-brand,#454e32)', color: '#ffffff', border: 'none', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                      >
                        Save
                      </button>
                    </form>
                  ) : null}

                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
                    {m.lectures.map((lec,lecIndex) => {
                      const isEditing = editingLecId === lec.id
                      return (
                        <li
                          key={lec.id}
                          style={{
                            padding: '10px 12px',
                            borderRadius: 8,
                            background: '#ffffff',
                            border: '1px solid var(--sk-public-line,#e0e3d8)',
                            display: 'grid',
                            gap: 8,
                            fontSize: 12.5,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <div>
                              <strong>{m.position}.{lec.position} {lec.title}</strong>{' '}
                              <span style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 11.5 }}>({lec.nodeType})</span>
                              {controls("lecture",lec.id,lecIndex,m.lectures.length)}
                              {lec.referenceUrl ? (
                                <div style={{ fontSize: 11.5, color: 'var(--skylent-royal)', fontWeight: 600, marginTop: 2 }}>
                                  {lec.referenceUrl.startsWith('/api/')?'Recording uploaded':lec.referenceUrl}
                                </div>
                              ) : null}
                              {lec.materials && lec.materials.length > 0 ? (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                                  {lec.materials.map((mat) => (
                                    <span
                                      key={mat.id}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 5,
                                        padding: '2px 8px',
                                        borderRadius: 6,
                                        background: 'var(--sk-public-tint,#eef0e7)',
                                        border: '1px solid var(--sk-public-strong-line,#c5cbb9)',
                                        color: 'var(--sk-public-brand,#454e32)',
                                        fontSize: 11,
                                        fontWeight: 700,
                                      }}
                                    >
                                      <a href={`/api/v1/lms/materials/${mat.id}?download=1`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--sk-public-brand,#454e32)', textDecoration: 'none' }}>
                                        {mat.fileName} ({Math.max(1, Math.round(mat.byteSize / 1024))} KB)
                                      </a>
                                      {currentCourse?.id ? (
                                        <button
                                          type="button"
                                          onClick={() => void handleDeleteMaterial(currentCourse.id!, mat.id, mat.fileName)}
                                          style={{ border: 'none', background: 'transparent', color: '#b91c1c', fontWeight: 800, cursor: 'pointer', padding: 0 }}
                                        >
                                          ×
                                        </button>
                                      ) : null}
                                    </span>
                                  ))}
                                </div>
                              ) : null}
                            </div>

                            {currentCourse?.id ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEditing) setEditingLecId(null)
                                    else {
                                      setEditingLecId(lec.id)
                                      setEditLecTitle(lec.title)
                                      setEditLecType(lec.nodeType)
                                      setEditLecSummary(lec.summary ?? '')
                                      setEditLecUrl(lec.referenceUrl ?? '')
                                      setEditDue(lec.dueAt?new Date(Date.parse(lec.dueAt)-new Date(lec.dueAt).getTimezoneOffset()*60000).toISOString().slice(0,16):'')
                                    }
                                  }}
                                  style={{
                                    padding: '4px 9px',
                                    borderRadius: 6,
                                    border: '1px solid var(--sk-public-strong-line,#c5cbb9)',
                                    background: '#ffffff',
                                    color: 'var(--sk-public-ink,#20251d)',
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {isEditing ? 'Close' : 'Edit'}
                                </button>
                                {storage && <label
                                  style={{
                                    padding: '4px 10px',
                                    borderRadius: 6,
                                    border: '1px solid var(--sk-public-brand,#454e32)',
                                    background: 'var(--sk-public-brand,#454e32)',
                                    color: '#ffffff',
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Attach file
                                  <input
                                    type="file"
                                    accept=".mp4,.webm,.mov,.pdf,.ppt,.pptx,.doc,.docx,.csv,.xlsx,.zip,.txt,.md,.png,.jpg,.webp"
                                    style={{ display: 'none' }}
                                    onChange={(e) => void handleAttachFile(currentCourse.id!, lec.id, e.target.files?.[0] ?? null)}
                                  />
                                </label>}
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteLecture(lec.id, lec.title)}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: 6,
                                    border: '1px solid #fecaca',
                                    background: '#ffffff',
                                    color: '#b91c1c',
                                    fontSize: 11,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Remove
                                </button>
                              </div>
                            ) : null}
                          </div>

                          {isEditing ? (
                            <form
                              onSubmit={(e) => void handleSaveEditLecture(e, lec.id)}
                              style={{
                                marginTop: 6,
                                paddingTop: 10,
                                borderTop: '1px solid var(--sk-public-line,#e0e3d8)',
                                display: 'grid',
                                gap: 8,
                              }}
                            >
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 8 }}>
                                <input
                                  value={editLecTitle}
                                  onChange={(e) => setEditLecTitle(e.target.value)}
                                  placeholder="Lecture title"
                                  required
                                  style={inputStyle}
                                />
                                <select
                                  value={editLecType}
                                  onChange={(e) => setEditLecType(e.target.value)}
                                  style={inputStyle}
                                >
                                  <option value="NOTES">NOTES</option>
                                  <option value="VIDEO">VIDEO</option>

                                  <option value="ASSIGNMENT">ASSIGNMENT</option>

                                </select>
                              </div>
                              {editLecType==="ASSIGNMENT"&&<label>Due date<input type="datetime-local" style={inputStyle} value={editDue} onChange={e=>setEditDue(e.target.value)}/></label>}
                              <textarea
                                rows={3}
                                value={editLecSummary}
                                onChange={(e) => setEditLecSummary(e.target.value)}
                                placeholder="Written lesson notes / summary / instructions"
                                style={inputStyle}
                              />
                              <input
                                type="url"
                                value={editLecUrl}
                                onChange={(e) => setEditLecUrl(e.target.value)}
                                placeholder="Video / YouTube / MP4 URL (optional, https://...)"
                                style={inputStyle}
                              />
                              <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                  type="submit"
                                  style={{ padding: '6px 14px', borderRadius: 8, background: 'var(--sk-public-brand,#454e32)', color: '#ffffff', border: 'none', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                                >
                                  Save Lecture Changes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingLecId(null)}
                                  style={{ padding: '6px 12px', borderRadius: 8, background: 'var(--sk-public-subtle,#f1f2ec)', color: 'var(--sk-public-ink,#20251d)', border: '1px solid var(--sk-public-strong-line,#c5cbb9)', fontSize: 12, cursor: 'pointer' }}
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>}
      </div>
    </div>
  )
}

function CurriculumTeachingPath({ summary }: { summary: FacultyDashboard['curriculumSummary'] }) {
  if (summary.length === 0) {
    return (
      <div id="faculty-curriculum" style={canvasSectionStyle}>
        <p style={{ color: C.slate, fontSize: 14, margin: 0, lineHeight: 1.6 }}>
          No teaching path is assigned yet. Curriculum steps appear here when a programme or course is linked to your account.
        </p>
      </div>
    )
  }

  const curriculum = summary.map((node, index) => ({
    id: `step-${index}`,
    label: node.label,
    detail: node.detail,
    status: (node.status === 'complete' || node.status === 'current' || node.status === 'upcoming'
      ? node.status
      : 'upcoming') as 'complete' | 'current' | 'upcoming',
  }))

  return (
    <div id="faculty-curriculum" style={canvasSectionStyle}>
      <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--sk-public-brand,#454e32)', display: 'block', marginBottom: 10 }}>
        MODULE TEACHING PATHWAY
      </span>
      <div className="faculty-path-timeline">
        {curriculum.map((node, i) => {
          const isCurrent = node.status === 'current'
          const isComplete = node.status === 'complete'
          const isLast = i === curriculum.length - 1
          return (
            <div key={node.id} className="faculty-path-step" style={{ display: 'flex', gap: 16, minHeight: isLast ? 'auto' : 46 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 20, flexShrink: 0 }}>
                <div style={{
                  width: isCurrent ? 12 : 8,
                  height: isCurrent ? 12 : 8,
                  borderRadius: '50%',
                  background: isCurrent ? 'var(--sk-public-brand,#454e32)' : isComplete ? 'var(--sk-public-brand,#454e32)' : 'var(--sk-public-strong-line,#c5cbb9)',
                  flexShrink: 0,
                  marginTop: 4,
                }} />
                {!isLast && (
                  <div style={{
                    width: 1, flex: 1, minHeight: 24,
                    background: 'var(--sk-public-line,#e0e3d8)',
                    marginTop: 4,
                  }} />
                )}
              </div>
              <div style={{ paddingBottom: isLast ? 0 : 14, minWidth: 0 }}>
                <div style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: 'var(--sk-public-ink,#20251d)',
                }}>
                  {node.label}
                </div>
                <div style={{
                  fontSize: 12.5,
                  color: 'var(--sk-public-muted,#5a6253)',
                  marginTop: 2,
                }}>
                  {node.detail}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function AssignmentReview({ submissions, onReload }: {
  submissions: FacultySubmission[]
  onReload: () => void
}) {
  const drawer = useRef<HTMLDialogElement>(null)
  const reviewSequence = useRef(0)
  const [detail, setDetail] = useState<FacultySubmissionDetail | null>(null)
  const [feedback, setFeedback] = useState("")
  const [score, setScore] = useState("")
  const [gradeDecision, setGradeDecision] = useState<"approved" | "changes">("approved")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  async function openSubmission(id: string) {
    const seq = ++reviewSequence.current
    setError("")
    setNotice("")
    setDetail(null)
    setScore("")
    setGradeDecision("approved")
    setFeedback("")
    drawer.current?.showModal()
    try {
      const work = await fetchFacultySubmissionDetail(id)
      if (seq !== reviewSequence.current) return
      if (work.id !== id || work.status !== "submitted") {
        setError("This submission has changed. Close the drawer and refresh the queue.")
        return
      }
      setDetail(work)
    } catch {
      if (seq === reviewSequence.current) setError("Couldn’t open this submission. Close the drawer and try again.")
    }
  }

  async function send(decision?: "Approved" | "Changes requested") {
    if (saving || !detail?.submittedAt) return
    const grade = Number(score)
    if (!decision && (!score.trim() || !Number.isInteger(grade) || grade < 0 || grade > 100)) {
      setError("Enter a whole-number score from 0 to 100.")
      return
    }
    const seq = reviewSequence.current
    const common = { feedback: feedback.trim() || undefined, submittedAt: detail.submittedAt }
    setSaving(true)
    setError("")
    try {
      await gradeFacultySubmission(detail.id, decision ? { ...common, decision } : { ...common, grade, decision: gradeDecision })
      if (seq !== reviewSequence.current) return
      drawer.current?.close()
      setNotice(decision ? decision + " · Feedback sent." : "Grade and feedback saved.")
      onReload()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t send feedback. Try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="folio-panel feedback-list">
      <span className="folio-kicker">{submissions.length} pending</span>
      <h2>PR &amp; assignment <em>reviews</em></h2>
      {notice && <p role="status">{notice}</p>}
      {!submissions.length && <p>New submissions will appear here for review.</p>}
      {submissions.map(row => (
        <div className="folio-row" key={row.id}>
          <div>
            <strong>{row.studentName}</strong>
            <p>{row.lessonTitle}{row.courseTitle && " · " + row.courseTitle}</p>
            {row.pullRequest && <code>GitHub PR #{row.pullRequest.number} · </code>}
            {row.submittedAt && <time>{sessionTime(row.submittedAt)}</time>}
          </div>
          <button className="folio-link" onClick={() => void openSubmission(row.id)}>Review &amp; Grade</button>
        </div>
      ))}
      <dialog ref={drawer} className="material-drawer feedback-drawer" aria-labelledby="review-title"
        onCancel={e => { if (saving) e.preventDefault() }}
        onClose={() => { reviewSequence.current += 1; setDetail(null) }}>
        <div className="drawer-bar">
          <h2 id="review-title">Mentor <em>feedback</em></h2>
          <button className="folio-link" type="button" disabled={saving} onClick={() => drawer.current?.close()}>Close</button>
        </div>
        {!detail && !error && <p role="status">Opening submission…</p>}
        {detail && (
          <form onSubmit={e => { e.preventDefault(); void send() }}>
            <span className="folio-kicker">{detail.student.name}</span>
            <strong>{detail.lesson.title}</strong>
            {detail.pullRequest && <a className="pr-link" href={detail.pullRequest.url} target="_blank" rel="noopener noreferrer">
              Open GitHub PR #{detail.pullRequest.number} ↗
            </a>}
            {detail.submittedReason&&detail.submittedAt&&<p>SkyLab · {detail.submittedReason} · <time dateTime={detail.submittedAt}>{new Date(detail.submittedAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</time></p>}
            {detail.responseText && <pre>{detail.responseText}</pre>}
            {detail.attachments.map(file => <p key={file.id}>Attachment · {file.fileName}</p>)}
            <label>Feedback
              <textarea rows={5} value={feedback} maxLength={9900} onChange={e => setFeedback(e.target.value)}
                placeholder="Explain what worked and what to try next." />
            </label>
            <div className="feedback-presets" role="group" aria-label="Feedback suggestions">
              {[
                ["Add evidence","Attach the query output or a test result that supports your conclusion."],
                ["Explain the change","Explain what changed and how you verified the result."],
                ["Test edge cases","Add a test for missing values and explain how the result changes."],
              ].map(([label,note]) => <button key={label} type="button" onClick={() => setFeedback(old =>
                old.includes(note) ? old : [old,note].filter(Boolean).join(" ").slice(0,9900))}>{label}</button>)}
            </div>
            <div className="review-actions">
              <button type="button" className="folio-button" disabled={saving || !detail.submittedAt} onClick={() => void send("Approved")}>Approve</button>
              <button type="button" className="folio-link" disabled={saving || !detail.submittedAt} onClick={() => void send("Changes requested")}>Request changes</button>
            </div>
            <small>Both actions send your feedback without a score.</small>
            <label>Decision for scored work
              <select value={gradeDecision} onChange={e => setGradeDecision(e.target.value === "changes" ? "changes" : "approved")}>
                <option value="approved">Approved</option>
                <option value="changes">Changes requested</option>
              </select>
            </label>
            <label>Score (0–100)
              <input type="number" min={0} max={100} required value={score} onChange={e => setScore(e.target.value)} />
            </label>
            <button className="folio-button" disabled={saving || !detail.submittedAt}>Send grade and feedback</button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </section>
  )
}

type FacultyProgress = {
  learnerName: string
  courseTitle: string
  completionPercent: number
  completedCount: number
  totalLessons: number
  lastActivity: string | null
}

function LearnerProgress({ dashboard }: { dashboard: FacultyDashboard }) {
  const [course, setCourse] = useState("")
  const { data, ...request } = useWorkspace<FacultyProgress[]>(
    "/faculty/progress" + (course ? "?courseSlug=" + encodeURIComponent(course) : ""),
  )
  return (
    <section className="folio-panel">
      <span className="folio-kicker">Assigned courses</span>
      <h2>Learner progress</h2>
      {!dashboard.courses.length ? <p>No courses are assigned to you yet.</p> : (
        <>
          <div className="report-filters">
            <label>Course
              <select value={course} onChange={event => setCourse(event.target.value)}>
                <option value="">All assigned courses</option>
                {dashboard.courses.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
              </select>
            </label>
          </div>
          {!data ? <Waiting {...request} /> : (
            <ProgressTable
              title="Learner progress"
              headings={["Learner Name", "Course", "Completion %", "Lessons Completed", "Last Activity"]}
              empty={course ? "No learners are enrolled in this course." : "No learners are enrolled in your assigned courses."}
              rows={data.map(row => [
                row.learnerName, row.courseTitle, row.completionPercent + "%",
                row.completedCount + " / " + row.totalLessons,
                row.lastActivity ? <time dateTime={row.lastActivity}>{new Date(row.lastActivity).toLocaleString("en-IN", {
                  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
                })}</time> : "No activity yet",
              ])}
            />
          )}
        </>
      )}
    </section>
  )
}

function ClassesRail({
  programs,
  courses,
  catalogPeek,
}: {
  programs: FacultyDashboard['programs']
  courses: FacultyDashboard['courses']
  catalogPeek: boolean
}) {
  return (
    <div style={{ ...canvasSectionStyle, marginTop: 20 }}>
      <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, letterSpacing: '0.08em', display: 'block', marginBottom: 10 }}>
        {catalogPeek ? 'CATALOG PROGRAMS & COURSES' : 'ASSIGNED PROGRAMS & COURSES'}
      </span>
      <div style={{ display: 'grid', gap: 10 }}>
        {programs.map((p) => (
          <div key={p.slug} style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: 'var(--sk-public-wash,#F7F8FC)',
            border: '1px solid var(--sk-public-line,#e0e3d8)',
          }}>
            <div style={{ color: 'var(--sk-public-ink,#20251d)', fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{p.name}</div>
            <div style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 12 }}>{p.duration} · {p.format}</div>
          </div>
        ))}
        {courses.map((course) => (
          <div key={course.slug} style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--sk-public-wash,#F7F8FC)', border: '1px solid var(--sk-public-strong-line,#c5cbb9)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 10.5, fontFamily: 'var(--font-mono)', fontWeight: 700 }}>LMS COURSE</span>
              <Link to={`/learn/${course.slug}`} style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--sk-public-brand,#454e32)', textDecoration: 'none' }}>
                Open Player →
              </Link>
            </div>
            <div style={{ color: 'var(--sk-public-ink,#20251d)', fontSize: 14.5, fontWeight: 700, marginTop: 2 }}>{course.title}</div>
            <div style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 12, marginTop: 2 }}>{course.moduleCount} modules · {course.lessonCount} lessons</div>
          </div>
        ))}
        {programs.length === 0 && courses.length === 0 && (
          <p style={{ color: C.slate, fontSize: 13, margin: 0 }}>No programmes or courses are assigned to your account yet.</p>
        )}
      </div>
    </div>
  )
}

function FacultyDoubtQueue({
  doubts,
  onResolve,
  resolvingId,
  status,
}: {
  doubts: FacultyDoubtItem[]
  onResolve: (id: string, note?: string) =>void
  resolvingId: string | null
  status: 'loading' | 'ready' | 'error'
}) {
  const [notes, setNotes] = useState<Record<string, string>>({})
  const openDoubts = doubts.filter((d) =>d.status === 'open')
  return (
    <div id="faculty-doubts" style={canvasSectionStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <div>
          <div style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            FACULTY DOUBT QUEUE
          </div>
          <h2 style={{ color: 'var(--sk-public-ink,#20251d)', fontSize: 18, margin: '4px 0 0', fontFamily: 'var(--font-display)' }}>
            Faculty review requests{status === 'ready' ? ` · ${openDoubts.length} open` : ''}
          </h2>
        </div>
      </div>
      {status === 'loading' ? <p role="status">Checking faculty review requests…</p> : status === 'error' ? <p role="status">Request availability could not be confirmed. Retry the queue before resolving a request.</p> : openDoubts.length === 0 ? (
        <p style={{ color: C.slate, fontSize: 14, margin: 0 }}>
          No open learner doubts in the faculty review queue right now.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
          {openDoubts.map((item) => (
            <li
              key={item.id}
              style={{
                padding: '14px 16px',
                borderRadius: 12,
                background: 'var(--sk-public-wash,#F7F8FC)',
                border: '1px solid var(--sk-public-line,#e0e3d8)',
                display: 'grid',
                gap: 10,
              }}
            >
              <div>
                <strong style={{ color: 'var(--sk-public-ink,#20251d)', fontSize: 14 }}>{item.learnerName}</strong>
                <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 12, fontWeight: 700, marginLeft: 8 }}>
                  {item.courseSlug} · {item.lessonTitle} · Aim to reply within {item.slaMinutes} minutes
                </span>
                <p style={{ color: 'var(--sk-public-ink,#20251d)', fontSize: 13.5, margin: '6px 0 0' }}>{item.question}</p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  value={notes[item.id] ?? ''}
                  onChange={(e) =>setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  placeholder="Write faculty resolution note (sent directly to learner notifications)…"
                  style={{ ...inputStyle, flex: 1, minWidth: 220 }}
                />
                <button
                  type="button"
                  onClick={() =>onResolve(item.id, notes[item.id])}
                  disabled={resolvingId !== null}
                  style={{
                    background: 'var(--sk-public-brand,#454e32)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '9px 16px',
                    borderRadius: 10,
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {resolvingId === item.id ? 'Resolving…' : 'Mark Resolved'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function DashboardFacultyPage() {
  const { user } = useAuth()
  return <FacultyWorkspace key={user?.id ?? 'anonymous'} />
}

function FacultyWorkspace() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [activeNav, setActiveNav] = useState('overview')
  const [dashboard, setDashboard] = useState<FacultyDashboard | null>(null)
  const [doubts, setDoubts] = useState<FacultyDoubtItem[]>([])
  const [resolvingDoubtId, setResolvingDoubtId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [doubtError, setDoubtError] = useState<string | null>(null)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [doubtStatus, setDoubtStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const dashboardSequence = useRef(0)
  const doubtSequence = useRef(0)
  const resolvingDoubt = useRef(false)

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  function refreshDoubts() {
    if (!ready || !user || resolvingDoubt.current) return
    const request = ++doubtSequence.current
    void fetchFacultyDoubts().then(rows => {
      if (request !== doubtSequence.current) return
      setDoubts(rows)
      setDoubtStatus('ready')
      setDoubtError(null)
    }).catch(() => {
      if (request !== doubtSequence.current) return
      setDoubtStatus('error')
      setDoubtError('Unable to load faculty requests. Retry.')
    })
  }

  function reloadAll() {
    if (!ready || !user) return
    const request = ++dashboardSequence.current
    setDashboardLoading(true)
    setLoadError(null)
    if (!resolvingDoubt.current) {
      setDoubtStatus('loading')
      refreshDoubts()
    }
    void fetchFacultyDashboard()
      .then(data => {
        if (request !== dashboardSequence.current) return
        setDashboard(data)
      })
      .catch((err: unknown) => {
        if (request !== dashboardSequence.current) return
        setDashboard(null)
        setLoadError(err instanceof Error ? err.message : "Unable to load this workspace. Try again.")
      }).finally(() => {
        if (request === dashboardSequence.current) setDashboardLoading(false)
      })
  }

  useEffect(() => {
    if (!ready || !user) return
    reloadAll()
    const timer = window.setInterval(refreshDoubts, 30_000)
    return () => {
      window.clearInterval(timer)
      dashboardSequence.current += 1
      doubtSequence.current += 1
    }
  }, [ready, user])

  const drawer=useRef<HTMLDialogElement>(null)
  if (!ready || !user) return null

  const programs = dashboard?.programs ?? []
  const courses = dashboard?.courses ?? []
  // Keep the test accounts out of the active inbox without changing submissions or grading.
  const inbox = dashboard?.submissions ?? []
  const submissions = inbox.filter(row => !/^LMS\s+(mixed-resume|attachment|program|a)$/i.test(row.studentName.trim()))
  const hidden = inbox.length - submissions.length
  const curriculumSummary = dashboard?.curriculumSummary ?? []
  const teachingScopeAvailable = dashboard?.teachingScopeAvailable === true
  const catalogPeek = teachingScopeAvailable && (programs.length >0 || courses.length >0)


  async function handleResolveDoubt(id: string, customNote?: string) {
    if (resolvingDoubt.current || doubtStatus !== 'ready') return
    resolvingDoubt.current = true
    doubtSequence.current += 1
    setResolvingDoubtId(id)
    setDoubtError(null)
    try {
      const updated = await resolveFacultyDoubt(id, customNote?.trim() || 'Reviewed by faculty')
      setDoubts((prev) =>prev.map((d) => (d.id === id ? updated : d)))
    } catch (error) {
      setDoubtError(error instanceof Error ? error.message : 'Unable to resolve request. Try again.')
    } finally {
      resolvingDoubt.current = false
      setResolvingDoubtId(null)
    }
  }

  return (
    <AuthDashboardShell
      themeId="data-analytics"
      workspaceLabel="Teaching"
      roleLabel="Faculty"
      header={<header style={{ textAlign: "right", marginBottom: 12 }}>
        <Link className="folio-link" to="/account/password">Account &amp; Password</Link>
      </header>}
      navItems={NAV_ITEMS}
      bottomNavItems={NAV_ITEMS.filter(n => ['overview', 'classes', 'curriculum', 'assignments', 'assessments'].includes(n.id))}
      activeNav={activeNav}
      onNavChange={setActiveNav}
      renderNavIcon={id => <NavIcon id={id} />}
    >
      <div id="faculty-overview" className="faculty-teaching-workspace" style={{ display: 'grid', gap: 20 }}>
        {doubtError ? <p role="alert" className="os-error">{doubtError} <button type="button" onClick={reloadAll}>Retry</button></p> : null}
        {dashboardLoading && !dashboard && !loadError && <WorkspaceSkeleton />}
        {loadError ? <div role="alert" style={canvasSectionStyle}><h2>Teaching workspace could not be confirmed</h2><p>{loadError}</p><button type="button" className="os-btn os-btn-primary" onClick={reloadAll}>Try again</button></div> : null}
        {dashboard && <dialog className="material-drawer" aria-label="Upload session material" ref={drawer}>
          <div className="drawer-bar"><span className="folio-kicker">Mentor Studio / Materials</span>
            <button type="button" className="folio-link" onClick={()=>drawer.current?.close()}>Close ×</button>
          </div>
          <FacultyLectureAuthoringStudio storage={dashboard.fileStorageReady} courses={courses} onReload={reloadAll}/>
        </dialog>}
        {activeNav === 'overview' && dashboard && !loadError ? (
          <>
            <MentorStudio pending={Math.max(0, dashboard.pendingReviewCount - hidden)} select={setActiveNav} upload={()=>drawer.current?.showModal()}/>
            <div id="faculty-assignments"><AssignmentReview submissions={submissions} onReload={reloadAll}/></div>
          </>
        ) : null}

        {activeNav==='cohorts'&&<Cohorts role="faculty"/>}
        {activeNav === 'classes' && dashboard && !loadError ? (
          <ClassesRail programs={programs} courses={courses} catalogPeek={catalogPeek} />
        ) : null}

        {activeNav === 'curriculum' && dashboard && !loadError ? (
          <div style={{ display: 'grid', gap: 20 }}>
            <Masthead label="Mentor Studio" title="Session" accent="materials">
              <button className="folio-button" onClick={()=>drawer.current?.showModal()}>Upload material →</button>
            </Masthead>
            <FacultyLectureAuthoringStudio storage={dashboard.fileStorageReady} courses={courses} onReload={reloadAll} library/>
            <CurriculumTeachingPath summary={curriculumSummary} />
          </div>
        ) : null}

        {activeNav === 'assignments' && dashboard && !loadError ? (
          <AssignmentReview submissions={submissions} onReload={reloadAll} />
        ) : null}

        {activeNav === 'assessments' ? (
          <FacultyDoubtQueue doubts={doubts} onResolve={(id, note) =>void handleResolveDoubt(id, note)} resolvingId={resolvingDoubtId} status={doubtStatus} />
        ) : null}

        {activeNav === 'learners' && dashboard && !loadError ? (
          <LearnerProgress dashboard={dashboard} />
        ) : null}

        {activeNav === 'settings' ? (
          <div id="faculty-settings" style={canvasSectionStyle}>
            <span style={{ color: 'var(--sk-public-brand,#454e32)', fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, letterSpacing: '0.08em', display: 'block', marginBottom: 8 }}>
              REVIEW GUIDE
            </span>
            <h3 style={{ margin: '0 0 10px', fontSize: 18, color: 'var(--sk-public-ink,#20251d)' }}>How to review student work</h3>
            <p style={{ color: 'var(--sk-public-muted,#5a6253)', fontSize: 13.5, margin: '0 0 14px', lineHeight: 1.6 }}>
              Reference rubric for capstone and written case reviews. Apply the actual assessment criteria published for the submission:
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
              {reviewRubric.map(([k, v]) => (
                <div key={k} style={{ padding: 12, borderRadius: 10, background: 'var(--sk-public-wash,#F7F8FC)', border: '1px solid var(--sk-public-strong-line,#c5cbb9)' }}>
                  <strong style={{ display: 'block', fontSize: 13.5, color: 'var(--sk-public-brand,#454e32)' }}>{k}</strong>
                  <span style={{ fontSize: 12, color: 'var(--sk-public-muted,#5a6253)' }}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </AuthDashboardShell>
  )
}
