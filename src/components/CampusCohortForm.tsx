import { useState, type FormEvent } from "react"
import { campusRequest } from "../lib/campus-api"
import "../pages/CampusWork.css"

export default function CampusCohortForm({
  collegeId,
  members,
  onSaved,
}: {
  collegeId: string
  members: { id: string; name: string; roles: string[] }[]
  onSaved: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  async function submit(
    event: FormEvent<HTMLFormElement>,
    kind: "members" | "cohorts",
  ) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setBusy(true)
    setNotice("")
    try {
      const body =
        kind === "members"
          ? { collegeId, email: fields.get("email"), role: fields.get("role") }
          : {
              collegeId,
              name: fields.get("name"),
              facultyId: fields.get("facultyId"),
              studentIds: fields.getAll("studentIds"),
            }
      await campusRequest(kind, body)
      form.reset()
      setNotice(
        kind === "members"
          ? "Member added to the roster."
          : "Northwind SQL assigned to the cohort.",
      )
      onSaved()
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not save the change.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="campus-panel">
      <h2>Assign the Northwind SQL case</h2>
      <details>
        <summary>Add an existing account to this college</summary>
        <form onSubmit={(e) => void submit(e, "members")}>
          <label>
            Account email
            <input type="email" name="email" required />
          </label>
          <label>
            Account role
            <select name="role">
              <option value="STUDENT">Learner</option>
              <option value="FACULTY">Faculty</option>
            </select>
          </label>
          <button disabled={busy}>Add member</button>
        </form>
      </details>
      <form onSubmit={(e) => void submit(e, "cohorts")}>
        <label>
          Department and cohort
          <input
            name="name"
            required
            minLength={2}
            maxLength={120}
            placeholder="Commerce · Semester 3"
          />
        </label>
        <label>
          Faculty reviewer
          <select required name="facultyId" defaultValue="">
            <option value="" disabled>
              Select faculty
            </option>
            {members
              .filter((m) => m.roles.includes("FACULTY"))
              .map((m) => (
                <option value={m.id} key={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </label>
        <fieldset>
          <legend>Learners</legend>
          {members.some((m) => m.roles.includes("STUDENT")) ? (
            members
              .filter((m) => m.roles.includes("STUDENT"))
              .map((m) => (
                <label className="campus-choice" key={m.id}>
                  <input type="checkbox" name="studentIds" value={m.id} />
                  {m.name}
                </label>
              ))
          ) : (
            <p>Add learners to the college roster first.</p>
          )}
        </fieldset>
        <button disabled={busy}>Assign SQL case</button>
      </form>
      <p role="status">{notice}</p>
    </section>
  )
}
