import { useEffect, useState, type FormEvent } from "react"
import { notifyPublicCatalogueChange } from "@/lib/catalogue-updates"
import { apiV1 } from "@/lib/api-base"
import { ensureCsrfToken } from "@/lib/auth-api"
import { audiences, programmeImage, programmeTypes, type Programme } from "../../server/src/lib/programme-schema"
import "./PublicProgrammeEditor.css"

const endpoint = apiV1()+"/admin/programmes"
const split = (value:string) => value.split("\n").map(line=>line.trim()).filter(Boolean)

function announceChange() {
  notifyPublicCatalogueChange("courses")
  if(typeof BroadcastChannel!=="undefined"){
    const channel=new BroadcastChannel("skylent-catalogue")
    channel.postMessage("changed")
    channel.close()
  }
}

function RecordForm({item,saved,busy,setBusy}:{item?:Programme;saved:(item:Programme)=>void;busy:boolean;setBusy:(busy:boolean)=>void}) {
  const [modules,setModules]=useState(item?.curriculum_modules.map((_,i)=>i) ?? [0])
  const [faqs,setFaqs]=useState(item?.faqs.map((_,i)=>i) ?? [0])
  const [error,setError]=useState("")
  const [hero,setHero]=useState(item?.hero_image_url ?? "")
  const [file,setFile]=useState<File>()
  const [preview,setPreview]=useState("")
  const [failed,setFailed]=useState("")
  useEffect(()=>{
    if (!file) { setPreview(""); return }
    const url=URL.createObjectURL(file)
    setPreview(url)
    return ()=>URL.revokeObjectURL(url)
  },[file])
  const validUrl=!hero.trim() || programmeImage.safeParse(hero).success
  const src=file ? preview : validUrl ? hero.trim() : ""
  const broken=!!src && failed===src
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (key:string)=>String(form.get(key)??"").trim()
    const programme = {
      title:value("title"),slug:value("slug"),category:value("category"),type:value("type"),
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
      if(file) {
        const upload=await fetch(endpoint+"/hero",{
          credentials:"include",method:"POST",body:file,
          headers:{"X-CSRF-Token":await ensureCsrfToken()},
        })
        const result=await upload.json()
        if(!upload.ok)throw new Error(result.error || "Unable to upload the hero image.")
        programme.hero_image_url=result.url
        if(!value("preview"))programme.capstone_project.preview_image_url=result.url
        setHero(result.url)
        setFile(undefined)
      }
      const response = await fetch(endpoint+(item?"/"+item.id:""),{
        credentials:"include",method:item?"PUT":"POST",
        headers:{"Content-Type":"application/json","X-CSRF-Token":await ensureCsrfToken()},
        body:JSON.stringify(item?{programme,revision:item.revision}:programme),
      })
      const payload=await response.json()
      if(!response.ok)throw new Error(payload.error||"Save failed.")
      saved(payload.data)
      announceChange()
    }catch(e){setError(e instanceof Error?e.message:"Unable to save changes.")}
    finally{setBusy(false)}
  }
  return <form onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>Listing</legend>
      <label>Title<input name="title" required defaultValue={item?.title}/></label>
      <label>Slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={item?.slug}/></label>
      <label>Programme type<select name="type" defaultValue={item?.type}>{programmeTypes.map(type=><option key={type}>{type}</option>)}</select></label>
      <label>Category<input name="category" required defaultValue={item?.category}/></label>
      <label>Status<select key={item?.status} name="status" defaultValue={item?.status}><option>draft</option><option>published</option></select></label>
      <label>Display order<input type="number" min="0" name="order" defaultValue={item?.display_order??0}/></label>
      <div className="pe-wide">{audiences.map(a=><label className="pe-check" key={a}><input type="checkbox" name="audience" value={a} defaultChecked={item?.audience.includes(a)}/>{a}</label>)}
      <label className="pe-check"><input type="checkbox" name="featured" defaultChecked={item?.is_featured}/>Featured on home</label></div>
      <label className="pe-wide">Summary<textarea required name="summary" defaultValue={item?.short_summary}/></label>
      <label>Hero image URL<input name="image" value={file ? "" : hero} placeholder="/images/hero-studio.jpg or HTTPS URL"
        onChange={e=>{setHero(e.target.value); setFile(undefined); setFailed("")}}/></label>
      <label>Upload hero image (up to 5 MB)
        <input type="file" key={file ? "selected" : "empty"} accept=".jpg,.jpeg,.png,.webp" onChange={e=>{
          const selected=e.target.files?.[0]
          if(!selected)return
          if(!/\.(jpe?g|png|webp)$/i.test(selected.name) || !["image/jpeg","image/png","image/webp"].includes(selected.type) || selected.size>5*1024*1024) {
            e.target.value=""
            setError("Choose a JPEG, PNG or WebP file up to 5 MB.")
            return
          }
          setError(""); setFailed(""); setFile(selected)
        }}/>
      </label>
      {file&&<button type="button" onClick={()=>setFile(undefined)}>Remove {file.name}</button>}
      {src&&!broken&&<img key={src} src={src} alt="Hero preview" referrerPolicy="no-referrer" style={{width:"100%",maxHeight:200,objectFit:"contain"}} onError={()=>setFailed(src)}/>}
      {(!validUrl&&!file || broken)&&<p role="alert" className="pe-wide">Image could not load. Choose a valid image or paste a direct HTTPS image URL.</p>}
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Tuition and enrolment</legend>
      <label>Fee in INR<input required type="number" name="fee" min="0" max="500000" step="1" defaultValue={item?.fee_inr} readOnly={!!item?.tuition_slot}/></label>
      <label>Duration<input name="duration" required defaultValue={item?.duration_label}/></label>
      <label>Next batch date<input name="date" type="date" defaultValue={item?.next_batch_date??""}/></label>
      <label>Seat limit<input name="limit" type="number" min="1" defaultValue={item?.seat_limit??""}/></label>
      <label>Payment target<select name="kind" defaultValue={item?.checkout_kind??""}><option value="">Enquiry only</option><option>course</option><option>program</option><option>workshop</option></select></label>
      <label>Checkout slug<input name="target" defaultValue={item?.checkout_slug??""}/></label>
      <p className="pe-wide">Only link the matching published offer. A listing cannot enable payments or override the server fee.</p>
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Learning outcomes</legend>
      <label>Outcomes, one per line<textarea required name="outcomes" defaultValue={item?.key_outcomes.join("\n")}/></label>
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
    <button className="pe-save" disabled={busy || (!!file && broken)} type="submit">{busy?"Saving…":"Save programme"}</button>
  </form>
}

export default function PublicProgrammeEditor(){
  const [rows,setRows]=useState<Programme[]>([])
  const [selected,setSelected]=useState("")
  const current=rows.find(row=>row.id===selected)
  const [busy,setBusy]=useState(false)
  const [pending,setPending]=useState("")
  const [toast,setToast]=useState("")
  const [failure,setFailure]=useState("")
  useEffect(()=>{
    if (!toast) return
    const timer=window.setTimeout(()=>setToast(""),4500)
    return ()=>window.clearTimeout(timer)
  },[toast])

  async function toggle(row:Programme) {
    if (busy || pending) return
    const next=row.status==="published"?"draft":"published"
    setPending(row.id)
    setFailure("")
    setToast("")
    setStatus("")
    try {
      const response=await fetch(endpoint+"/"+row.id+"/status",{
        method:"PATCH", credentials:"include",
        headers:{"Content-Type":"application/json","X-CSRF-Token":await ensureCsrfToken()},
        body:JSON.stringify({revision:row.revision,status:next}),
      })
      const {data,error}=await response.json()
      if (!response.ok || data?.id!==row.id || data.status!==next) throw Error(error||"Could not confirm the status. Reload to check.")
      setRows(previous=>previous.map(item=>item.id===row.id?data:item))
      setToast(row.title+(next==="published"?" published.":" moved to draft."))
      announceChange()
    } catch (error) {
      setFailure(row.title+" — "+(error instanceof Error?error.message:"Reload to check the status."))
    } finally {
      setPending("")
    }
  }
  const [status,setStatus]=useState("Loading programmes…")
  useEffect(()=>{
    const controller=new AbortController()
    fetch(endpoint,{credentials:"include",cache:"no-store",signal:controller.signal})
      .then(async r=>{if(!r.ok)throw Error();return r.json()})
      .then(({data})=>{setRows(data);setStatus("")})
      .catch(()=>{if(!controller.signal.aborted)setStatus("Cannot load the catalogue. Reload to retry.")})
    return ()=>controller.abort()
  },[])
  return <section className="programme-editor">
    <h2>Public programmes</h2>
    {rows.length>0&&<>
      <p>Visibility applies to the saved listing. It does not open checkout.</p>
      <ul className="pe-list" aria-label="Programme visibility">
        {rows.map(row=>{
          const live=row.status==="published"
          const label=live?"Move to draft":"Publish"
          return <li key={row.id}>
            <div><strong>{row.title}</strong><small>/{row.slug}</small></div>
            <span className="pe-badge" data-live={live}>{live?"Published":"Draft"}</span>
            <button type="button" disabled={busy||!!pending} aria-busy={pending===row.id}
              aria-label={label+" · "+row.title} onClick={()=>toggle(row)}>
              {pending===row.id?"Updating…":label}
            </button>
          </li>
        })}
      </ul>
    </>}
    {toast&&<div className="pe-toast" role="status">{toast}</div>}
    {failure&&<div className="pe-toast" role="alert">{failure}<button type="button" onClick={()=>setFailure("")}>Dismiss</button></div>}
    <label>Edit listing<select value={selected} disabled={busy||!!pending} onChange={e=>{setSelected(e.target.value);setStatus("")}}>
      <option value="">Create a programme</option>
      {rows.map(row=><option value={row.id} key={row.id}>{row.title} · {row.status}</option>)}
    </select></label>
    <div role="status">{status} {current?.status==="published"&&<a href={"/programmes/"+current.slug} target="_blank" rel="noreferrer">View public page ↗</a>}</div>
    <RecordForm key={selected||"new"} item={current} busy={busy||!!pending} setBusy={setBusy} saved={row=>{
      setRows(previous=>[row,...previous.filter(x=>x.id!==row.id)])
      setSelected(row.id)
      setFailure("")
      setStatus(row.title+" saved as "+row.status+".")
    }}/>
  </section>
}
