import { useState, useEffect, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { C } from "../../tokens"
import { adminFieldStyle, cardStyle } from "./section-styles"
import { createAdminCollege, listAdminColleges, verifyAdminEmployer, assignAdminUserRole, createAdminOrganisation, createAdminEmployer, linkAdminEmployerMember, listAdminEmployerMembers, listAdminEmployers, listAdminEnquiries, listAdminOrganisations, listAdminUsers, removeAdminEmployerMember, resetAdminUserToStudent, type AdminEmployer, type AdminEmployerMember, type AdminEnquiry, type AdminOrganisation, type AdminRole, type AdminUser } from "../../lib/admin-api"

const ASSIGNABLE_ROLES: AdminRole[] = ["student", "faculty", "organisation", "college", "recruiter", "admin", "superadmin"]

export function AdminUsersSection({ currentUserId }: { currentUserId: string }) {
  const [query, setQuery] = useState("")
  const [users, setUsers] = useState<AdminUser[]>([])
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [message, setMessage] = useState<string | null>(null)
  const [organisations, setOrganisations] = useState<AdminOrganisation[]>([])
  const [colleges, setColleges] = useState<AdminOrganisation[]>([])
  const [pendingCollege, setPendingCollege] = useState<Record<string, string>>({})
  const [pendingRole, setPendingRole] = useState<Record<string, AdminRole>>({})
  const [pendingOrg, setPendingOrg] = useState<Record<string, string>>({})

  async function load(nextQuery = query) {
    setStatus("loading")
    setMessage(null)
    try {
      const [userResult, orgResult, collegeResult] = await Promise.all([
        listAdminUsers(nextQuery), listAdminOrganisations(),
        listAdminColleges().catch(() => {
          setMessage("The college directory is unavailable. Reload before assigning a college.")
          return { data: [] }
        }),
      ])
      setColleges(collegeResult.data)
      setPendingRole({})
      setPendingCollege({})
      setPendingOrg({})
      setUsers(userResult.data)
      setOrganisations(orgResult.data)
      setStatus("ready")
    } catch (error) {
      setStatus("error")
      setMessage(error instanceof Error ? error.message : "Users could not be loaded.")
    }
  }

  useEffect(() => { void load("") }, [])

  async function saveRole(user: AdminUser) {
    const role = pendingRole[user.id] ?? user.role
    const organisationId = pendingOrg[user.id] ?? user.organisations[0]?.id
    const collegeId = pendingCollege[user.id] ?? user.collegeId
    setMessage(null)
    try {
      if (role === "organisation" && !organisationId) {
        setMessage("Choose an existing organisation before assigning the organisation role.")
        return
      }
      if (role === "college" && !colleges.some(c => c.id === collegeId)) {
        setMessage("Choose a college first. You can create one in Organisations & Colleges.")
        return
      }
      const updated = await assignAdminUserRole(user.id, role, role === "college" ? collegeId ?? undefined : organisationId)
      setUsers((current) => current.map((row) => (row.id === user.id ? updated.data : row)))
      setMessage(role === "faculty"
        ? "Faculty role assigned. Course teaching scope must be assigned separately in Course studio."
        : "Role updated.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The role could not be changed.")
    }
  }

  async function makeStudent(user: AdminUser) {
    setMessage(null)
    try {
      const updated = await resetAdminUserToStudent(user.id)
      setPendingRole(current => ({ ...current, [user.id]: updated.data.role }))
      setUsers((current) => current.map((row) => (row.id === user.id ? updated.data : row)))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The role could not be changed.")
    }
  }

  return (
    <section id="admin-users" style={cardStyle}>
      <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#4C1D95', textTransform: 'uppercase' }}>
        IDENTITY &amp; ROLE PROVISIONING
      </span>
      <h2 style={{ margin: '2px 0 12px', fontSize: 18, color: '#0A0A0D' }}>Users &amp; Role Management</h2>
      <form
        onSubmit={(event) => { event.preventDefault(); void load(query) }}
        style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}
      >
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name or email"
          aria-label="Search users"
          style={{ ...adminFieldStyle, flex: "1 1 220px", width: 'auto' }}
        />
        <button type="submit" className="os-btn os-btn-primary" style={{ background: '#4C1D95', color: '#ffffff', borderColor: '#4C1D95', fontWeight: 700 }}>Search</button>
      </form>
      {message ? <p className="os-error" role="alert">{message}</p> : null}
      {status === "loading" ? <p style={{ color: C.slate, fontSize: 13 }}>Loading users…</p> : null}
      {status === "error" ? <button type="button" className="os-btn os-btn-ghost" onClick={() => void load(query)}>Try again</button> : null}
      {status === "ready" ? (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: 'grid', gap: 10 }}>
          {users.filter((u: any) => !String(u?.email || "").includes("@example.com") && !String(u?.email || "").startsWith("role-")).map((user) => {
            const self = user.id === currentUserId
            const role = pendingRole[user.id] ?? user.role
            return (
              <li key={user.id} style={{ padding: "14px 16px", borderRadius: 12, background: '#F7F8FC', border: '1px solid #E7E5E4', display: "grid", gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong style={{ color: '#0A0A0D', fontSize: 14.5 }}>{user.displayName}</strong>
                    <div style={{ color: '#52525B', fontSize: 12.5 }}>{user.email}</div>
                    <div style={{ color: '#64748b', fontSize: 11, fontFamily: 'var(--font-mono)', wordBreak: 'break-all' }}>UUID: {user.id}</div>
                  </div>
                  <span style={{ padding: '3px 10px', borderRadius: 999, background: '#f5f3ff', border: '1px solid #ddd6fe', color: '#4C1D95', fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase' }}>
                    {user.role}
                  </span>
                </div>
                {self ? (
                  <span style={{ color: C.slate, fontSize: 12 }}>Your own role cannot be changed here.</span>
                ) : (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <select
                      aria-label={`Role for ${user.displayName}`}
                      value={role}
                      onChange={(event) => setPendingRole((current) => ({ ...current, [user.id]: event.target.value as AdminRole }))}
                      style={{ ...adminFieldStyle, width: 'auto' }}
                    >
                      {ASSIGNABLE_ROLES.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                    {role === "college" && (
                      <select aria-label={`College for ${user.displayName}`} value={pendingCollege[user.id] ?? user.collegeId ?? ""}
                        onChange={event => setPendingCollege(current => ({ ...current, [user.id]: event.target.value }))}
                        style={{ ...adminFieldStyle, width: "auto" }}>
                        <option value="">Choose college</option>
                        {colleges.map(college => <option key={college.id} value={college.id}>{college.name}</option>)}
                      </select>
                    )}
                    {role === "organisation" ? (
                      <select
                        aria-label={`Organisation for ${user.displayName}`}
                        value={pendingOrg[user.id] ?? user.organisations[0]?.id ?? ""}
                        onChange={(event) => setPendingOrg((current) => ({ ...current, [user.id]: event.target.value }))}
                        style={{ ...adminFieldStyle, width: 'auto' }}
                      >
                        <option value="">Choose organisation</option>
                        {organisations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
                      </select>
                    ) : null}
                    <button type="button" className="os-btn os-btn-primary" style={{ background: '#4C1D95', color: '#ffffff', borderColor: '#4C1D95' }} onClick={() => void saveRole(user)}>Save role</button>
                    {user.role !== "student" ? (
                      <button type="button" className="os-btn os-btn-ghost" onClick={() => void makeStudent(user)}>Set to student</button>
                    ) : null}
                  </div>
                )}
              </li>
            )
          })}
          {users.length === 0 ? <li style={{ color: C.slate, fontSize: 13 }}>No users match that search.</li> : null}
        </ul>
      ) : null}
    </section>
  )
}

export function AdminOrganisationsSection() {
  return <section id="admin-orgs" style={cardStyle}>
    <InstitutionList college={false} />
    <InstitutionList college />
  </section>
}

function InstitutionList({ college }: { college: boolean }) {
  const label = college ? "College" : "Organisation"
  const [rows, setRows] = useState<AdminOrganisation[]>([])
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [name, setName] = useState("")
  const [slug, setSlug] = useState("")
  const [message, setMessage] = useState<string | null>(null)

  async function load() {
    setStatus("loading")
    try {
      const result = await (college ? listAdminColleges() : listAdminOrganisations())
      setRows(result.data)
      setStatus("ready")
    } catch (error) {
      setStatus("error")
      setMessage(error instanceof Error ? error.message : label + "s could not be loaded.")
    }
  }

  useEffect(() => { void load() }, [])

  async function create(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    try {
      const created = await (college ? createAdminCollege : createAdminOrganisation)(name.trim(), slug.trim())
      setRows((current) => [...current, created.data].sort((a, b) => a.name.localeCompare(b.name)))
      setName("")
      setSlug("")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : label + " could not be created.")
    }
  }

  return (
    <div style={{ marginBottom: 24 }}>
      <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#4C1D95', textTransform: 'uppercase' }}>
        MULTI-TENANT B2B &amp; CAMPUS ISOLATION
      </span>
      <h2 style={{ margin: '2px 0 12px', fontSize: 18, color: '#0A0A0D' }}>{label}s</h2>
      {message ? <p className="os-error" role="alert">{message}</p> : null}
      {status === "loading" ? <p style={{ color: C.slate, fontSize: 13 }}>Loading {label.toLowerCase()}s…</p> : null}
      {status === "error" ? <button type="button" className="os-btn os-btn-ghost" onClick={() => void load()}>Try again</button> : null}
      {status === "ready" ? (
        <ul style={{ listStyle: "none", margin: "0 0 16px", padding: 0, display: 'grid', gap: 8 }}>
          {rows.map((org) => (
            <li key={org.id} style={{ padding: "12px 14px", borderRadius: 10, background: '#F7F8FC', border: '1px solid #E7E5E4', color: C.ink, fontSize: 14 }}>
              <strong>{org.name}</strong>
              <span style={{ color: C.slate }}> · {org.slug} · {org.memberCount} {org.memberCount === 1 ? "member" : "members"}</span>
            </li>
          ))}
          {rows.length === 0 ? <li style={{ color: C.slate, fontSize: 13 }}>No {label.toLowerCase()}s yet.</li> : null}
        </ul>
      ) : null}
      <form onSubmit={(event) => void create(event)} style={{ display: "grid", gap: 10, maxWidth: 480 }}>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder={label+" name"} aria-label={label+" name"} required style={adminFieldStyle} />
        <input value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="slug" aria-label={label+" slug"} required style={adminFieldStyle} />
        <button type="submit" className="os-btn os-btn-primary" style={{ justifySelf: "start", background: '#4C1D95', color: '#ffffff', borderColor: '#4C1D95' }}>Create {label.toLowerCase()}</button>
      </form>
    </div>
  )
}

export function AdminEnquiriesSection() {
  const [rows, setRows] = useState<AdminEnquiry[]>([])
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [message, setMessage] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setStatus("loading")
    setMessage(null)
    void listAdminEnquiries()
      .then((result) => { if (!cancelled) { setRows(result.data); setStatus("ready") } })
      .catch((error: unknown) => {
        if (!cancelled) {
          setStatus("error")
          setMessage(error instanceof Error ? error.message : "Enquiries could not be loaded.")
        }
      })
    return () => { cancelled = true }
  }, [attempt])

  return (
    <section id="admin-enquiries" style={cardStyle}>
      <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#4C1D95', textTransform: 'uppercase' }}>
        INBOUND ADMISSIONS &amp; INSTITUTIONAL LEADS
      </span>
      <h2 style={{ margin: '2px 0 8px', fontSize: 18, color: '#0A0A0D' }}>Enquiries</h2>
      <p style={{ color: C.slate, fontSize: 12.5, lineHeight: 1.6, marginTop: 0 }}>Read only. All public contact, university pathway, and callback enquiries appear below.</p>
      {message ? <p className="os-error" role="alert">{message}</p> : null}
      {status === "loading" ? <p style={{ color: C.slate, fontSize: 13 }}>Loading enquiries…</p> : null}
      {status === "error" ? <button type="button" className="os-btn os-btn-ghost" onClick={() => setAttempt(value => value + 1)}>Try again</button> : null}
      {status === "ready" && rows.length === 0 ? <p style={{ color: C.slate, fontSize: 13 }}>No enquiries yet.</p> : null}
      {status === "ready" ? (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: 'grid', gap: 10 }}>
          {rows.map((row) => (
            <li key={row.id} style={{ padding: "12px 14px", borderRadius: 10, background: '#F7F8FC', border: '1px solid #E7E5E4' }}>
              <strong style={{ color: C.ink }}>{row.name}</strong>
              <div style={{ color: C.slate, fontSize: 12 }}>{row.kind} · {row.email}{row.programSlug ? ` · ${row.programSlug}` : ""}</div>
              {row.message ? <p style={{ color: C.ink, fontSize: 13, lineHeight: 1.6, margin: "6px 0 0" }}>{row.message}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

export function AdminEmployersSection() {
  const [rows, setRows] = useState<AdminEmployer[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [message, setMessage] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [location, setLocation] = useState('')
  const [employerId, setEmployerId] = useState('')
  const [userId, setUserId] = useState('')
  const [openEmployerId, setOpenEmployerId] = useState<string | null>(null)
  const [members, setMembers] = useState<AdminEmployerMember[]>([])
  const [membersStatus, setMembersStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')

  async function loadMembers(id: string) {
    setOpenEmployerId(id)
    setMembersStatus('loading')
    try {
      const result = await listAdminEmployerMembers(id)
      setMembers(result.data)
      setMembersStatus('ready')
    } catch {
      setMembersStatus('error')
    }
  }

  async function verify(employer: AdminEmployer) {
    if (!window.confirm(`Approve ${employer.name} to publish jobs to learners?`)) return
    try {
      await verifyAdminEmployer(employer.id)
      await load()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Approval failed.")
    }
  }

  async function removeMember(id: string, member: AdminEmployerMember) {
    if (!window.confirm(`Remove ${member.displayName || member.email} from this employer? They lose access to its jobs and shared applications.`)) return
    setMessage(null)
    try {
      await removeAdminEmployerMember(id, member.userId)
      await load()
      await loadMembers(id)
      setMessage('Recruiter removed. They no longer see this employer’s jobs.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The recruiter could not be removed.')
    }
  }

  async function load() {
    setStatus('loading')
    setMessage(null)
    try {
      const result = await listAdminEmployers()
      setRows(result.data)
      setStatus('ready')
    } catch (error) {
      setStatus('error')
      setMessage(error instanceof Error ? error.message : 'Employers could not be loaded.')
    }
  }

  useEffect(() => { void load() }, [])

  async function create(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    try {
      await createAdminEmployer({
        name: name.trim(),
        slug: slug.trim(),
        ...(location.trim() ? { location: location.trim() } : {}),
      })
      setName('')
      setSlug('')
      setLocation('')
      await load()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The employer could not be created.')
    }
  }

  async function linkMember(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    try {
      await linkAdminEmployerMember(employerId, userId.trim())
      setUserId('')
      await load()
      setMessage('Recruiter linked. They can now create jobs for that employer.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The recruiter could not be linked.')
    }
  }

  return (
    <section id="admin-employers" style={cardStyle}>
      <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#4C1D95', textTransform: 'uppercase' }}>
        TALENTBRIDGE HIRING PARTNERS &amp; RECRUITER LINKING
      </span>
      <h2 style={{ margin: '2px 0 8px', fontSize: 18, color: '#0A0A0D' }}>Employers</h2>
      <p style={{ color: C.slate, fontSize: 12.5, lineHeight: 1.6, marginTop: 0 }}>
        Linking a user does not publish jobs. The user needs the recruiter or superadmin role first.
      </p>
      {message ? <p role="status" style={{ color: C.ink, fontSize: 13 }}>{message}</p> : null}
      {status === 'loading' ? <p style={{ color: C.slate, fontSize: 13 }}>Loading employers…</p> : null}
      {status === 'error' ? <button type="button" className="os-btn os-btn-ghost" onClick={() => void load()}>Try again</button> : null}
      {status === 'ready' && rows.length === 0 ? <p style={{ color: C.slate, fontSize: 13 }}>No employers yet.</p> : null}
      {status === 'ready' ? (
        <ul style={{ listStyle: 'none', margin: '0 0 16px', padding: 0, display: 'grid', gap: 10 }}>
          {rows.map((employer) => (
            <li key={employer.id} style={{ padding: '12px 14px', borderRadius: 10, background: '#F7F8FC', border: '1px solid #E7E5E4', color: C.ink, fontSize: 14 }}>
              <strong>{employer.name}</strong>
              <div style={{ color: C.slate, fontSize: 12 }}>{employer.slug} · {employer.memberCount} linked · {employer.jobCount} jobs · {employer.verificationStatus}</div>
              {employer.verificationStatus !== "VERIFIED" && (
                <button type="button" className="os-btn os-btn-ghost" onClick={() => void verify(employer)}>Approve employer</button>
              )}
              <button
                type="button"
                className="os-btn os-btn-ghost"
                aria-expanded={openEmployerId === employer.id}
                onClick={() => (openEmployerId === employer.id ? setOpenEmployerId(null) : void loadMembers(employer.id))}
                style={{ marginTop: 6 }}
              >
                {openEmployerId === employer.id ? 'Hide recruiters' : 'Show recruiters'}
              </button>
              {openEmployerId === employer.id ? (
                <div style={{ marginTop: 8 }}>
                  {membersStatus === 'loading' ? <p style={{ color: C.slate, fontSize: 13 }}>Loading recruiters…</p> : null}
                  {membersStatus === 'error' ? (
                    <p role="alert" style={{ color: C.ink, fontSize: 13 }}>
                      Recruiters could not be loaded.{' '}
                      <button type="button" className="os-btn os-btn-ghost" onClick={() => void loadMembers(employer.id)}>Try again</button>
                    </p>
                  ) : null}
                  {membersStatus === 'ready' && members.length === 0 ? <p style={{ color: C.slate, fontSize: 13 }}>No recruiters linked.</p> : null}
                  {membersStatus === 'ready' && members.length > 0 ? (
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {members.map((member) => (
                        <li key={member.userId} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between', padding: '6px 0', fontSize: 13 }}>
                          <span style={{ minWidth: 0, wordBreak: 'break-word' }}>{member.displayName || member.email} <span style={{ color: C.slate }}>· {member.email}</span></span>
                          <button type="button" className="os-btn os-btn-ghost" onClick={() => void removeMember(employer.id, member)}>Remove</button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
        <form onSubmit={(event) => void create(event)} style={{ display: 'grid', gap: 8 }}>
          <strong style={{ fontSize: 13.5, color: '#0A0A0D' }}>Create Employer Profile</strong>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Employer name" aria-label="Employer name" required minLength={2} style={adminFieldStyle} />
          <input value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="employer-slug" aria-label="Employer slug" required style={adminFieldStyle} />
          <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Location" aria-label="Employer location" style={adminFieldStyle} />
          <button type="submit" className="os-btn os-btn-primary" style={{ justifySelf: 'start', background: '#4C1D95', color: '#ffffff', borderColor: '#4C1D95' }}>Create employer</button>
        </form>
        <form onSubmit={(event) => void linkMember(event)} style={{ display: 'grid', gap: 8 }}>
          <strong style={{ fontSize: 13.5, color: '#0A0A0D' }}>Link Recruiter User to Employer</strong>
          <select aria-label="Employer to link" required value={employerId} onChange={(event) => setEmployerId(event.target.value)} style={adminFieldStyle}>
            <option value="">Choose employer</option>
            {rows.map((employer) => <option key={employer.id} value={employer.id}>{employer.name}</option>)}
          </select>
          <input value={userId} onChange={(event) => setUserId(event.target.value)} placeholder="User id from the Users list" aria-label="User id" required style={adminFieldStyle} />
          <button type="submit" className="os-btn os-btn-ghost" style={{ justifySelf: 'start' }}>Link recruiter</button>
        </form>
      </div>
    </section>
  )
}
