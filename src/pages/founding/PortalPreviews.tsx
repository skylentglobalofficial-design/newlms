import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { CONTACT, FOUNDER_WHATSAPP } from "../../../server/src/lib/portal-info"

export function Dialog({title,close,children}:{title:string;close:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null)
  const id=useId()
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} aria-labelledby={id} className="portal-dialog" onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div><div className="portal-line"><h2 id={id}>{title}</h2><button type="button" aria-label="Close" onClick={close}>×</button></div>{children}
      <address className="portal-contacts">
        <strong>{CONTACT.company}</strong><br/>{CONTACT.address}<br/>
        <a href={"mailto:"+CONTACT.ceo}>{CONTACT.ceo}</a> · <a href={"mailto:"+CONTACT.support}>{CONTACT.support}</a><br/>
        <a href={FOUNDER_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp +91 {CONTACT.phone}</a>
      </address>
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

const starter = "SELECT region,\n       COUNT(*) AS orders,\n       SUM(units) AS units\nFROM retail_sales\nWHERE returned = 'no'\nGROUP BY region\nORDER BY units DESC;"
const review = [
  "  SELECT region,",
  "-        COUNT(*) AS units",
  "+        SUM(units) AS units",
  "  FROM retail_sales",
  "+ WHERE returned = 'no'",
  "  GROUP BY region;",
]
const tour = [
  ["Read the brief", "Which region shipped the most units? Start with the retail orders in SkyLab. A single order can include several units.", "order_id    region    units    returned\nNW-10001    South         1    no\nNW-10002    East          5    no\nNW-10003    West          1    no"],
  ["Run the query", "Group sales by region. Count the orders separately from the units sold and filter out returns.", starter],
  ["Review and ship", "Check the change with a senior reviewer. Include the query, a sample result and the reason for excluding returns in your portfolio.", review.join("\n")],
]

export function Walkthrough({close}:{close:()=>void}) {
  const [second,setSecond]=useState(0)
  const [playing,setPlaying]=useState(true)
  useEffect(()=>{
    if(!playing||second===45)return
    const timer=window.setInterval(()=>setSecond(s=>Math.min(45,s+1)),1000)
    return ()=>window.clearInterval(timer)
  },[playing,second===45])
  const scene=Math.min(2,Math.floor(second/15))
  const [title,body,code]=tour[scene]
  return <Dialog title="SkyLab walkthrough" close={close}>
    <div className="portal-tour"><pre>{code}</pre>
      <p className="portal-label">0{scene+1} / 03</p>
      <h3>{title}</h3><p>{body}</p>
      <input aria-label="Walkthrough position in seconds" type="range" min="0" max="45" value={second} onChange={e=>setSecond(Number(e.target.value))}/>
      <div className="portal-line">
        <button className="portal-button" onClick={()=>{
          if(second===45){setSecond(0);setPlaying(true)}else setPlaying(!playing)
        }}>{second===45?"Replay":playing?"Pause":"Play"}</button>
        <span>0:{String(second).padStart(2,"0")} / 0:45</span>
        <Link to="#skylab" onClick={close}>Try SkyLab →</Link>
      </div>
    </div>
  </Dialog>
}

type Output = {headers:string[];rows:string[][];truncated:boolean} | {error:string}

// Execute the real public, read-only SkyLab SQL worker against its practice dataset.
// No learner account, AI response, private data or invented project credential.
const heroQuery = "SELECT COUNT(*) AS orders, SUM(units) AS units\nFROM retail_sales\nWHERE returned = 'no';"
export function HeroWorkspace({workshopDate}:{workshopDate:string|null}){
  const [result,setResult]=useState<Output|null>(null)
  useEffect(()=>{
    let active=true
    let worker:Worker|undefined
    let timeout:number|undefined
    const finish=(output:Output)=>{
      if(!active)return
      setResult(output)
      worker?.terminate()
      window.clearTimeout(timeout)
    }
    try{
      worker=new Worker(new URL("../../lib/public-sql.worker.ts",import.meta.url),{type:"module"})
      timeout=window.setTimeout(()=>finish({error:"Practice results unavailable"}),15000)
      worker.onmessage=({data}:MessageEvent<Output>)=>finish(data)
      worker.onerror=()=>finish({error:"Practice results unavailable"})
      worker.postMessage({sql:heroQuery,csvUrl:new URL("/content/data-analytics/northwind_sales.csv",window.location.origin).href})
    }catch{finish({error:"Practice results unavailable"})}
    return ()=>{active=false;worker?.terminate();window.clearTimeout(timeout)}
  },[])
  const values=result&&!("error" in result)?result.rows[0]:null
  return <div className="hero-workspace" aria-label="SkyLab Data Analytics and AI product preview">
    <div className="hero-workspace-head">
      <div><strong>SkyLab</strong><span>Data Analytics &amp; AI</span></div>
      <span className="hero-workspace-badge">2-Day Workshop{workshopDate?" · "+workshopDate:" · Dates pending"}</span>
    </div>
    <div className="hero-workspace-body">
      <div className="hero-workspace-editor"><span className="hero-workspace-label">retail_sales.sql · Live query</span><pre>{heroQuery}</pre></div>
      <div className="hero-workspace-output" aria-live="polite">
        <span className="hero-workspace-label">SQL output · Practice data</span>
        {values?<dl className="hero-workspace-kpis" data-result="ready"><div><dt>Orders</dt><dd>{Number(values[0]).toLocaleString("en-IN")}</dd></div><div><dt>Units sold</dt><dd>{Number(values[1]).toLocaleString("en-IN")}</dd></div></dl>:<p role="status">{result?"Results unavailable. Open the SQL lab to retry.":"Calculating practice KPIs…"}</p>}
      </div>
    </div>
    <div className="hero-workspace-project">
      <div><span className="hero-workspace-label">Verified Project Card · Example</span><strong>Retail revenue mini-app</strong></div>
      <p>SQL evidence · AI summary · reviewer sign-off</p><small>Verification follows project review.</small>
    </div>
  </div>
}

function SqlPreview(){
  const [sql,setSql]=useState(starter)
  const [result,setResult]=useState<Output|null>(null)
  const [running,setRunning]=useState(false)
  const stop=useRef<(()=>void)|null>(null)
  const frame=useRef<HTMLDivElement>(null)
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
  useEffect(()=>{
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){
        observer.disconnect()
        run(starter)
      }
    },{rootMargin:"240px"})
    observer.observe(frame.current!)
    return ()=>{observer.disconnect();stop.current?.()}
  },[])
  return <div className="portal-console" ref={frame}>
    <div>
      <label htmlFor="preview-query" className="portal-label">01 / retail_sales.sql</label>
      <textarea id="preview-query" spellCheck={false} rows={8} value={sql} disabled={running} onChange={e=>{setSql(e.target.value);setResult(null)}}/>
      <div className="portal-actions"><button className="portal-button" disabled={running||!sql.trim()} onClick={()=>run(sql)}>Run query ▸</button>
        <button disabled={running||sql===starter} onClick={()=>{setSql(starter);run(starter)}}>Reset</button>
      </div>
    </div>
    <div>
      <p className="portal-label">02 / Query output</p>
      <div aria-live="polite">
        {running?<p>Running query…</p>:!result?<p>Run the query to see the results.</p>:"error" in result?<p role="alert">{result.error}</p>:<>
          <div className="portal-results" tabIndex={0} role="region" aria-label="SQL results">
            <table><thead><tr>{result.headers.map((header,index)=><th key={index}>{header}</th>)}</tr></thead>
              <tbody>{result.rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j}>{value}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p>{result.truncated?"First 100 rows":result.rows.length+(result.rows.length===1?" row":" rows")} · Practice data</p>
        </>}
      </div>
    </div>
  </div>
}

export function SkyLab(){
  const [active,setActive]=useState(0)
  return <section className="obsidian" id="skylab"><div className="portal-width">
    <p className="portal-label">04 / Hands-on preview</p>
    <div className="portal-line"><h2>Inside SkyLab</h2><Link to="/labs">Explore SkyLab Workspace →</Link></div>
    <Tabs label="SkyLab preview" items={["Live SQL Lab","Senior Engineer PR Review"]} current={active} onSelect={setActive}>
      {active===0?<SqlPreview/>:<div className="portal-console">
        <div><p className="portal-label">sales.sql · Sample pull request</p>
          <pre>{review.map(line=><code key={line} data-change={line[0]}>{line}{"\n"}</code>)}</pre>
        </div>
        <div><p className="portal-label">Senior reviewer · Feedback</p>
          <h3>Line 3 · Count units</h3><p>One order can include five units. Sum the units column so that order contributes five, instead of one.</p>
          <h3>Line 5 · Exclude returns</h3><p>Filter out returned orders before grouping. Add a test with a returned order and confirm that the total stays the same.</p>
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
  </div></section>
}
