import initSqlJs from "sql.js"
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url"
import { parseCsv } from "../../server/src/lib/skylent-labs/parse-csv"

self.onmessage = async ({ data }: MessageEvent<{ sql: string; csvUrl?: string; projectCsv?: string }>) => {
  try {
    const engine=await initSqlJs({locateFile:()=>wasmUrl})
    const project=data.projectCsv!==undefined
    const db = new engine.Database()
    try {
      if (data.projectCsv || data.csvUrl){
        let csv=data.projectCsv??""
        if(!project&&data.csvUrl){
          const response=await fetch(data.csvUrl)
          if(!response.ok)throw new Error("The sales dataset could not be loaded. Try again.")
          csv=await response.text()
        }
        const [columns,...rows]=parseCsv(csv)
        if(!columns?.length||columns.length>64||!rows.length||columns.some(c=>!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(c)))throw new Error("Use CSV with named columns and at least one data row.")
        if(!project&&columns.join(",")!=="order_id,order_date,region,city,category,product,units,unit_price,discount_pct,cost_per_unit,returned,channel")throw new Error("The sales dataset is unavailable.")
        const table=project?"project_data":"northwind_sales"
        const numeric=new Set(["units","unit_price","discount_pct","cost_per_unit"])
        const fields=columns.map((name,i)=>{
          const number=project?rows.every(row=>row[i]===""||Number.isFinite(Number(row[i]))):numeric.has(name)
          return '"'+name+'" '+(number?"REAL":"TEXT")
        })
        db.run("CREATE TABLE "+table+" ("+fields.join(",")+")")
        const insert=db.prepare("INSERT INTO "+table+" VALUES ("+columns.map(()=>"?").join(",")+")")
        try{
          for (const row of rows) {
            if(row.length!==columns.length)throw new Error("Every CSV row needs the same number of fields.")
            insert.run(row.map(v=>v===""?null:v))
          }
        }finally{insert.free()}
        if(!project)db.run("CREATE VIEW retail_sales AS SELECT * FROM northwind_sales")
      }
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
