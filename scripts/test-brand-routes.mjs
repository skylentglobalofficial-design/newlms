// Run against the compiled web server with a disposable enrolled student.
// Set STUDENT_SMOKE_ORIGIN, STUDENT_SMOKE_EMAIL, STUDENT_SMOKE_PASSWORD.
// BRAND_PUBLIC_ONLY=1 runs just the anonymous checks after deployment.
import assert from "node:assert/strict"
import { readFile, mkdir, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"

const { STUDENT_SMOKE_ORIGIN: origin, STUDENT_SMOKE_EMAIL: email, STUDENT_SMOKE_PASSWORD: password,
  HOMEPAGE_PLAYWRIGHT_MODULE: runner, BRAND_ARTIFACT_DIR: dir, BRAND_PUBLIC_ONLY: publicOnly } = process.env
assert(origin && new URL(origin).origin===origin)
assert(origin==="https://skylent.live" || ["localhost","127.0.0.1"].includes(new URL(origin).hostname))
if(publicOnly!=="1")assert(email && password,"Provide an isolated QA student")
const out=resolve(dir||"artifacts/brand-routes")
await mkdir(out,{recursive:true})
const xml=await readFile("public/sitemap.xml","utf8")
const publicPaths=[...xml.matchAll(/<loc>https:\/\/skylent\.live([^<]*)<\/loc>/g)].map(m=>m[1])
assert.equal(new Set(publicPaths).size,publicPaths.length)
assert.equal(publicPaths.filter(path=>!path.startsWith("/programmes/")).length,13)
assert(publicPaths.includes("/programmes/analytics-sql") && publicPaths.includes("/programmes/product-management"))
assert(publicPaths.includes("/career-os"))
for (const alias of ["/workshop", "/labs", "/tracks", "/certifications"]) assert(!publicPaths.includes(alias))
const {chromium}=await import(runner?pathToFileURL(runner).href:"playwright")
const browser=await chromium.launch({headless:true})
const report=[]
const broken=[]
const seen=new Set()
const links=new Map()
const families=["Plus Jakarta Sans","JetBrains Mono","Inter"]
const captures=new Set(["/","/colleges","/programmes","/skylab","/diagnostic","/dashboard/student"])
const sitemapRoutes=new Set(publicPaths)
const widths=[1440,390]

function watch(page) {
  const errors=[]
  page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text().slice(0,180))})
  page.on("pageerror",error=>errors.push("Exception "+error.message.slice(0,160)))
  page.on("response",r=>{ if(r.status()>=400)errors.push(r.status()+" "+new URL(r.url()).pathname) })
  return errors
}

async function settle(page) {
  await page.waitForLoadState("networkidle")
  return page.evaluate(async names=>{
    await document.fonts.ready
    const images=[...document.images]
    await Promise.all(images.map(i=>{i.loading="eager";return i.decode().catch(()=>null)}))
    const fonts=await Promise.all(names.map(async name=>{
      const spec='16px "' +name+'"'
      const faces=await document.fonts.load(spec)
      return faces.length>0 && faces.every(f=>f.status==="loaded") && document.fonts.check(spec)
    }))
    const h=document.querySelector("h1")
    const heading=h&&getComputedStyle(h)
    const anchors=[...document.querySelectorAll("a[href]")].map(a=>a.href)
    return {fonts,images:images.length,badImages:images.filter(i=>!i.naturalWidth).map(i=>i.pathname||i.getAttribute("src")),
      overflow:Math.max(0,document.documentElement.scrollWidth-window.innerWidth),
      heading:heading?.fontFamily,balance:heading?.textWrapStyle,anchors}
  },families)
}

async function inspect(page,width,path,errors) {
  const result=await settle(page)
  const {anchors,...stats}=result
  const row={path,width,...stats,errors}
  report.push(row)
  try {
    assert.equal(new URL(page.url()).pathname,path)
    assert.equal(stats.overflow,0)
    assert.deepEqual(stats.badImages,[])
    assert(stats.fonts.every(Boolean),"Missing font face")
    assert.match(stats.heading||"",/Plus Jakarta Sans/)
    assert.equal(stats.balance,"balance")
    if(sitemapRoutes.has(path)){
      const campus=path.startsWith("/colleges")
      const strip=page.locator(".portal-strip nav")
      assert.deepEqual(await strip.locator("a").allTextContents(),["For Individuals","For Colleges & Universities"])
      assert.equal(await strip.locator("[aria-current=page]").getAttribute("href"),campus?"/colleges":"/")
      assert.equal(await page.locator(".portal-nav").evaluate(el=>getComputedStyle(el).position),"sticky")
      assert.deepEqual(await page.locator("#portal-links a").allTextContents(),campus?
        ["Overview","Bootcamps","TPO & NAAC Report","Rollout","Contact"]:
        ["How It Works","What You Get","Modules","SkyLab","Tuition","Skill Check"])
      assert.equal(await page.locator(".portal-nav .portal-button").textContent(),campus?"Campus Proposal":"Reserve · ₹499")
      const footer=await page.locator(".career-footer").innerText()
      for(const item of ["Skylent Global Private Limited","Patia, Bhubaneswar, Odisha 751024","ceo@skylent.live","support@skylent.live","+91 6370044001","No job guarantee — outcomes depend on shipped work and interview readiness"])assert(footer.includes(item),item)
      assert(anchors.some(href=>href==="https://wa.me/916370044001"))
      assert(anchors.filter(href=>/wa\.me|whatsapp\.com/.test(href)).every(href=>href.split("?")[0]==="https://wa.me/916370044001"))
      if(width===390) {
        const launcher=page.locator(".sia-launcher")
        const nav=page.locator(".skylent-mobile-tabbar")
        if(await launcher.isVisible() && await nav.isVisible()){
          const icon=await launcher.boundingBox()
          assert(icon.y+icon.height+8<=(await nav.boundingBox()).y,"Career guide overlaps mobile navigation")
        }
        const footerLink=page.locator(".career-footer a").last()
        await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
        assert(await footerLink.evaluate(el=>{
          const r=el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }),"Footer link covered")
        await page.evaluate(()=>window.scrollTo(0,0))
      }
    }
    if(path==="/"&&width===390){
      const boxes=await page.locator("#hero .portal-actions>*").evaluateAll(nodes=>nodes.map(el=>{
        const r=el.getBoundingClientRect()
        return [r.y,r.height,el.innerText.trim()]
      }))
      assert.deepEqual(boxes[0].slice(0,2),boxes[1].slice(0,2))
      assert.deepEqual(boxes.map(b=>b[2]),["Explore Programmes →","Free 2-Min Skill Check"])
      await page.locator(".portal-proof a").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}))
      const proof=await page.locator(".portal-proof a").boundingBox()
      const bar=await page.locator(".skylent-mobile-tabbar").boundingBox()
      assert(proof.y+proof.height+24<=bar.y,"Trust strip clearance")
    }
    if(path==="/colleges"){
      assert(await page.locator(".campus-title span").evaluate(el=>{
        const range=new Range()
        range.selectNodeContents(el.firstChild)
        const first=range.getBoundingClientRect()
        const second=el.querySelector("em").getClientRects()[0]
        return Math.abs(first.y-second.y)<first.height/2
      }),"Orphan for")
    }
  } catch(e){errors.push(e.message.slice(0,320))}
  for(const href of anchors){
    const url=new URL(href,origin)
    if(url.origin!==origin)continue
    const target=url.pathname+url.search+url.hash
    if(!links.has(target))links.set(target,path)
  }
  if(captures.has(path)||dir) {
    const file=width+"-"+(path==="/"?"individuals":path.slice(1).replaceAll("/","-"))+".png"
    await page.screenshot({path:resolve(out,file),animations:"disabled"})
  }
  console.log(errors.length?"FAIL":"PASS",width,path,errors.join(" | "))
  seen.add(path)
}

async function run(width){
  const mobile=width===390
  const context=await browser.newContext({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile})
  try{
    for(const path of [...publicPaths,"/login"]){
      const page=await context.newPage()
      const errors=watch(page)
      const r=await page.goto(origin+path,{waitUntil:"domcontentloaded"})
      assert.equal(r.status(),200,path)
      await page.locator("h1").first().waitFor()
      await inspect(page,width,path,errors)
      if(path==="/login"&&publicOnly!=="1"){
        await page.locator("#si-email").fill(email)
        await page.locator("#si-password").fill(password)
        await page.locator("form.entry-form .entry-submit").click()
        await page.waitForURL(origin+"/dashboard/student")
        await page.locator(".student-heading-action").waitFor()
        await inspect(page,width,"/dashboard/student",watch(page))
        const signedIn=[...links].filter(([,source])=>source==="/dashboard/student")
        const studentPage=await context.newPage()
        for (const [target] of signedIn) {
          const r=await studentPage.goto(origin+target,{waitUntil:"domcontentloaded"})
          if(r)assert(r.ok())
          if(target.startsWith("/dashboard/student")){
            const id=new URL(origin+target).hash.slice(1)
            if(id)await studentPage.waitForFunction(key=>!!document.getElementById(key),id)
          }
          await studentPage.waitForLoadState("networkidle")
          assert.doesNotMatch(new URL(studentPage.url()).pathname,/login/)
          assert.doesNotMatch(await studentPage.locator("body").innerText(),/page not found|lesson not found|course not found/i)
          seen.add(target)
        }
        await studentPage.close()
        if(mobile)await page.getByRole("button",{name:"Open menu",exact:true}).click()
        const rail=page.locator(mobile?".auth-shell-rail--drawer.is-open":".auth-shell-rail--desktop")
        await rail.getByRole("button",{name:"Sign out",exact:true}).click()
        await page.waitForURL(origin+"/login")
        await page.waitForLoadState("networkidle")
      }
      await page.close()
    }
  } finally {await context.close()}
}

async function checkLinks(){
  // Resolve each unique destination, including fragments on client-routed pages.
  // A 200 response from the SPA alone cannot distinguish a missing programme.
  const targets=new Map()
  for (const [target,source] of links){
    if(seen.has(target))continue
    const url=new URL(target,origin)
    const path=url.pathname+url.search
    const list=targets.get(path)||[]
    list.push({source,target,id:decodeURIComponent(url.hash.slice(1))})
    targets.set(path,list)
  }
  const queue=[...targets]
  async function check(){
    const page=await browser.newPage()
    while(queue.length){
      const [path,entries]=queue.shift()
      try{
        if(/\.(pdf|svg|png|webmanifest|xml|txt)($|\?)/.test(path)){
          const r=await page.request.get(origin+path)
          assert(r.ok()&&!r.headers()["content-type"].includes("text/html"))
          continue
        }
        const r=await page.goto(origin+path,{waitUntil:"load"})
        assert(r.ok(),String(r.status()))
        await page.waitForFunction(()=>document.querySelector('h1') || document.querySelector('main')?.innerText.trim().length>10)
        if(/^\/(course|programmes|courses)\//.test(path))await page.locator(".pc-detail h1,.pld h1").first().waitFor()
        for(const {id} of entries){
          if(id)await page.waitForFunction(key=>!!document.getElementById(key),id,{timeout:6000})
        }
        const text=await page.locator("body").innerText()
        assert(text.trim()&&!/page not found|we couldn.t find this page|this programme is not published|not in the catalogue|404 ·/i.test(text),"Missing page")
      }catch(e){broken.push({path,error:e.message.slice(0,140)})}
    }
    await page.close()
  }
  await Promise.all([check(),check(),check()])
}
try{
  for(const width of widths)await run(width)
  await checkLinks()
  console.log("Internal destinations",links.size,"broken",broken)
  assert.equal(report.length,publicOnly==="1"?32:34)
  assert(report.every(r=>r.errors.length===0),"Browser or layout errors")
  assert.deepEqual(broken,[])
}finally{
  await writeFile(resolve(out,"results.json"),JSON.stringify({report,links:[...links.keys()],broken},null,2))
  await browser.close()
}
