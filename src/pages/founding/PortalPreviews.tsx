import { useSiteContent } from "@/hooks/useSiteContent"
import { CloseIcon } from "@/components/CloseIcon"
import { Callback } from "@/components/VisitorEnquiry"
import { CodeEditor, CodeText } from "@/components/labs/CodeEditor"
import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { CONTACT, FOUNDER_WHATSAPP } from "../../../server/src/lib/portal-info"

export function Dialog({title,close,children,enquiry=false}:{enquiry?:boolean;title:string;close:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null)
  const id=useId()
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} aria-labelledby={id} className="portal-dialog" onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div><div className="portal-line"><h2 id={id}>{title}</h2><button type="button" aria-label="Close" onClick={close}><CloseIcon/></button></div>{children}
      <address className="portal-contacts">
        <strong>{CONTACT.company}</strong><br/>
        <a href={"mailto:"+CONTACT.ceo}>{CONTACT.ceo}</a> · <a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a><br/>
        <a href={FOUNDER_WHATSAPP+"?text="+encodeURIComponent("Hi Skylent, I’d like to know more about "+title)} target="_blank" rel="noopener noreferrer">WhatsApp +91 {CONTACT.phone}</a>
      </address>
      {!enquiry&&<Callback interest={title}/>}
    </div>
  </dialog>
}

export function Tabs({label,items,current,onSelect,children}:{label:string;items:readonly string[];current:number;onSelect:(index:number)=>void;children:ReactNode}) {
  const id=useId()
  return <div className="portal-tabs">
    <div role="tablist" aria-label={label} onKeyDown={event=>{
      const last=items.length-1
      const index=({ArrowRight:(current+1)%items.length,ArrowLeft:current===0?last:current-1,Home:0,End:last} as Record<string,number>)[event.key]
      if(index===undefined)return
      event.preventDefault()
      event.currentTarget.querySelectorAll("button")[index].focus()
      onSelect(index)
    }}>
      {items.map((item,index)=><button type="button" role="tab" key={item} id={id+index} aria-selected={current===index} tabIndex={current===index?0:-1} aria-controls={id} onClick={()=>onSelect(index)}>{item}</button>)}
    </div>
    <div role="tabpanel" id={id} tabIndex={0} aria-labelledby={id+current}>{children}</div>
  </div>
}

const sqlFile = "RETAIL_SALES.SQL"
const starter = "SELECT region,\n       COUNT(*) AS orders,\n       SUM(units) AS units\nFROM retail_sales\nWHERE returned = 'no'\n  AND units > 0\n  AND unit_price > 0\nGROUP BY region\nORDER BY units DESC;"
const review = [
  "  SELECT region,",
  "-        COUNT(*) AS units",
  "+        SUM(units) AS units",
  "  FROM retail_sales",
  "+ WHERE returned = 'no' AND units > 0 AND unit_price > 0",
  "  GROUP BY region;",
]
type Output = {headers:string[];rows:string[][];truncated:boolean} | {error:string}

// Snapshot of the starter SELECT against the bundled Northwind CSV. Browser
// regression runs the same query in the worker and compares every cell.
const starterOutput:Output={
  headers:["region","orders","units"],
  rows:[["South","43","207"],["West","46","203"],["North","39","170"],["East","36","163"],["NULL","2","12"]],
  truncated:false,
}

function SqlPreview(){
  const [sql,setSql]=useState(starter)
  const [result,setResult]=useState<Output|null>(starterOutput)
  const [running,setRunning]=useState(false)
  const stop=useRef<(()=>void)|null>(null)
  function run(query:string) {
    stop.current?.()
    setRunning(true)
    setResult(null)
    function finish(output:Output){
      stop.current?.()
      setResult(output)
      setRunning(false)
    }
    try {
      const worker=new Worker(new URL("../../lib/public-sql.worker.ts",import.meta.url),{type:"module"})
      const timeout=window.setTimeout(()=>finish({error:"The query timed out. Try a simpler SELECT."}),15000)
      stop.current=()=>{worker.terminate();window.clearTimeout(timeout);stop.current=null}
      worker.onmessage=({data}:MessageEvent<Output>)=>finish(data)
      worker.onerror=()=>finish({error:"SkyLab could not start. Please retry."})
      worker.postMessage({sql:query,csvUrl:new URL("/content/data-analytics/northwind_sales.csv",window.location.origin).href})
    } catch {finish({error:"SkyLab could not start. Please retry."})}
  }
  useEffect(()=>()=>stop.current?.(),[])
  return <div className="portal-console">
    <div>
      <label htmlFor="preview-query" className="portal-label">{sqlFile}</label>
      <CodeEditor id="preview-query" spellCheck={false} rows={10} value={sql} disabled={running} onChange={e=>{setSql(e.target.value);setResult(null)}}/>
      <div className="portal-actions"><button className="portal-button" disabled={running||!sql.trim()} onClick={()=>run(sql)}>Run query ▸</button>
        <button disabled={running||sql===starter} onClick={()=>{setSql(starter);setResult(starterOutput)}}>Reset</button>
      </div>
    </div>
    <div>
      <p className="portal-label">02 / Query output</p>
      <div aria-live="polite">
        {running?<p>Running query…</p>:!result?<p>Run the query to see the updated results.</p>:"error" in result?<p role="alert">{result.error}</p>:<>
          <div className="portal-results" tabIndex={0} role="region" aria-label="SQL results">
            <table><thead><tr>{result.headers.map((header,index)=><th key={index}>{header}</th>)}</tr></thead>
              <tbody>{result.rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j}>{value}</td>)}</tr>)}</tbody>
            </table>
          </div>
          {sql===starter && <p>166 of 180 orders qualify. Two have no region (NULL).</p>}
          <p>{result.truncated?"First 100 rows":result.rows.length+(result.rows.length===1?" row":" rows")} · Practice data</p>
        </>}
      </div>
    </div>
  </div>
}

export function SampleClass(){
  const { content, source, unavailable } = useSiteContent()
  const [failed, setFailed] = useState("")
  const video = content.sampleClassUrl
  if (source !== "published" || unavailable || !video || video === failed) return null
  return <div className="sample-class">
    <h2>Watch 90-Sec Sample Class / SkyLab Walkthrough</h2>
    <video key={video} src={video} controls playsInline preload="none" onError={() => setFailed(video)}/>
  </div>
}

const eventReview = {
  title: "Campus event guide",
  first: "I made a list of upcoming events.",
  feedback: "Where did students lose track of updates? Show how a reader can check a change.",
  final: "I grouped events by date and linked each one to the organiser’s original announcement.",
  evidence: "A student can check a last-minute venue change without searching every group chat.",
}

const reviews = new Map([
  ["Data & AI", {
    title: "Sales dashboard",
    first: "East had the most sales this week with 84 units.",
    feedback: "Did you count returned units? Check the ranking again after excluding them.",
    final: "West led with 78 units after returns. East fell to 72, with 12 of its 84 units returned.",
    evidence: "The report shows sales and returns in separate columns so a reader can reproduce the ranking.",
  }],
  ["Product", {
    title: "Delivery handover",
    first: "I added a list of delayed deliveries for the next shift.",
    feedback: "What happens when no one is assigned to a delayed delivery?",
    final: "I added an owner and next step to each delay. The handover stays pending until both are filled in.",
    evidence: "I tested the prototype with one missing owner. It highlighted the row and kept the other entries intact.",
  }],
  ["Full Stack", {
    title: "Transfer API",
    first: "The app sends another transfer request after a timeout.",
    feedback: "What if the server saved the first transfer and only the response was lost?",
    final: "Retries reuse the same request ID. The API returns the original receipt for an identical retry.",
    evidence: "Two requests returned one receipt. I checked that the test ledger contained a single transfer.",
  }],
])

export function ProjectReview({subject}: {subject?:string}) {
  const [active, setActive] = useState(0)
  const sample = reviews.get(subject ?? "") ?? eventReview
  return <section className="project-review" id="skylab"><div className="portal-width">
    <p className="portal-label">04 / Inside SkyLab · Illustrative review</p>
    <div className="portal-line">
      <h2>See how feedback shapes a project.</h2>
      <a className="portal-button preview-link" href="#how-it-works">Explore subjects ↑</a>
    </div>
    <Tabs label="Sample project review" items={["First draft", "After feedback"]} current={active} onSelect={setActive}>
      <div className="portal-console">
        <div><p className="portal-label">Sample portfolio entry</p><h3>{sample.title}</h3>
          <p>{active ? sample.final : sample.first}</p></div>
        <div><p className="portal-label">{active ? "Evidence" : "Sample mentor feedback"}</p>
          <h3>{active ? "How to check the change" : "What to revisit"}</h3>
          <p>{active ? sample.evidence : sample.feedback}</p></div>
      </div>
    </Tabs>
  </div></section>
}

export function SkyLab(){
  const [active,setActive]=useState(0)
  return <section className="obsidian" id="skylab"><div className="portal-width">
    <SampleClass/>
    <p className="portal-label">Interactive SkyLab walkthrough</p>
    <div className="portal-line"><h2>Run a query. Review a change.</h2><Link className="portal-button preview-link" to="/labs/sql-practice">Run SQL free →</Link><Link to="/labs">All six practice cases →</Link></div>
    <Tabs label="SkyLab preview" items={["Live SQL Lab","Structured Mentor Review"]} current={active} onSelect={setActive}>
      {active===0?<SqlPreview/>:<div className="portal-console">
        <div><p className="portal-label">{sqlFile} · Sample project review</p>
          <pre className="skylab-syntax">{review.map(line=><code key={line} data-change={line[0]}><CodeText value={line}/>{"\n"}</code>)}</pre>
        </div>
        <div><p className="portal-label">Mentor · Feedback</p>
          <h3>Line 2 · Count units</h3><p>One order can include five units. Sum the units column so that order contributes five, instead of one.</p>
          <h3>Line 4 · Exclude returns</h3><p>Filter out returned orders before grouping. Add a test with a returned order and confirm that the total stays the same.</p>
        </div>
      </div>}
    </Tabs>
  </div></section>
}

export const departments=[
  {name:"B.Tech CSE/IT",project:"SQL & AI data assistant",scores:[["SQL joins",82],["API integration",74],["Output verification",61]],gap:"Test the assistant against known SQL results.",evidence:"Query log, API tests and GitHub project links"},
  {name:"BCA/MCA",project:"Retail analytics dashboard",scores:[["Data cleaning",78],["SQL aggregation",69],["Dashboard design",64]],gap:"Check filter behaviour and reconcile dashboard totals.",evidence:"Cleaning workbook, KPI dashboard and assessment rubric"},
  {name:"MBA/BBA",project:"Business decision brief",scores:[["KPI selection",86],["Funnel analysis",72],["Forecast assumptions",58]],gap:"Separate forecast assumptions from observed revenue.",evidence:"KPI definitions, case presentation and evaluator notes"},
] as const
export function Report(){
  const [active,setActive]=useState(0)
  const department=departments[active]
  return <section className="stone" id="report"><div className="portal-width">
    <p className="portal-label">Placement cell preview</p>
    <h2>TPO &amp; NAAC Batch Skill Report</h2>
    <p>Sample report · All scores are illustrative. No student records are shown.</p>
    <Tabs label="Department" items={departments.map(d=>d.name)} current={active} onSelect={setActive}>
      <div className="portal-console">
        <div><p className="portal-label">Sample proficiency scores</p><h3>{department.project}</h3>
          <table className="report-table">
            <caption>Illustrative results · {department.name}</caption>
            <thead><tr><th scope="col">Skill</th><th scope="col">Proficiency</th></tr></thead>
            <tbody>{department.scores.map(([name,score])=><tr key={name}>
              <th scope="row">{name}</th>
              <td><meter aria-label={name} min={0} max={100} value={score}/>{score}%</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div><p className="portal-label">Faculty action</p>
          <h3>Skill gap</h3><p>{department.gap}</p>
          <h3>NAAC-aligned documentation</h3><p>Attendance register and session plan. {department.evidence}.</p>
          <p>For internal review. Accreditation decisions remain with the accrediting body.</p>
        </div>
      </div>
    </Tabs>
    <Link to="/colleges/rollout" className="portal-button portal-plan">Plan the rollout →</Link>
  </div></section>
}
