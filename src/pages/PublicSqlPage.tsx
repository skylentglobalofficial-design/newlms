import { CodeEditor } from "@/components/labs/CodeEditor"
import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { PageShell } from "../components/shared"
import { NORTHWIND_CATEGORY_SQL } from "../components/programme/programme-content"
import { submitWorkplaceSimulation, type PublicWorkReceipt } from "../lib/workplace-api"
import {
  BUGGY_AI_SQL,
  INSPECT_QUERIES,
  countBugsCaught,
  decisionNoteReady,
  outputMatchesExpected,
} from "../lib/workplace-simulation"
import "./PublicSqlPage.css"

const returnsFilter = "AND returned = 'no'"
const includingReturns = NORTHWIND_CATEGORY_SQL.replace(`  ${returnsFilter}\n`, "")
const revenueFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 })
const datasetPath = "/content/data-analytics/northwind_sales.csv"

type QueryOutput = { headers: string[]; rows: string[][]; truncated: boolean }
type QueryResult = { error: string } | QueryOutput
type QueryRun = { sql: string; output: QueryOutput }

function electronicsRevenue(output: QueryOutput): number | null {
  const categoryIndex = output.headers.indexOf("category")
  const revenueIndex = output.headers.indexOf("net_revenue")
  if (categoryIndex < 0 || revenueIndex < 0) return null
  const value = output.rows.find(row => row[categoryIndex] === "Electronics")?.[revenueIndex]
  return value?.trim() && Number.isFinite(Number(value)) ? Number(value) : null
}

function ResultTable({ output, caption }: { output: QueryOutput; caption: string }) {
  return (
    <div className="public-sql__table-scroll" role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption className="public-sql__sr-only">{caption}</caption>
        <thead><tr>{output.headers.map((header, index) => <th key={index} scope="col">{header}</th>)}</tr></thead>
        <tbody>
          {output.rows.map((row, index) => (
            <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function PublicSqlPage() {
  const [params] = useSearchParams()
  const returnsTask = params.get("task") === "returns"

  return (
    <PageShell aurora={false}>
      {returnsTask ? (
        <NorthwindExercise key="returns" returnsTask fromCollege={params.get("from") === "college"} />
      ) : (
        <WorkplaceSimulator fromCollege={params.get("from") === "college"} />
      )}
    </PageShell>
  )
}

function runPublicSql(sql: string, stop: { current: (() => void) | null }): Promise<QueryResult> {
  return new Promise((resolve) => {
    function finish(value: QueryResult) {
      stop.current?.()
      resolve(value)
    }
    try {
      const worker = new Worker(new URL("../lib/public-sql.worker.ts", import.meta.url), { type: "module" })
      const timeout = window.setTimeout(() => finish({ error: "The query timed out. Simplify it and try again." }), 15000)
      stop.current = () => {
        window.clearTimeout(timeout)
        worker.terminate()
        stop.current = null
      }
      worker.onmessage = ({ data }: MessageEvent<QueryResult>) => finish(data)
      worker.onerror = () => finish({ error: "The SQL engine could not start. Try again." })
      worker.postMessage({ sql, csvUrl: new URL(datasetPath, location.origin).href })
    } catch {
      finish({ error: "The SQL engine could not start. Try again." })
    }
  })
}

function WorkplaceSimulator({ fromCollege }: { fromCollege: boolean }) {
  const [part, setPart] = useState<"a" | "b">("a")
  const [sql, setSql] = useState("")
  const [partASql, setPartASql] = useState("")
  const [rootCause, setRootCause] = useState("")
  const [decisionNote, setDecisionNote] = useState("")
  const [learnerName, setLearnerName] = useState("")
  const [output, setOutput] = useState<QueryOutput | null>(null)
  const [error, setError] = useState("")
  const [status, setStatus] = useState("Inspect the Retail Sales table, then write a regional sales query from scratch.")
  const [busy, setBusy] = useState(false)
  const [partAPassed, setPartAPassed] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [receipt, setReceipt] = useState<PublicWorkReceipt | null>(null)
  const stop = useRef<(() => void) | null>(null)
  const editor = useRef<HTMLTextAreaElement>(null)

  useEffect(() => () => stop.current?.(), [])

  useEffect(() => {
    if (part !== "b" || startedAt == null || receipt) return
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [part, startedAt, receipt])

  async function run(query = sql) {
    if (stop.current || !query.trim()) return
    setBusy(true)
    setError("")
    const result = await runPublicSql(query, stop)
    setBusy(false)
    if ("error" in result) {
      setError(result.error)
      return
    }
    setOutput(result)
    setStatus(result.truncated ? "Showing the first 100 rows." : `${result.rows.length} ${result.rows.length === 1 ? "row" : "rows"} returned.`)
  }

  async function checkPartA() {
    if (!sql.trim() || rootCause.trim().length < 12) {
      setError("Inspect the data, write the root cause in one sentence, and run a regional query.")
      return
    }
    setBusy(true)
    setError("")
    const result = await runPublicSql(sql, stop)
    setBusy(false)
    if ("error" in result) {
      setError(result.error)
      return
    }
    setOutput(result)
    if (!outputMatchesExpected(result)) {
      setPartAPassed(false)
      setError("This result is not the valid regional sales report. Remove returns and invalid rows, and keep orders with no region.")
      return
    }
    setPartASql(sql)
    setPartAPassed(true)
    setPart("b")
    setSql(BUGGY_AI_SQL)
    setOutput(null)
    setStartedAt(Date.now())
    setElapsed(0)
    setStatus("Part B is open. Fix the AI query, run it, and submit a 3-line decision note.")
  }

  async function submitPartB() {
    setAttempts((count) => count + 1)
    if (!outputMatchesExpected(output ?? { headers: [], rows: [], truncated: false })) {
      setError("Run the corrected query until the regional report matches the valid sales rules.")
      return
    }
    if (!decisionNoteReady(decisionNote)) {
      setError("Write exactly 3 lines: what you found, which bugs you fixed, and the business decision.")
      return
    }
    if (learnerName.trim().length < 2) {
      setError("Enter the learner name that should appear on the work receipt.")
      return
    }
    setBusy(true)
    setError("")
    try {
      const saved = await submitWorkplaceSimulation({
        learnerName: learnerName.trim(),
        partASql,
        partBSql: sql,
        decisionNote,
        timeTakenSec: startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : elapsed,
        attempts: attempts + 1,
      })
      setReceipt(saved)
      setStatus("Simulation verified. The public receipt shows proof of work only.")
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The simulation could not be submitted.")
    } finally {
      setBusy(false)
    }
  }

  const bugsCaught = part === "b" ? countBugsCaught(output) : 0

  return (
    <div className="public-sql">
      <header className="public-sql__intro">
        <p className="public-sql__label">SkyLab / Workplace simulation</p>
        <h1>Fix the regional sales report before Monday’s review.</h1>
        <a className="public-sql__jump" href="#sql-editor-title">Go to the SQL editor ↓</a>
        <p>The retail operations team needs a clean regional order and units report. The practice table has 180 orders, returned rows, invalid quantities, and orders with no region.</p>
      </header>

      <ol className="public-sql__steps" aria-label="Simulation parts">
        <li aria-current={part === "a" ? "step" : undefined}>Part A · Fundamentals and problem framing</li>
        <li aria-current={part === "b" ? "step" : undefined}>Part B · AI query audit</li>
      </ol>

      <section className="public-sql__brief" aria-labelledby="sql-task">
        <h2 id="sql-task">{part === "a" ? "Business ticket" : "AI-generated query review"}</h2>
        {part === "a" ? (
          <>
            <p>Ticket RS-1842: Monday’s regional pack does not match store operations. Inspect <code>retail_sales</code>, name the root cause, and write a query that reports valid orders and units by region.</p>
            <ol>
              <li>Inspect the messy table. Keep notes on returns, invalid rows, and missing regions.</li>
              <li>Write the root cause in one sentence.</li>
              <li>Write a clean SQL query from scratch. Do not start from a saved answer.</li>
            </ol>
          </>
        ) : (
          <>
            <p>An assistant drafted the regional report. The query runs, but it can still hide missing regions, group at the wrong level, or keep returned orders in the totals. Fix every silent bug, then write the decision note.</p>
            <p className="public-sql__timer" role="timer">Time on Part B: {elapsed}s</p>
          </>
        )}
      </section>

      {part === "a" && (
        <div className="public-sql__inspect">
          {INSPECT_QUERIES.map((item) => (
            <button
              key={item.id}
              type="button"
              className="public-sql__secondary"
              disabled={busy}
              onClick={() => {
                setSql(item.sql)
                void run(item.sql)
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="public-sql__workspace">
        <section className="public-sql__panel" aria-labelledby="sql-editor-title">
          <div className="public-sql__panel-header">
            <h2 id="sql-editor-title"><label htmlFor="public-query">SQL editor</label></h2>
            <a href={datasetPath} download>Download CSV</a>
          </div>
          <CodeEditor
            ref={editor}
            id="public-query"
            className="public-sql__editor"
            value={sql}
            readOnly={busy || Boolean(receipt)}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            maxLength={12000}
            placeholder={part === "a" ? "Write a SELECT query for retail_sales" : undefined}
            onChange={(event) => {
              setSql(event.target.value)
              setError("")
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                void run()
              }
            }}
          />
          {part === "a" && (
            <label className="public-sql__note">
              Root cause
              <textarea
                value={rootCause}
                maxLength={280}
                rows={3}
                onChange={(event) => setRootCause(event.target.value)}
                placeholder="The regional pack is wrong because…"
              />
            </label>
          )}
          {part === "b" && (
            <>
              <label className="public-sql__note">
                Learner name
                <input
                  value={learnerName}
                  maxLength={80}
                  onChange={(event) => setLearnerName(event.target.value)}
                  autoComplete="name"
                />
              </label>
              <label className="public-sql__note">
                3-line business decision note
                <textarea
                  value={decisionNote}
                  maxLength={600}
                  rows={4}
                  onChange={(event) => setDecisionNote(event.target.value)}
                  placeholder={"Valid regional sales keep 166 orders.\nThe AI query hid missing regions, used city grain, and kept returns.\nPublish the corrected regional report and hold city coaching until the grain is fixed."}
                />
              </label>
            </>
          )}
          <div className="public-sql__actions">
            <button type="button" className="sk-btn sk-btn-primary" disabled={busy || !sql.trim() || Boolean(receipt)} onClick={() => void run()}>
              {busy ? "Running…" : "Run query"}
            </button>
            {part === "a" ? (
              <button type="button" className="public-sql__secondary" disabled={busy || partAPassed} onClick={() => void checkPartA()}>
                Check Part A
              </button>
            ) : (
              <button type="button" className="sk-btn sk-btn-primary" disabled={busy || Boolean(receipt)} onClick={() => void submitPartB()}>
                Submit Part B
              </button>
            )}
            <button
              type="button"
              className="public-sql__secondary"
              disabled={busy || Boolean(receipt)}
              onClick={() => {
                setSql(part === "a" ? "" : BUGGY_AI_SQL)
                setOutput(null)
                setError("")
                editor.current?.focus()
              }}
            >
              Reset query
            </button>
          </div>
        </section>

        <section className="public-sql__panel" aria-labelledby="sql-results-title">
          <div className="public-sql__panel-header">
            <h2 id="sql-results-title">Query results</h2>
          </div>
          <p className="public-sql__status" role="status">
            {busy ? "Running SQL on the Retail Sales dataset…" : status}
          </p>
          {part === "b" && output && (
            <p className="public-sql__status">Bugs fixed in this result: {bugsCaught}/3</p>
          )}
          {error && <p className="public-sql__error" role="alert">{error}</p>}
          {output && <ResultTable output={output} caption="Workplace simulation query results" />}
          {receipt && (
            <div className="public-sql__receipt">
              <h3>Verified work receipt</h3>
              <p>{receipt.learnerName} completed {receipt.challengeCompleted}.</p>
              <p>{receipt.verifiedOutputSummary}</p>
              <p>Bugs caught: {receipt.bugsCaught}</p>
              <p>Receipt ID: <span className="sky-mono">{receipt.receiptId}</span></p>
              <Link to={receipt.verifyPath}>Open the public receipt</Link>
            </div>
          )}
        </section>
      </div>

      <nav className="public-sql__return" aria-label="Continue learning">
        {fromCollege ? <Link to="/institutions">Back to Campus Lab Pack</Link> : <Link to="/programmes/analytics-sql">Back to Data Analytics</Link>}
        <Link to="/labs">All six practice cases</Link>
        <Link to="/labs/sql-practice?task=returns">Category returns exercise</Link>
        <Link to="/os/labs/data-analytics/northwind?mode=sql">Full course workspace · Sign-in required</Link>
      </nav>
    </div>
  )
}

function NorthwindExercise({ returnsTask, fromCollege }: { returnsTask: boolean; fromCollege: boolean }) {
  const starter = returnsTask ? includingReturns : NORTHWIND_CATEGORY_SQL
  const [sql, setSql] = useState(starter)
  const [runs, setRuns] = useState<QueryRun[]>([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const latest = runs.at(-1)
  const first = runs.length === 2 ? runs[0] : undefined
  const firstRevenue = first ? electronicsRevenue(first.output) : null
  const latestRevenue = latest ? electronicsRevenue(latest.output) : null
  const compareRevenue = firstRevenue !== null && latestRevenue !== null
  let resultStatus = "Run the starter query to see the revenue table."
  if (latest) {
    const { rows, truncated } = latest.output
    resultStatus = truncated ? "Showing the first 100 rows." : `${rows.length} ${rows.length === 1 ? "row" : "rows"} returned.`
  }

  useEffect(() => () => stop.current?.(), [])

  function edit(value: string) {
    setSql(value)
    setError("")
  }

  function run() {
    if (stop.current || !sql.trim()) return
    setBusy(true)
    setError("")

    function finish(value: QueryResult) {
      stop.current?.()
      setBusy(false)
      if ("error" in value) {
        setError(value.error)
        return
      }
      const next = { sql, output: value }
      setRuns(current => {
        const baseline = current[0]
        return baseline && baseline.sql !== sql ? [baseline, next] : [next]
      })
    }

    try {
      const worker = new Worker(new URL("../lib/public-sql.worker.ts", import.meta.url), { type: "module" })
      const timeout = window.setTimeout(() => finish({ error: "The query timed out. Simplify it and try again." }), 15000)
      stop.current = () => {
        window.clearTimeout(timeout)
        worker.terminate()
        stop.current = null
      }
      worker.onmessage = ({ data }: MessageEvent<QueryResult>) => finish(data)
      worker.onerror = () => finish({ error: "The SQL engine could not start. Try again." })
      worker.postMessage({ sql, csvUrl: new URL(datasetPath, location.origin).href })
    } catch {
      finish({ error: "The SQL engine could not start. Try again." })
    }
  }

  return (
    <div className="public-sql">
      <header className="public-sql__intro">
        <p className="public-sql__label">SkyLab / Data Analytics</p>
        <h1>{returnsTask ? "What changes when you exclude returns?" : "Which category earned the most?"}</h1>
        <a className="public-sql__jump" href="#sql-editor-title">Go to the SQL editor ↓</a>
        <p>The retailer’s sales team needs revenue by product category. Run the query on its practice dataset and see how counting returns changes the report.</p>
      </header>

      <section className="public-sql__brief" aria-labelledby="sql-task">
        <h2 id="sql-task">Your task</h2>
        <ol>
          <li>Run the starter query and find net revenue for Electronics.</li>
          <li>
            {returnsTask ? "Add " : "Remove "}
            <code>{returnsFilter}</code>
            {returnsTask ? " after the price filter" : " from the WHERE clause"}, then run it again.
          </li>
          <li>Compare both results and explain the difference in one sentence.</li>
        </ol>
      </section>

      <div className="public-sql__workspace">
        <section className="public-sql__panel" aria-labelledby="sql-editor-title">
          <div className="public-sql__panel-header">
            <h2 id="sql-editor-title"><label htmlFor="public-query">SQL editor</label></h2>
            <a href={datasetPath} download>Download CSV</a>
          </div>
          <CodeEditor
            ref={editor}
            id="public-query"
            className="public-sql__editor"
            value={sql}
            readOnly={busy}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            maxLength={12000}
            onChange={event => edit(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                run()
              }
            }}
          />
          <div className="public-sql__actions">
            <button type="button" className="sk-btn sk-btn-primary" disabled={busy || !sql.trim()} onClick={run}>
              {busy ? "Running…" : "Run query"}
            </button>
            <button type="button" className="public-sql__secondary" disabled={busy || sql === starter} onClick={() => {
              edit(starter)
              editor.current?.focus()
            }}>Reset query</button>
          </div>
          <details className="public-sql__hint">
            <summary>Need a hint?</summary>
            <p><code>WHERE</code> filters rows before they are grouped. Keeping only <code>returned = 'no'</code> removes returned orders from revenue.</p>
          </details>
        </section>

        <section className="public-sql__panel" aria-labelledby="sql-results-title">
          <div className="public-sql__panel-header">
            <h2 id="sql-results-title">Query results</h2>
          </div>
          <p className="public-sql__status" role="status">
            {busy ? "Running SQL on the Retail Sales dataset…" : error && latest ? "Showing the last successful result." : resultStatus}
          </p>
          {error && <p className="public-sql__error" role="alert">{error}</p>}
          {latest && (
            <>
              {compareRevenue && (
                <div className="public-sql__comparison">
                  <h3>Electronics net revenue</h3>
                  <dl>
                    <div><dt>First run</dt><dd>{"₹" + revenueFormat.format(firstRevenue)}</dd></div>
                    <div><dt>Latest run</dt><dd>{"₹" + revenueFormat.format(latestRevenue)}</dd></div>
                  </dl>
                </div>
              )}
              <h3 className="public-sql__result-label">{first ? "Latest run" : "First run"}</h3>
              <ResultTable output={latest.output} caption={first ? "Latest query results" : "First query results"} />
              {first && (
                <details className="public-sql__hint">
                  <summary>View first run table</summary>
                  <ResultTable output={first.output} caption="First query results" />
                </details>
              )}
              {latestRevenue !== null && (
                <p className="public-sql__next">
                  {compareRevenue ? "How did the Electronics figure change, and why?" :
                    "Edit the returns filter and run again to compare Electronics revenue."}
                </p>
              )}
            </>
          )}
        </section>
      </div>

      <nav className="public-sql__return" aria-label="Continue learning">
        {fromCollege ? <Link to="/institutions">Back to Campus Lab Pack</Link> : <Link to="/programmes/analytics-sql">Back to Data Analytics</Link>}
        <Link to="/labs">All six practice cases</Link>
        <Link to="/os/labs/data-analytics/northwind?mode=sql">Full course workspace · Sign-in required</Link>
      </nav>
    </div>
  )
}
