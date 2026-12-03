import initSqlJs from "sql.js"
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url"
import { parseCsv } from "../../server/src/lib/skylent-labs/parse-csv"

self.onmessage = async ({ data }: MessageEvent<{ sql: string; csvUrl: string }>) => {
  try {
    const [engine, response] = await Promise.all([
      initSqlJs({ locateFile: () => wasmUrl }),
      fetch(data.csvUrl),
    ])
    if (!response.ok) throw new Error("The sales dataset could not be loaded. Try again.")
    const [columns, ...rows] = parseCsv(await response.text())
    const expected = "order_id,order_date,region,city,category,product,units,unit_price,discount_pct,cost_per_unit,returned,channel"
    if (columns?.join(",") !== expected || !rows.length) throw new Error("The sales dataset is unavailable.")
    const db = new engine.Database()
    try {
      const numeric = new Set(["units", "unit_price", "discount_pct", "cost_per_unit"])
      db.run("CREATE TABLE northwind_sales (" + columns.map(c => c + (numeric.has(c) ? " REAL" : " TEXT")).join(",") + ")")
      const insert = db.prepare("INSERT INTO northwind_sales VALUES (" + columns.map(() => "?").join(",") + ")")
      try {
        for (const row of rows) insert.run(row.map(v => v === "" ? null : v))
      } finally { insert.free() }
      db.run("CREATE VIEW retail_sales AS SELECT * FROM northwind_sales")
      db.run("PRAGMA hard_heap_limit=16777216")
      db.run("PRAGMA query_only=ON")
      const statements = db.iterateStatements(data.sql)
      const first = statements.next()
      if (first.done || !/^\s*(SELECT|WITH)\b/i.test(first.value.getSQL())) throw new Error("Enter one SELECT query.")
      const stmt = first.value
      const headers = stmt.getColumnNames()
      const values: string[][] = []
      while (values.length < 101 && stmt.step()) values.push(stmt.get().map(v => v === null ? "NULL" : String(v)))
      if (!statements.next().done) throw new Error("Run one query at a time.")
      self.postMessage({ headers, rows: values.slice(0, 100), truncated: values.length > 100 })

    } finally { db.close() }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : "The query could not run." })
  }
}
