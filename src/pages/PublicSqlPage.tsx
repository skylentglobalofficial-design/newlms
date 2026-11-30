import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { PageShell } from "../components/shared"
import { NORTHWIND_CATEGORY_SQL } from "../components/programme/programme-content"
import "./PublicSqlPage.css"

const includingReturns = NORTHWIND_CATEGORY_SQL.replace("  AND returned = 'no'\n", "")
type Result = { error: string } | { headers: string[]; rows: string[][]; truncated: boolean }

export default function PublicSqlPage() {
  const [params] = useSearchParams()
  const returnsTask = params.get("task") === "returns"
  const [sql, setSql] = useState(returnsTask ? includingReturns : NORTHWIND_CATEGORY_SQL)
  const [result, setResult] = useState<Result | null>(null)
  const [totals, setTotals] = useState<{ before?: number; after?: number }>({})
  const [busy, setBusy] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => {
    setTotals({})
    setSql(returnsTask ? includingReturns : NORTHWIND_CATEGORY_SQL)
    setResult(null)
    setBusy(false)
    return () => stop.current?.()
  }, [returnsTask])

  function run() {
    stop.current?.()
    setBusy(true)
    setResult(null)
    try {
      const worker = new Worker(new URL("../lib/public-sql.worker.ts", import.meta.url), { type: "module" })
      const timeout = window.setTimeout(() => finish({ error: "The query timed out. Simplify it and try again." }), 15000)
      stop.current = () => { clearTimeout(timeout); worker.terminate(); stop.current = null }
      function finish(value: Result) {
        stop.current?.()
        if (returnsTask && "rows" in value && value.rows.length && !value.truncated) {
          const key = sql === includingReturns ? "before" : sql === NORTHWIND_CATEGORY_SQL ? "after" : null
          if (key) {
            const sum = value.rows.reduce((total, row) => total + Number(row[1]), 0)
            setTotals(previous => ({ ...previous, [key]: sum }))
          }
        }
        setResult(value)
        setBusy(false)
      }
      worker.onmessage = ({ data }: MessageEvent<Result>) => finish(data)
      worker.onerror = () => finish({ error: "The SQL engine could not start. Try again." })
      worker.postMessage({ sql, csvUrl: new URL("/content/data-analytics/northwind_sales.csv", location.origin).href })
    } catch {
      stop.current?.()
      setBusy(false)
      setResult({ error: "The SQL engine could not start. Try again." })
    }
  }
  function edit(value: string) { setSql(value); setResult(null) }

  return <PageShell aurora={false}><div className="public-sql">
    <header><p>SkyLab · Northwind sales</p>
      <h1>{returnsTask ? "What changes when you exclude returns?" : "Which category earned the most?"}</h1>
      <p>Run SQL on the course’s retail practice dataset. Net revenue excludes returns and applies each line’s discount.</p>
    </header>
    <section aria-label="SQL editor">
      <div className="sql-tools"><label htmlFor="public-query">Your query</label>
        <a href="/content/data-analytics/northwind_sales.csv" download>Download dataset</a></div>
      <textarea id="public-query" spellCheck={false} value={sql} disabled={busy} maxLength={12000} onChange={e => edit(e.target.value)} />
      <div className="sql-tools"><button className="sk-btn sk-btn-primary" disabled={busy || !sql.trim()} onClick={run}>{busy ? "Running…" : "Run query"}</button>
        <button disabled={busy} onClick={() => edit(includingReturns)}>Include returns</button>
        <button disabled={busy} onClick={() => edit(NORTHWIND_CATEGORY_SQL)}>Exclude returns</button></div>
    </section>
    <section aria-label="Query result" aria-live="polite"><h2>Query result</h2>
      {busy ? <p>Reading the dataset and running your SQL…</p> : !result ? <p>Run the query to see its output.</p> : "error" in result ? <p role="alert">{result.error}</p> :
        <><p>{result.truncated ? "Showing the first 100 rows." : result.rows.length === 1 ? "1 row returned." : result.rows.length + " rows returned."}</p>
        <div className="sql-scroll"><table><thead><tr>{result.headers.map((h,i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
        <tbody>{result.rows.map((row,i) => <tr key={i}>{row.map((v,j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table></div></>}
    </section>
    {returnsTask && <section aria-label="Worked example"><h2>Review the calculation</h2>
      <p>Practice feedback: returned orders can inflate revenue. Run the starting query, then choose “Exclude returns” and run it again.</p>
      {totals.before !== undefined && <p>Including returns: ₹{totals.before.toLocaleString("en-IN")}</p>}
      {totals.after !== undefined && <p>Excluding returns: ₹{totals.after.toLocaleString("en-IN")}</p>}
      {totals.before !== undefined && totals.after !== undefined && <p>Difference across the rounded category totals: ₹{(totals.before - totals.after).toLocaleString("en-IN")}.</p>}
    </section>}
    <nav aria-label="Continue learning"><Link to="/courses/data-analytics-pro">Explore Data Analytics</Link> · <Link to="/institutions">Campus Lab Pack</Link></nav>
  </div></PageShell>
}
