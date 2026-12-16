import { useEffect, useState, type FormEvent } from "react"
import { apiV1 } from "@/lib/api-base"
import { ensureCsrfToken } from "@/lib/auth-api"
import { audiences, programmeTypes, type Programme } from "../../server/src/lib/programme-schema"
import "./PublicProgrammeEditor.css"
import {useWorkspace} from "./workspace/Workspace"
import {mutate,refreshSite,type Course} from "./workspace/CampusActions"

const endpoint = apiV1()+"/admin/programmes"
const split = (value:string) => value.split("\n").map(line=>line.trim()).filter(Boolean)

function RecordForm({item,saved}:{item?:Programme;saved:(item:Programme)=>void}) {
  const office=useWorkspace<{courses:Course[]}>("/campus/office")
  const [modules,setModules]=useState(item?.curriculum_modules.map((_,i)=>i) ?? [0])
  const [faqs,setFaqs]=useState(item?.faqs.map((_,i)=>i) ?? [0])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState("")
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(!office.data){setError("Teaching courses are unavailable. Reload and retry.");return}
    const form = new FormData(event.currentTarget)
    const value = (key:string)=>String(form.get(key)??"").trim()
    const programme = {
      title:value("title"),slug:value("slug"),category:value("category"),type:value("type"),
      portal:value("portal"),offering:value("offering"),schedule_label:value("schedule"),
      courseId:value("courseId")||null,checkout_enabled:form.has("checkout"),interview_slots:Number(value("interviews")),outcomes_working:split(value("working")),
      audience:form.getAll("audience"),is_featured:form.has("featured"),status:value("status"),
      display_order:Number(value("order")),fee_inr:Number(value("fee")),duration_label:value("duration"),
      next_batch_date:value("date")||null,seat_limit:Number(value("limit"))||null,
      checkout_kind:value("kind")||null,checkout_slug:value("target")||null,
      hero_image_url:value("image"),short_summary:value("summary"),key_outcomes:split(value("outcomes")),
      tools_stack:split(value("tools")),target_roles:split(value("roles")),
      curriculum_modules:modules.map(i=>({title:value("module"+i),period:value("period"+i),topics:split(value("topics"+i)),deliverable:value("deliverable"+i)})),
      capstone_project:{title:value("project"),description:value("brief"),preview_image_url:value("preview")||value("image")},
      faqs:faqs.map(i=>({question:value("question"+i),answer:value("answer"+i)})),
    }
    setBusy(true)
    setError("")
    try {
      const response = await fetch(endpoint+(item?"/"+item.id:""),{
        credentials:"include",method:item?"PUT":"POST",
        headers:{"Content-Type":"application/json","X-CSRF-Token":await ensureCsrfToken()},
        body:JSON.stringify(item?{programme,revision:item.revision}:programme),
      })
      const payload=await response.json()
      if(!response.ok)throw new Error(payload.error||"Save failed.")
      saved(payload.data)
      if(typeof BroadcastChannel!=="undefined"){
        const channel=new BroadcastChannel("skylent-catalogue")
        channel.postMessage("changed")
        channel.close()
      }
    }catch(e){setError(e instanceof Error?e.message:"Unable to save changes.")}
    finally{setBusy(false)}
  }
  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>Listing</legend>
      <label>Title<input name="title" required defaultValue={item?.title}/></label>
      <label>Slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={item?.slug}/></label>
      <label>Programme type<select name="type" defaultValue={item?.type}>{programmeTypes.map(type=><option key={type}>{type}</option>)}</select></label>
      <label>Visible to<select name="portal" defaultValue={item?.portal}><option>individuals</option><option>colleges</option><option>both</option></select></label>
      <label>Category<select name="offering" defaultValue={item?.offering}><option>workshop</option><option>sprint</option><option>career_track</option><option>campus_bootcamp</option></select></label>
      <label>Subject<input name="category" required defaultValue={item?.category}/></label>
      <label>Status<select name="status" defaultValue={item?.status}><option>draft</option><option>published</option></select></label>
      <label>Display order<input type="number" min="0" name="order" defaultValue={item?.display_order??0}/></label>
      <div className="pe-wide">{audiences.map(a=><label className="pe-check" key={a}><input type="checkbox" name="audience" value={a} defaultChecked={item?.audience.includes(a)}/>{a}</label>)}
      <label className="pe-check"><input type="checkbox" name="featured" defaultChecked={item?.is_featured}/>Featured on home</label></div>
      <label className="pe-wide">Summary<textarea required name="summary" defaultValue={item?.short_summary}/></label>
      <label className="pe-wide">Hero image URL<input required name="image" defaultValue={item?.hero_image_url} placeholder="/images/hero-studio.jpg or HTTPS URL"/></label>
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Tuition and enrolment</legend>
      <label>Fee in INR<input required type="number" name="fee" min="0" defaultValue={item?.fee_inr}/></label>
      <label>Schedule<input name="schedule" defaultValue={item?.schedule_label}/></label>
      <label>Mock interviews<input type="number" min={0} max={12} name="interviews" defaultValue={item?.interview_slots??0}/></label>
      <label className="pe-wide">Teaching course<select name="courseId" key={office.data?"ready":"loading"} defaultValue={item?.courseId??""}><option value="">No allocation</option>{office.data?.courses.map(c=><option value={c.id} key={c.id}>{c.title} · {c.slug}</option>)}</select></label>
      <label className="pe-check"><input name="checkout" type="checkbox" defaultChecked={item?.checkout_enabled??false}/>Enable checkout for this listing</label>
      <label>Duration<input name="duration" required defaultValue={item?.duration_label}/></label>
      <label>Next batch date<input name="date" type="date" defaultValue={item?.next_batch_date??""}/></label>
      <label>Seat limit<input name="limit" type="number" min="1" defaultValue={item?.seat_limit??""}/></label>
      <label>Payment target<select name="kind" defaultValue={item?.checkout_kind??""}><option value="">Enquiry only</option><option>course</option><option>program</option><option>workshop</option></select></label>
      <label>Checkout slug<input name="target" defaultValue={item?.checkout_slug??""}/></label>
      <p className="pe-wide">Only link the matching published offer. The listed fee is charged after server validation. Both an eligible checkout target and available seats are required.</p>
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Learning outcomes</legend>
      <label>Outcomes, one per line<textarea required name="outcomes" defaultValue={item?.key_outcomes.join("\n")}/></label>
      <label>Working professional outcomes<textarea name="working" defaultValue={item?.outcomes_working?.join("\n")}/></label>
      <label>Tools, one per line<textarea required name="tools" defaultValue={item?.tools_stack.join("\n")}/></label>
      <label className="pe-wide">Target roles, one per line<textarea name="roles" defaultValue={item?.target_roles.join("\n")}/></label>
    </fieldset>
    {modules.map((i,index)=>{
      const row=item?.curriculum_modules[i]
      return <fieldset key={"m"+i} disabled={busy}>
        <legend>Module {index+1}</legend>
        <label>Module title<input required name={"module"+i} defaultValue={row?.title}/></label>
        <label>Week or hours<input required name={"period"+i} defaultValue={row?.period}/></label>
        <label>Topics, one per line<textarea required name={"topics"+i} defaultValue={row?.topics.join("\n")}/></label>
        <label>Deliverable<textarea required name={"deliverable"+i} defaultValue={row?.deliverable}/></label>
        {modules.length>1&&<button type="button" onClick={()=>setModules(modules.filter(key=>key!==i))}>Remove module {index+1}</button>}
      </fieldset>
    })}
    <button type="button" onClick={()=>setModules([...modules,Math.max(...modules,item?.curriculum_modules.length??0)+1])}>Add module</button>
    <fieldset disabled={busy}>
      <legend>Capstone project</legend>
      <label>Project title<input required name="project" defaultValue={item?.capstone_project.title}/></label>
      <label>Preview image URL<input name="preview" defaultValue={item?.capstone_project.preview_image_url} placeholder="Defaults to hero image"/></label>
      <label className="pe-wide">Project description<textarea name="brief" required defaultValue={item?.capstone_project.description}/></label>
    </fieldset>
    {faqs.map((i,index)=><fieldset key={"f"+i} disabled={busy}>
      <legend>FAQ {index+1}</legend>
      <label>Question<input required name={"question"+i} defaultValue={item?.faqs[i]?.question}/></label>
      <label>Answer<textarea required name={"answer"+i} defaultValue={item?.faqs[i]?.answer}/></label>
      {faqs.length>1&&<button type="button" onClick={()=>setFaqs(faqs.filter(key=>key!==i))}>Remove FAQ {index+1}</button>}
    </fieldset>)}
    <button type="button" onClick={()=>setFaqs([...faqs,Math.max(...faqs,item?.faqs.length??0)+1])}>Add FAQ</button>
    {error&&<p role="alert">{error}</p>}
    <button className="pe-save" disabled={busy} type="submit">{busy?"Saving…":"Save programme"}</button>
  </form>
}

export default function PublicProgrammeEditor(){
  const [rows,setRows]=useState<Programme[]>([])
  const [current,setCurrent]=useState<Programme>()
  const [status,setStatus]=useState("Loading programmes…")
  useEffect(()=>{
    const controller=new AbortController()
    fetch(endpoint,{credentials:"include",cache:"no-store",signal:controller.signal})
      .then(async r=>{if(!r.ok)throw Error();return r.json()})
      .then(({data})=>{setRows(data);setStatus("")})
      .catch(()=>{if(!controller.signal.aborted)setStatus("Cannot load the catalogue. Reload to retry.")})
    return ()=>controller.abort()
  },[])
  async function apply(action:string){
    if(!current||action==="delete"&&!confirm("Delete this draft?"))return
    try{
     const next:Programme[]=await mutate("/admin/programmes/"+current.id+"/action",{action,revision:current.revision})
     setRows(next);setCurrent(next.find(p=>action==="duplicate"?!rows.some(r=>r.id===p.id):p.id===current.id))
     setStatus("Catalogue updated.");refreshSite()
    }catch(e){setStatus(e instanceof Error?e.message:"Update failed.")}
  }
  return <section className="programme-editor">
    <h2>Public programmes</h2>
    <label>Edit listing<select value={current?.id??""} onChange={e=>{setCurrent(rows.find(x=>x.id===e.target.value));setStatus("")}}>
      <option value="">Create a programme</option>
      {rows.map(row=><option value={row.id} key={row.id}>{row.title} · {row.status}</option>)}
    </select></label>
    <div role="status">{status} {current?.status==="published"&&<a href={"/courses/"+current.slug} target="_blank" rel="noreferrer">View public page ↗</a>}</div>
    {current&&<div className="campus-tools">{["duplicate",current.status==="published"?"unpublish":"publish",...(rows.indexOf(current)>0?["up"]:[]),...(rows.indexOf(current)<rows.length-1?["down"]:[]),...(!current.tuition_slot&&current.status==="draft"?["delete"]:[])].map(a=><button key={a} onClick={()=>apply(a)}>{a==="up"?"Move up ↑":a==="down"?"Move down ↓":a[0].toUpperCase()+a.slice(1)}</button>)}</div>}
    <RecordForm key={current?current.id+current.revision:"new"} item={current} saved={row=>{
      setRows(previous=>[row,...previous.filter(x=>x.id!==row.id)].sort((a,b)=>a.display_order-b.display_order||a.slug.localeCompare(b.slug)))
      setCurrent(row)
      setStatus(row.title+" saved as "+row.status+".")
    }}/>
  </section>
}
