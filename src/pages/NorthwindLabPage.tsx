import { CodeEditor } from "@/components/labs/CodeEditor"
import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { AuthDashboardShell } from "../components/AuthDashboardShell"
import { LEARNER_NAV, LEARNER_MOBILE_NAV, LearnerNavIcon } from "../components/learner/learner-nav"
import { useAuth } from "../context/AuthContext"
import { WORKSPACE_LOAD_ERROR, workspaceErrorMessage } from "../lib/http"
import { isSignInError, learnerErrorMessage } from "../components/lms/lms-utils"
import {
  fetchNorthwindLab,
  fetchNorthwindLabWork,
  isGuidedRunResult,
  isSqlRunResult,
  listNorthwindLabWork,
  northwindLabPath,
  runNorthwindLab,
  runNorthwindSql,
  saveNorthwindLabWork,
  type LabGuidedRunResult,
  type LabSqlCell,
  type LabSqlRunResult,
  type LabWorkspace,
  type SavedLabWorkSummary,
} from "../lib/labs-api"
import { northwindProjectPath } from "../lib/projects-api"
import LabSqlChart from "../components/labs/LabSqlChart"
import { ProductSlice, TruthChip } from "../components/skylent/primitives"
import "./LearnWorkspace.css"
import "./LabsWorkspace.css"

function savedWhen(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "Saved"
  const today = new Date()
  if (date.toDateString() === today.toDateString()) return "Today"
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

function lessonReturnTo(lessonKey?: string | null) {
  return lessonKey ? `/learn/data-analytics/${lessonKey}` : "/learn/data-analytics"
}

function formatColumnName(name: string) {
  const cleaned = name.replace(/_/g, " ").trim()
  if (!cleaned) return name
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

function columnIsNumeric(rows: LabSqlCell[][], index: number) {
  return rows.some((row) => typeof row[index] === "number") && rows.every((row) => {
    const value = row[index]
    return value == null || value === "" || typeof value === "number"
  })
}

function formatSqlCell(column: string, value: LabSqlCell) {
  if (value == null || value === "") return ""
  if (typeof value === "number") {
    const formatted = Number.isInteger(value)
      ? value.toLocaleString("en-US")
      : value.toLocaleString("en-US", { maximumFractionDigits: 2 })
    if (/revenue|amount/i.test(column)) return `₹${formatted}`
    return formatted
  }
  return value
}

function DatasetSample({ workspace }: { workspace: LabWorkspace }) {
  const headers = workspace.dataset.columns.map((col) => col.name)
  return (
    <div className="lab-table-wrap lab-preview-table">
      <table className="lab-table">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {workspace.dataset.sampleRows.map((row, index) => (
            <tr key={`${row.order_id ?? index}-${index}`}>
              {headers.map((header) => (
                <td key={header}>{row[header] ?? ""}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function NorthwindLabPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const lessonKey = params.get("lesson")
  const workId = params.get("work")
  const projectSlug = params.get("project")
  const exampleId = params.get("example")
  const mode = params.get("mode") === "sql" ? "sql" : "analysis"
  const [workspace, setWorkspace] = useState<LabWorkspace | null>(null)
  const [saved, setSaved] = useState<SavedLabWorkSummary[]>([])
  const [savedStatus, setSavedStatus] = useState<"loading" | "ready" | "error">("loading")
  const [attempt, setAttempt] = useState(0)
  const [guidedResult, setGuidedResult] = useState<LabGuidedRunResult | null>(null)
  const [sqlResult, setSqlResult] = useState<LabSqlRunResult | null>(null)
  const [query, setQuery] = useState("")
  const [resultView, setResultView] = useState<"table" | "chart">("table")
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "forbidden" | "signin">("loading")
  const [busy, setBusy] = useState<"run" | "save" | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)
  const resultsRef = useRef<HTMLElement | null>(null)

  const operation = workspace?.operations[0]?.id ?? "valid_net_revenue"

  function revealResults() {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({
        block: "nearest",
        behavior: reduceMotion ? "auto" : "smooth",
      })
    })
  }

  useEffect(() => {
    const controller = new AbortController()
    setStatus("loading")
    setSavedStatus("loading")
    setError(null)
    void fetchNorthwindLab(lessonKey, controller.signal)
      .then((nextWorkspace) => {
        if (controller.signal.aborted) return
        setWorkspace(nextWorkspace)
        setStatus("ready")
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        if (isSignInError(err)) {
          setStatus("signin")
          return
        }
        const message = workspaceErrorMessage(err)
        if (/enrol/i.test(message) || /403/.test(message)) {
          setStatus("forbidden")
          setError("Enrol in Data Analytics to practise in this lab.")
          return
        }
        setStatus("error")
        setError(learnerErrorMessage(err))
      })
    return () => controller.abort()
  }, [lessonKey, attempt])

  useEffect(() => {
    if (status !== "ready" || workspace?.preview) return
    const controller = new AbortController()
    void listNorthwindLabWork(controller.signal)
      .then((nextSaved) => {
        setSaved(nextSaved)
        setSavedStatus("ready")
      })
      .catch(() => {
        if (!controller.signal.aborted) setSavedStatus("error")
      })
    return () => controller.abort()
  }, [status, workspace])

  useEffect(() => {
    if (!workspace || workId) return
    const example = workspace.sql.examples.find((item) => item.id === exampleId)
    if (!example) return
    setQuery((current) => current || example.sql)
  }, [workspace, workId, exampleId])

  useEffect(() => {
    if (!workId || status !== "ready" || workspace?.preview) return
    const controller = new AbortController()
    void fetchNorthwindLabWork(workId, controller.signal)
      .then((work) => {
        setSavedNotice(null)
        setError(null)
        if (isSqlRunResult(work.result)) {
          setSqlResult(work.result)
          setQuery(work.query || work.result.query)
          if (!work.result.chart.chartable) setResultView("table")
          revealResults()
          setParams((current) => {
            const next = new URLSearchParams(current)
            next.set("mode", "sql")
            return next
          }, { replace: true })
          return
        }
        if (isGuidedRunResult(work.result)) {
          setGuidedResult(work.result)
          setParams((current) => {
            const next = new URLSearchParams(current)
            next.delete("mode")
            return next
          }, { replace: true })
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setError(learnerErrorMessage(err, "That saved work could not be opened. Try again in a moment."))
      })
    return () => controller.abort()
  }, [workId, status, setParams, workspace?.preview])

  const sqlColumns = workspace?.sql.columns.length ? workspace.sql.columns : workspace?.dataset.columns ?? []

  function setMode(nextMode: "analysis" | "sql") {
    setError(null)
    setSavedNotice(null)
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (nextMode === "sql") next.set("mode", "sql")
      else next.delete("mode")
      return next
    }, { replace: true })
  }

  async function onRunAnalysis() {
    setBusy("run")
    setError(null)
    setSavedNotice(null)
    try {
      const next = await runNorthwindLab({ operation, lessonKey })
      setGuidedResult(next)
    } catch (err) {
      setError(learnerErrorMessage(err, "The analysis could not be run right now. Try again in a moment."))
    } finally {
      setBusy(null)
    }
  }

  async function onRunSql() {
    if (busy) return
    setBusy("run")
    setError(null)
    setSavedNotice(null)
    try {
      const next = await runNorthwindSql({ query, lessonKey })
      setSqlResult(next)
      if (!next.chart.chartable) setResultView("table")
      revealResults()
    } catch (err) {
      setSqlResult(null)
      // The SQL engine's own message (syntax, unknown column) is useful; transport noise is not.
      const message = workspaceErrorMessage(err)
      setError(
        !message || message === WORKSPACE_LOAD_ERROR || /failed to fetch|networkerror|csrf token/i.test(message)
          ? "The query could not be sent. Check your connection and run it again."
          : message,
      )
    } finally {
      setBusy(null)
    }
  }

  async function onSave() {
    setBusy("save")
    setError(null)
    try {
      const work =
        mode === "sql"
          ? await saveNorthwindLabWork({ operation: "sql", query, lessonKey })
          : await saveNorthwindLabWork({ operation, lessonKey })
      if (isSqlRunResult(work.result)) setSqlResult(work.result)
      if (isGuidedRunResult(work.result)) setGuidedResult(work.result)
      setSaved((current) => [work, ...current.filter((row) => row.id !== work.id)].slice(0, 20))
      setSavedStatus((current) => (current === "error" ? current : "ready"))
      setSavedNotice("Saved to your lab work.")
      setParams((current) => {
        const next = new URLSearchParams(current)
        next.set("work", work.id)
        if (mode === "sql") next.set("mode", "sql")
        return next
      }, { replace: true })
    } catch (err) {
      setError(learnerErrorMessage(err, "Your work could not be saved. It is still on screen. Try again."))
    } finally {
      setBusy(null)
    }
  }

  function onEditorKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      void onRunSql()
    }
  }

  if (status === "loading") {
    return (
      <div className="lab-shell">
        <div className="lab-empty">
          <div className="os-state-skeleton" role="status" aria-label="Loading the Retail Sales lab">
            <span className="os-skeleton" style={{ width: "30%" }} />
            <span className="os-skeleton" style={{ height: 28, width: "70%" }} />
            <span className="os-skeleton" />
          </div>
        </div>
      </div>
    )
  }

  if (status === "signin") {
    return (
      <div className="lab-shell">
        <div className="lab-empty">
          <p className="os-eyebrow">Practice lab</p>
          <h1>Sign in to open the lab</h1>
          <p>Your lab work is saved to your account. Sign in to continue where you left off.</p>
          <div className="os-actions">
            <Link className="os-btn os-btn-primary" to="/login" state={{ returnTo: northwindLabPath(lessonKey, workId, mode) }}>
              Sign in
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (status === "forbidden") {
    return (
      <div className="lab-shell">
        <div className="lab-empty">
          <p className="os-eyebrow">Practice lab</p>
          <h1>This lab belongs to Data Analytics</h1>
          <p>{error}</p>
          <div className="os-actions">
            <Link className="os-btn os-btn-primary" to="/learn/data-analytics">
              Open Data Analytics
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (status === "error" || !workspace) {
    return (
      <div className="lab-shell">
        <div className="lab-empty">
          <p className="os-eyebrow">Practice lab</p>
          <h1>This lab could not be opened</h1>
          <p>{error ?? "Try again, or return to the lesson."}</p>
          <div className="os-actions">
            <button type="button" className="os-btn os-btn-primary" onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </button>
            <Link className="os-btn os-btn-ghost" to={lessonReturnTo(lessonKey)}>
              Return to lesson
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (workspace.preview) {
    return <main className="lab-shell" style={{ maxWidth: 960, margin: "auto", padding: 24 }}>
      <Link className="os-link" to={lessonReturnTo(workspace.lesson?.lessonKey ?? lessonKey)}>← Return to course</Link>
      <p className="os-eyebrow">Read-only preview</p>
      <h1>{workspace.labTitle}</h1>
      <p>{workspace.dataset.description}</p>
      <DatasetSample workspace={workspace} />
      <h2>SQL examples</h2>
      {workspace.sql.examples.map(example => <section key={example.id}>
        <h3>{example.label}</h3>
        <p>{example.summary}</p>
        <pre style={{ overflowX: "auto" }}>{example.sql}</pre>
      </section>)}
    </main>
  }

  const activeResult = mode === "sql" ? sqlResult : guidedResult
  const canSave = mode === "sql" ? Boolean(sqlResult) : Boolean(guidedResult)

  return (
    <AuthDashboardShell
      themeId="data-science"
      workspace="learning"
      workspaceLabel="My Courses"
      roleLabel={user?.role === "superadmin" ? "Superadmin" : "Learner"}
      navItems={LEARNER_NAV}
      bottomNavItems={LEARNER_MOBILE_NAV}
      activeNav="projects"
      onNavChange={(id) => {
        const found = LEARNER_NAV.find((n) => n.id === id)
        if (found?.href) navigate(found.href)
      }}
      renderNavIcon={(id) => <LearnerNavIcon id={id} />}
      bar={<strong>{workspace.labTitle} · {workspace.courseTitle}</strong>}
    >
    <div className="lab-shell" style={{ minHeight: "auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "12px 18px", background: "#ffffff", borderBottom: "1px solid #e2e8f0", flexWrap: "wrap" }}>
        <strong>{workspace.labTitle}</strong>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="os-btn os-btn-ghost" style={{ minHeight: 36, fontSize: 12.5 }} to={northwindProjectPath()}>
            Project Studio →
          </Link>
          <Link className="os-btn os-btn-ghost" style={{ minHeight: 36, fontSize: 12.5 }} to={lessonReturnTo(workspace.lesson?.lessonKey ?? lessonKey)}>
            ← Return to Lesson
          </Link>
        </div>
      </div>
      <h1 className="sr-only">{workspace.labTitle}</h1>

      <div className="lab-context">
        <p>
          You are practising:{" "}
          <strong>{workspace.lesson?.lessonTitle ?? "Data Analytics"}</strong>
        </p>
        <p>
          Dataset: <strong>Retail sales dataset</strong>
        </p>
        <TruthChip state="sample" label="Fictional dataset" />
      </div>
      <ol className="lab-flow" aria-label="Lab workflow">
        <li className="is-on">Dataset</li>
        <li className="is-on">Inspect</li>
        <li className={mode === "sql" ? "is-on" : undefined}>Query</li>
        <li className={mode === "analysis" ? "is-on" : undefined}>Analyse</li>
        <li className={mode === "sql" ? "is-on" : undefined}>Visualise</li>
        <li>Save work</li>
      </ol>

      <div className="lab-body">
        <div className={`lab-grid${mode === "sql" ? " lab-grid-sql" : ""}`}>
          <aside className="lab-rail">
            <p className="os-eyebrow">Dataset</p>
            <h2>Retail sales dataset</h2>
            <p className="lab-filename">{workspace.dataset.totalRows} order lines</p>
            <p>{workspace.dataset.description}</p>
            <div className="lab-schema">
              <p className="os-eyebrow">SQL schema</p>
              <p className="lab-filename">{workspace.sql.table}</p>
              <ul className="lab-columns">
                {sqlColumns.map((column) => (
                  <li key={column.name}>
                    {column.name}
                    <span>{column.type}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p>Valid-row rule: {workspace.dataset.validRowRule.join("; ")}.</p>
            {mode === "sql" ? (
              <>
                <p className="os-eyebrow">Dataset sample</p>
                <DatasetSample workspace={workspace} />
              </>
            ) : null}
            <ul className="lab-meta-list">
              {workspace.dataset.qualityNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </aside>

          <section className="lab-workspace">
            <div className="lab-modes" role="tablist" aria-label="Lab mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "analysis"}
                className={mode === "analysis" ? "is-active" : undefined}
                onClick={() => setMode("analysis")}
              >
                Quick analysis
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "sql"}
                className={mode === "sql" ? "is-active" : undefined}
                onClick={() => setMode("sql")}
              >
                Retail Sales SQL
              </button>
            </div>

            {mode === "analysis" ? (
              <>
                <p className="os-eyebrow">Workspace</p>
                <h2>Analysis</h2>
                <div className="lab-toolbar">
                  <div>
                    <label htmlFor="lab-operation">Operation</label>
                    <select id="lab-operation" value={operation} disabled>
                      {workspace.operations.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="lab-formula">net_revenue = units × unit_price × (1 − discount_pct / 100)</p>
                  <button type="button" className="os-btn os-btn-primary" onClick={() => void onRunAnalysis()} disabled={busy !== null}>
                    {busy === "run" ? "Running…" : "Run"}
                  </button>
                </div>
                <p>{workspace.operations[0]?.summary}</p>
                <p className="os-eyebrow">Dataset sample</p>
                <DatasetSample workspace={workspace} />
              </>
            ) : (
              <>
                <p className="os-eyebrow">{workspace.sql.dialect}</p>
                <h2>Write a query against this dataset.</h2>
                <p>Read-only SELECT on <span className="lab-filename">{workspace.sql.table}</span>. This is not PostgreSQL and not the application database.</p>
                <label className="lab-sr" htmlFor="lab-sql-editor">SQL query</label>
                <CodeEditor
                  id="lab-sql-editor"
                  className="lab-sql-editor"
                  spellCheck={false}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={onEditorKeyDown}
                  placeholder={"SELECT category, SUM(units)\nFROM retail_sales\nGROUP BY category;"}
                  disabled={busy !== null}
                />
                <div className="lab-sql-actions">
                  <button type="button" className="os-btn os-btn-primary" onClick={() => void onRunSql()} disabled={busy !== null}>
                    {busy === "run" ? "Running…" : "Run query"}
                  </button>
                  <p>Ctrl or Cmd + Enter runs the query.</p>
                </div>
                <div className="lab-examples">
                  <p className="os-eyebrow">Examples</p>
                  <div className="lab-example-row">
                    {workspace.sql.examples.map((example) => (
                      <button
                        key={example.id}
                        type="button"
                        className="lab-example"
                        onClick={() => {
                          setQuery(example.sql)
                          setError(null)
                          setSavedNotice(null)
                        }}
                        disabled={busy !== null}
                      >
                        {example.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="lab-prompts">
                  <p className="os-eyebrow">Try it yourself</p>
                  <ul>
                    {workspace.sql.prompts.map((prompt) => (
                      <li key={prompt}>{prompt}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
            {error ? (
              <div className="lab-error" role="alert">
                {mode === "sql" ? <strong>Query error</strong> : null}
                <p>{error}</p>
              </div>
            ) : null}
            {savedNotice ? <p className="lab-note">{savedNotice}</p> : null}
          </section>

          <section className="lab-results" ref={resultsRef}>
            <p className="os-eyebrow">Results</p>
            <h2>Output</h2>
            {mode === "analysis" && guidedResult ? (
              <>
                <div className="lab-metrics">
                  <div className="lab-metric">
                    <span>Valid rows</span>
                    <strong>{guidedResult.validRows}</strong>
                  </div>
                  <div className="lab-metric">
                    <span>Net revenue</span>
                    <strong>{guidedResult.netRevenueLabel}</strong>
                  </div>
                  <div className="lab-metric">
                    <span>Category</span>
                    <strong>{guidedResult.topCategory}</strong>
                  </div>
                </div>
                <p>{guidedResult.explanation}</p>
                <p>Rule: {guidedResult.validRowRule.join("; ")}. {guidedResult.excludedRows} rows excluded from {guidedResult.totalRows}.</p>
                {guidedResult.categoryMapping.length ? (
                  <p>
                    Mapping logged:{" "}
                    {guidedResult.categoryMapping.map((item) => `${item.from} → ${item.to}`).join("; ")}.
                  </p>
                ) : null}
                <div className="lab-table-wrap">
                  <table className="lab-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Valid rows</th>
                        <th>Net revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {guidedResult.categories.map((row) => (
                        <tr key={row.name}>
                          <td>{row.name}</td>
                          <td>{row.validRows}</td>
                          <td>{row.netRevenueLabel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}

            {mode === "sql" && sqlResult ? (
              <>
                <p className="lab-sql-status">
                  {sqlResult.rowCount} row{sqlResult.rowCount === 1 ? "" : "s"} returned
                  {sqlResult.truncated ? " · showing the first 500 rows" : ""}
                </p>
                {sqlResult.chart.chartable ? (
                  <div className="lab-result-views" role="group" aria-label="Result view">
                    <button
                      type="button"
                      aria-pressed={resultView === "table"}
                      className={resultView === "table" ? "is-active" : undefined}
                      onClick={() => setResultView("table")}
                    >
                      Table
                    </button>
                    <button
                      type="button"
                      aria-pressed={resultView === "chart"}
                      className={resultView === "chart" ? "is-active" : undefined}
                      onClick={() => setResultView("chart")}
                    >
                      Chart
                    </button>
                  </div>
                ) : sqlResult.rowCount >= 2 ? (
                  <p className="lab-chart-hint">Chart view is available for results with a clear label and numeric value.</p>
                ) : null}
                {resultView === "chart" && sqlResult.chart.chartable ? (
                  <LabSqlChart chart={sqlResult.chart} />
                ) : (
                  <>
                    <div className="lab-table-wrap lab-sql-table">
                      <table className="lab-table">
                        <thead>
                          <tr>
                            {sqlResult.columns.map((column) => (
                              <th
                                key={column}
                                className={columnIsNumeric(sqlResult.rows, sqlResult.columns.indexOf(column)) ? "is-num" : undefined}
                              >
                                {formatColumnName(column)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sqlResult.rows.map((row, index) => (
                            <tr key={`sql-${index}`}>
                              {sqlResult.columns.map((column, colIndex) => (
                                <td
                                  key={`${column}-${colIndex}`}
                                  className={columnIsNumeric(sqlResult.rows, colIndex) ? "is-num" : undefined}
                                >
                                  {formatSqlCell(column, row[colIndex] ?? null)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {sqlResult.rows.length === 0 ? <p>The query ran and returned no rows.</p> : null}
                  </>
                )}
              </>
            ) : null}

            {!activeResult ? (
              mode === "analysis" ? (
                <div className="lab-metrics is-idle">
                  <div className="lab-metric">
                    <span>Valid rows</span>
                    <strong>—</strong>
                  </div>
                  <div className="lab-metric">
                    <span>Net revenue</span>
                    <strong>—</strong>
                  </div>
                  <div className="lab-metric">
                    <span>Category</span>
                    <strong>—</strong>
                  </div>
                </div>
              ) : (
                <p>Run a SELECT to inspect rows calculated from retail_sales.</p>
              )
            ) : null}

            {canSave ? (
              <button type="button" className="os-btn os-btn-primary" onClick={() => void onSave()} disabled={busy !== null}>
                {busy === "save" ? "Saving…" : "Save work"}
              </button>
            ) : null}

            <div className="lab-saved">
              <p className="os-eyebrow">Saved work</p>
              {savedStatus === "loading" && saved.length === 0 ? (
                <div className="os-state-skeleton" role="status" aria-label="Loading your saved work">
                  <span className="os-skeleton" style={{ width: "60%" }} />
                </div>
              ) : savedStatus === "error" && saved.length === 0 ? (
                <p>
                  Your saved work could not be loaded.{" "}
                  <button type="button" className="os-link" onClick={() => setAttempt((value) => value + 1)}>
                    Try again
                  </button>
                </p>
              ) : saved.length === 0 ? (
                <p>Nothing saved yet. Results stay in this lab; they are not a certificate.</p>
              ) : null}
              {saved.map((item) => (
                <article key={item.id}>
                  <h3>{item.title}</h3>
                  <p>Dataset: {item.dataset}</p>
                  <p>Operation: {item.operationLabel}</p>
                  <p>
                    {item.operation === "sql"
                      ? `Rows returned: ${item.rowCount ?? "—"}`
                      : `Result: ${item.validRows ?? "—"} valid rows${item.netRevenueLabel ? ` · ${item.netRevenueLabel}` : ""}`}
                  </p>
                  <p>Saved: {savedWhen(item.createdAt)}</p>
                  <Link className="os-link" to={northwindLabPath(lessonKey, item.id, item.operation === "sql" ? "sql" : "analysis")}>
                    Open
                  </Link>
                </article>
              ))}
            </div>
          </section>
        </div>
        <p className="lab-disclaimer">{workspace.disclaimer}</p>
      </div>
    </div>
    </AuthDashboardShell>
  )
}
