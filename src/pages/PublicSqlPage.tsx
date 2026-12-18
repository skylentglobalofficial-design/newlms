import { CodeEditor } from "@/components/labs/CodeEditor"
import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { PageShell } from "../components/shared"
import { NORTHWIND_CATEGORY_SQL } from "../components/programme/programme-content"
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
      <NorthwindExercise key={String(returnsTask)} returnsTask={returnsTask} fromCollege={params.get("from") === "college"} />
    </PageShell>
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
