// Loopback-only authenticated QA navigation; never run against production.
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"
const origin=process.env.QA_ORIGIN
assert(origin && new URL(origin).origin===origin && ["127.0.0.1","localhost"].includes(new URL(origin).hostname),"Use an isolated loopback QA origin")
const password=process.env.DEMO_ACCOUNTS_PASSWORD
assert(password && password.length>=12,"Provide the isolated QA password through the environment")
const {chromium}=await import(process.env.HOMEPAGE_PLAYWRIGHT_MODULE?pathToFileURL(process.env.HOMEPAGE_PLAYWRIGHT_MODULE).href:"playwright")
const roles={student:"student",admin:"admin",college:"college",faculty:"teacher"}
const dir="artifacts/launch-readiness"
await mkdir(dir,{recursive:true})
const rows=[]
const browser=await chromium.launch({headless:true})
try {
 for(const [role,account] of Object.entries(roles)) for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390})
  const page=await context.newPage()
  page.setDefaultTimeout(30000)
  const errors=[]
  const record={role,width,tabs:[],errors,controls:[],status:"FAIL"}
  rows.push(record)
  page.on("pageerror",e=>errors.push("pageerror: "+e.name))
  page.on("response",r=>{const u=new URL(r.url());if(u.origin===origin&&u.pathname.startsWith("/api/")&&r.status()>=400)errors.push(r.status()+" "+u.pathname)})
  try{
   await page.goto(origin+"/login")
   await page.locator("#si-email").fill("demo-"+account+"@skylent.invalid")
   await page.locator("#si-password").fill(password)
   const login=page.waitForResponse(r=>r.url()===origin+"/api/v1/auth/login"&&r.request().method()==="POST")
   await page.locator("form.entry-form .entry-submit").click()
   const response=await login
   assert.equal(response.status(),200)
   assert.equal((await response.json()).role,role)
   await page.goto(origin+"/dashboard/"+role)
   const content=page.locator(".auth-shell-content")
   await content.waitFor()
   const desktop=page.locator(".auth-shell-rail--desktop .auth-shell-nav")
   const drawer=page.locator(".auth-shell-rail--drawer .auth-shell-nav")
   const mobile=width===390
   const nav=mobile?drawer:desktop
   if(mobile)await page.getByRole("button",{name:"Open menu",exact:true}).click()
   const labels=await nav.locator(".auth-shell-nav-item").allTextContents()
   if(mobile)await page.getByRole("button",{name:"Open menu",exact:true}).click().catch(()=>{})
   assert(labels.length,"No dashboard navigation")
   for(const [i,label] of labels.entries()){
    try{
     if(mobile && !(await nav.isVisible()))await page.getByRole("button",{name:"Open menu",exact:true}).click()
     await nav.getByRole("button",{name:label.trim(),exact:true}).click()
     await page.waitForLoadState("networkidle")
     await page.evaluate(()=>document.fonts.ready)
     assert.equal(new URL(page.url()).pathname,"/dashboard/"+role)
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Horizontal overflow")
     await page.screenshot({path:dir+"/"+role+"-"+width+"-"+i+".png",fullPage:true})
     const controls=await content.locator("button,a,[role=tab]").evaluateAll(es=>es.filter(e=>e.getClientRects().length).map(e=>({label:(e.getAttribute("aria-label")||e.textContent||"").trim().slice(0,100),disabled:e.hasAttribute("disabled")||e.getAttribute("aria-disabled")==="true"})))
     record.controls.push({tab:label,controls})
     record.tabs.push({label,status:"navigation verified; mutations not exercised"})
    }catch(e){record.tabs.push({label,status:"FAIL",error:String(e).slice(0,250)});errors.push("tab "+label+" failed")}
   }
   assert.equal(errors.length,0)
   record.status="NAVIGATION PASS"
  }catch(e){errors.push(String(e).slice(0,350))}
  finally{await context.close()}
 }
}finally{
 await browser.close()
 await writeFile(dir+"/dashboard-audit.json",JSON.stringify(rows,null,2))
}
assert(rows.every(r=>r.status==="NAVIGATION PASS"),"Authenticated navigation errors; see artifacts/launch-readiness/dashboard-audit.json")
