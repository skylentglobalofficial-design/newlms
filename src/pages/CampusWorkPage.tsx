import { useState, useEffect, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { PageShell } from "../components/shared"
import { useAuth } from "../context/AuthContext"
import { campusRequest } from "../lib/campus-api"
import "./CampusWork.css"

type Attempt = {
  id: string
  number: number
  sql: string
  reasoning: string
  accuracy: number | null
  interpretation: number | null
  feedback: string | null
  reviewedAt: string | null
}
type Work = {
  id: string
  college: string
  cohort: string
  learner: string | null
  outcome: string
  attempts: Attempt[]
}

export default function CampusWorkPage() {
  const { user } = useAuth()
  const faculty = user?.role === "faculty"
  const [work, setWork] = useState<Work[] | null>(null)
  const [error, setError] = useState("")
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let current = true
    setError("")
    campusRequest<Work[]>("work")
      .then((rows) => {
        if (current) setWork(rows)
      })
      .catch((err) => {
        if (current) setError(err.message)
      })
    return () => {
      current = false
    }
  }, [user?.id, version])
  async function save(event: FormEvent<HTMLFormElement>, w: Work) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError("")
    try {
      if (faculty)
        await campusRequest("attempts/" + w.attempts[0].id + "/review", {
          accuracy: Number(fields.get("accuracy")),
          interpretation: Number(fields.get("interpretation")),
          feedback: fields.get("feedback"),
        })
      else
        await campusRequest("work/" + w.id + "/submit", {
          sql: fields.get("sql"),
          reasoning: fields.get("reasoning"),
          number: (w.attempts[0]?.number ?? 0) + 1,
        })
      setVersion((v) => v + 1)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this attempt.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <PageShell aurora={false}>
      <main className="campus-work">
        <Link to={faculty ? "/dashboard/faculty" : "/dashboard/student"}>
          Back to dashboard
        </Link>
        <h1>Campus SQL assignments</h1>
        {error && (
          <p role="alert">
            {error}{" "}
            <button onClick={() => setVersion((v) => v + 1)}>Reload</button>
          </p>
        )}
        {!work && !error && <p>Loading your assignments…</p>}
        {work?.length === 0 && (
          <p>Your college has not assigned you a SQL case yet.</p>
        )}
        {work?.map((w) => (
          <section className="campus-panel" key={w.id}>
            <p>
              {w.college} · {w.cohort}
            </p>
            <h2>Which category earned the most net revenue?</h2>
            <p>
              {faculty && w.learner ? w.learner + " · " : ""}Status: {w.outcome}
            </p>
            <p>
              Use the Northwind sales data. Account for discounts, returns and
              invalid sales lines. Explain how your result supports your answer.
            </p>
            <Link to="/labs/northwind" target="_blank" rel="noopener">
              Open SQL lab in a new tab
            </Link>
            <p>
              Faculty score SQL accuracy and business interpretation from 0 to 3
              each. A score of 2 or more on each criterion passes.
            </p>
            {w.attempts.map((a) => (
              <article key={a.id}>
                <h3>Attempt {a.number}</h3>
                <pre>{a.sql}</pre>
                <p>{a.reasoning}</p>
                {a.reviewedAt && (
                  <p>
                    <strong>Faculty feedback</strong> · SQL {a.accuracy}/3 ·
                    Interpretation {a.interpretation}/3
                    <br />
                    {a.feedback}
                  </p>
                )}
              </article>
            ))}
            {faculty && w.outcome === "submitted" && (
              <form onSubmit={(e) => void save(e, w)}>
                <label>
                  SQL accuracy (0–3)
                  <input
                    type="number"
                    required
                    name="accuracy"
                    min="0"
                    max="3"
                  />
                </label>
                <label>
                  Interpretation (0–3)
                  <input
                    type="number"
                    required
                    name="interpretation"
                    min="0"
                    max="3"
                  />
                </label>
                <label>
                  Feedback
                  <textarea required name="feedback" maxLength={2000} />
                </label>
                <button disabled={busy}>Save assessment</button>
              </form>
            )}
            {!faculty && ["assigned", "reattempt"].includes(w.outcome) && (
              <form key={w.attempts.length} onSubmit={(e) => void save(e, w)}>
                <label>
                  Your SQL
                  <textarea
                    required
                    name="sql"
                    defaultValue={w.attempts[0]?.sql}
                    maxLength={12000}
                  />
                </label>
                <label>
                  Your reasoning
                  <textarea
                    required
                    name="reasoning"
                    defaultValue={w.attempts[0]?.reasoning}
                    maxLength={2000}
                  />
                </label>
                <button disabled={busy}>Submit attempt</button>
              </form>
            )}
          </section>
        ))}
      </main>
    </PageShell>
  )
}
