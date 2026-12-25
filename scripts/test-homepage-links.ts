import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { DEFAULT_SITE_CONTENT } from "../src/lib/site-content"
import { resolveHomepageHref, resolveHomepageLinks, visiblePublicLink } from "../src/lib/homepage-links"

const content = structuredClone(DEFAULT_SITE_CONTENT)
assert.equal(resolveHomepageHref("#courses", content), "/#programmes")
assert.equal(resolveHomepageHref("/?public=1#courses", content), "/?public=1#programmes")
assert.equal(resolveHomepageHref("/course/python#curriculum", content), "/course/python#curriculum")
assert.equal(resolveHomepageHref("https://example.com/#skyai", content), "https://example.com/#skyai")
assert.equal(resolveHomepageHref("/#degrees", content, { degrees: false }), "/education")
assert.equal(resolveHomepageHref("/#programmes", content, { courses: false }), "/programmes")
assert.equal(resolveHomepageHref("#platform-overview", content), "/#platform-overview", "A local dialog link must work from another page")
assert.equal(resolveHomepageHref("/#platform-overview", content), "/#platform-overview")
assert.equal(resolveHomepageHref("/?public=1&campaign=welcome#platform-overview", content), "/?public=1&campaign=welcome#platform-overview")
assert.equal(resolveHomepageHref("#platform-overview", content, {}, "?public=1&subject=design"), "/?public=1#platform-overview", "Overview keeps preview mode without inheriting course filters")
assert.equal(resolveHomepageHref("/#platform-overview", content, {}, "?home=1"), "/?home=1#platform-overview")
assert.equal(resolveHomepageHref("/?public=0#platform-overview", content, {}, "?public=1"), "/?public=0#platform-overview", "An explicit destination query wins")
assert.equal(resolveHomepageHref("/courses", content, {}, "?public=1"), "/courses", "Query inheritance is scoped to the overview")
assert.equal(resolveHomepageHref("/courses#platform-overview", content, {}, "?public=1"), "/courses#platform-overview", "Other routes retain their own anchors")
assert.equal(resolveHomepageHref("https://example.com/#platform-overview", content, {}, "?public=1"), "https://example.com/#platform-overview")
assert.deepEqual(resolveHomepageLinks([{ label: "Overview", href: "#platform-overview" }], content, {}, "?public=1"), [{ label: "Overview", href: "/?public=1#platform-overview" }])

content.sections.skylab.visible = false
content.sections.skyai.visible = false
content.mentors.cards = []
assert.equal(resolveHomepageHref("/#skylab", content), "/labs")
assert.equal(resolveHomepageHref("/#skyai", content), null)
assert.equal(resolveHomepageHref("/#mentors", content), null)
assert.equal(resolveHomepageHref("/#testimonials", content), null)
assert.equal(resolveHomepageHref("/#learner-stories", content), null)
assert.deepEqual(resolveHomepageLinks([
  { label: "Courses", href: "#courses" }, { label: "SkyAI", href: "/#skyai" },
  { label: "Support", href: "/contact" },
], content), [{ label: "Courses", href: "/#programmes" }, { label: "Support", href: "/contact" }])

content.sections.skyai.visible = true
assert.equal(resolveHomepageHref("/#skyai", content), "/#skyai", "Republishing restores the section link")
assert.equal(resolveHomepageHref("/#degrees", content, { degrees: true }), "/#degrees", "A newly published degree restores its home preview link")
content.testimonials.entries.push({ id: "consented-example", name: "Test learner", role: "", course: "", quote: "Test fixture only", image: null, published: true, consentConfirmed: true })
assert.equal(resolveHomepageHref("/#testimonials", content), "/#learner-stories")
assert.equal(resolveHomepageHref("/#learner-stories", content), "/#learner-stories")
console.log("Homepage links: hidden sections, empty data, route fallbacks and republishing verified.")

// Initial HTML is what social crawlers receive; runtime route title is covered in browser CI.
const html=readFileSync("index.html","utf8")
const newTitle="Skylent — Practical Tech, Data &amp; AI Career Programmes"
assert(html.includes("<title>"+newTitle+"</title>"))
assert(html.includes('property="og:title" content="'+newTitle+'"'))
assert(html.includes('name="twitter:title" content="'+newTitle+'"'))
assert(html.includes('/favicon.svg?v=royal-purple-20261214'))
assert(!html.includes('/favicon.svg?v=teal'))
const icon=readFileSync("public/favicon.svg","utf8")
assert(Buffer.byteLength(icon)<3000,"Favicon must stay under 3 KB")
assert.match(icon,/<path [^>]*fill="#4C1D95"[^>]* d="M/)
assert.doesNotMatch(icon,/<image|base64|data:/i)
assert(!icon.toLowerCase().includes("#" + [0, 123, 120].map(v => v.toString(16).padStart(2, "0")).join("")))
assert.match(readFileSync("public/.htaccess","utf8"),/^\s*AddType application\/manifest\+json \.webmanifest\s*$/m)
assert.match(readFileSync("public/.htaccess","utf8"),/^\s*AddCharset utf-8 \.webmanifest\s*$/m)
assert.match(readFileSync("server/src/index.ts","utf8"),/manifest\.webmanifest.*"Content-Type", "application\/manifest\+json; charset=utf-8"/)
assert(!existsSync("public/manifest.webmanifest"), "Hostinger must pass manifest requests to Express")
const pwa=JSON.parse(readFileSync("pwa/manifest.webmanifest","utf8"))
assert.equal(pwa.name,"Skylent — Practical Tech, Data & AI Career Programmes")
assert.equal(pwa.theme_color,"#4C1D95")
assert(pwa.icons.some((item:{src:string})=>item.src==="/favicon.svg?v=royal-purple-20261214"))
const landing=readFileSync("src/pages/founding/FoundingLaunch.tsx","utf8")+readFileSync("src/pages/founding/HomeProgrammes.tsx","utf8")
import { initialProgrammes } from "./fixtures/homepage/programmes"
import { programmeInput } from "../server/src/lib/programme-schema"
import { FOUNDING_OFFERS } from "../server/src/lib/founding-offers"
const records=initialProgrammes()
const workshop=records.find(p=>p.tuition_slot==="workshop")!
assert.equal(workshop.next_batch_date,"2026-12-26") // seed snapshot; live date is applied by ensureRevenueCheckout
assert.equal(records.find(p=>p.tuition_slot==="builder")?.next_batch_date,"2027-01-03")
assert(!/₹(?:500|2,000|10,000|12,000|14,000)|PROPOSED_WORKSHOP_DATES|CAREER_TIERS|MODULES/.test(landing))
assert(!landing.includes("20–21 Dec 2026"))
console.log("Public metadata, favicon, manifest and proposed workshop dates verified.")

// Exercise the same post-build metadata transformation used by Express, including
// a second pass to detect duplicate titles and social tags on hard refresh.
import { canonicalUrlForPath, injectCanonicalLink, programmeSitemap, injectOpenGraphMeta } from "../server/src/lib/public-host"


const description = "Applied education for graduates and working professionals. Learn core fundamentals, frame the problem, audit SkyLab work, and graduate with verifiable proof."
const campusTitle = "AI &amp; Data Bootcamps for Colleges and Universities | Skylent"
const campusDescription = "Host a two-day AI and data bootcamp at ₹0 cost to your college. Students build and deploy a project. TPOs receive a department-wise skill report and evidence for NAAC documentation."
function verifyMeta(source: string, campus=false) {
  const title=campus?campusTitle:newTitle
  const desc=campus?campusDescription:description
  assert.equal(source.match(/<title>/gi)?.length, 1)
  assert(source.includes("<title>"+title+"</title>"))
  for (const name of ["description","og:description","twitter:description","og:title","twitter:title"]) {
    const tags=source.match(new RegExp('<meta\\s+(?:name|property)="'+name+'"[^>]*>',"gi"))
    assert.equal(tags?.length, 1, "Expected a single "+name)
    assert(tags![0].includes('content="'+(name.endsWith("title")?title:desc)+'"'),name)
  }
  assert(source.includes('href="/favicon.svg?v=royal-purple-20261214"'))
  assert(source.includes('name="theme-color" content="#4C1D95"'))
}
verifyMeta(html)
for(const route of ["/","/colleges","/colleges/"]){
  const page=injectOpenGraphMeta(injectCanonicalLink(html,route),route)
  verifyMeta(page,route!=="/")
  verifyMeta(injectOpenGraphMeta(page,route),route!=="/")
  assert(page.includes('property="og:url" content="https://skylent.live'+route+'"'))
  assert(page.includes("https://skylent.live/images/"+(route==="/"?"skylent-skylab":"campus-innovation-hall")+".jpg"))
}
verifyMeta(injectOpenGraphMeta(html,"/business"),true)
import { campusRedirectLocation, courseRedirectLocation, CONTACT, FOUNDER_WHATSAPP } from "../server/src/lib/portal-info"
assert.equal(campusRedirectLocation("/business"),"/colleges")
assert.equal(campusRedirectLocation("/business/?utm_source=campus"),"/colleges?utm_source=campus")
for (const path of ["/api/business","/business/courses","/businesses","//business"]) assert.equal(campusRedirectLocation(path),null)
for (const [from, to] of [
  ["product-management","product-management"], ["data-analytics","data-analytics"],
  ["analytics-sql","analytics-sql"], ["new-published-course","new-published-course"],
  ["full-stack-web", "full-stack-engineering"],
  ["generative-ai", "analytics-generative-ai"],
]) {
  assert.equal(courseRedirectLocation("/courses/" + from + "/?utm_source=qa#curriculum"), "/programmes/" + to + "?utm_source=qa#curriculum")
  assert.equal(canonicalUrlForPath("/courses/" + from), "https://skylent.live/programmes/" + to)
  assert.equal(courseRedirectLocation("/programmes/" + to), null)
}
for (const path of ["/courses/../private", "/api/courses/foo", "/learn/data-analytics", "/courses/generative-ai/extra"]) {
  assert.equal(courseRedirectLocation(path), null)
}
assert.equal(courseRedirectLocation("/courses/?q=sql#offer-analytics-sql"),"/programmes?q=sql#offer-analytics-sql")
assert.equal(canonicalUrlForPath("/courses"),"https://skylent.live/programmes")
const sitemap=readFileSync("public/sitemap.xml","utf8")
const routes=["/","/colleges","/colleges/bootcamps","/colleges/tpo-report","/colleges/rollout","/colleges/contact","/skylab","/programmes","/education","/labs","/career-os","/sprint","/campus-pack","/diagnostic","/verify","/about"]
assert.equal(campusRedirectLocation("/campus/?utm_source=qa"),"/colleges?utm_source=qa")
assert.equal(canonicalUrlForPath("/campus"),"https://skylent.live/colleges")
const slugs=[...records.map(r=>r.slug),"product-management","data-analytics"]
const snapshot = Array.from(sitemap.matchAll(/programmes\/([a-z0-9-]+)<\/loc><lastmod>([0-9-]+)<\/lastmod>/g),
  ([,slug,updated_at]) => ({slug,updated_at}))
assert.equal(programmeSitemap(sitemap,snapshot),sitemap)
const revised=programmeSitemap(sitemap,["new-course","new-course","<invalid>"].map(slug => ({slug,updated_at:new Date("2026-12-16T23:55:00Z")})))
assert(revised.includes("/programmes/new-course</loc><lastmod>2026-12-16</lastmod>"))
assert.equal((revised.match(/<loc>/g)??[]).length,routes.length+1)
assert(revised.includes("/programmes/new-course")&&!revised.includes("/programmes/analytics-sql"))
routes.push(...slugs.sort().map(slug=>"/programmes/"+slug))
assert.deepEqual(Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g),m=>m[1]),routes.map(path=>"https://skylent.live"+path))
for (const [alias, primary] of [
  ["/workshop", "/programmes/weekend-workshop"], ["/workshops", "/programmes/weekend-workshop"],
  ["/labs", "/skylab"], ["/tracks", "/programmes"], ["/certifications", "/programmes"],
]) {
  if (alias !== "/labs") assert(!routes.includes(alias) && routes.includes(primary))
  else assert(routes.includes("/labs") && routes.includes("/skylab"))
  assert.equal(canonicalUrlForPath(alias + "/?from=qa"), "https://skylent.live" + primary)
}
const skyLabDescription = "Try SkyLab live: run real SQL queries in your browser and see how structured mentor project reviews work."
const skyLab = injectOpenGraphMeta(html, "/skylab")
assert(skyLab.includes('<meta name="description" content="' + skyLabDescription + '">'))
assert(skyLab.includes('<meta property="og:description" content="' + skyLabDescription + '">'))
for (const path of routes) {
  assert.equal(canonicalUrlForPath(path), "https://skylent.live" + (path === "/labs" ? "/skylab" : path))
  const programme = records.find(row => path === "/programmes/" + row.slug)
  const head = injectOpenGraphMeta(html, path, programme).split("</head>")[0]
  assert.doesNotMatch(head, /senior engineer|pull request/i, path)
}
assert.deepEqual(records.filter(p=>p.tuition_slot&&p.tuition_slot!=="campus").map(p=>p.fee_inr),[499,4999,11999])
assert.equal(workshop.title,"2-Day Live Weekend Workshop")
assert.equal(workshop.checkout_slug,"founding-applied-work-sprint")
for(const offer of FOUNDING_OFFERS){
  const record=records.find(p=>p.checkout_slug===offer.slug)
  assert.equal(record?.fee_inr,offer.fee)
  assert.equal(record?.title,offer.title)
  assert.equal(record?.duration_label,offer.duration)
}
assert.equal(records.find(p=>p.tuition_slot==="builder")?.seat_limit,20)
for(const tab of ["Live Workshops & Events","builderSprint.title","12-Week Career Track"])assert(landing.includes(tab))
assert(!landing.includes("Advanced Cert / Degree Add-on"))
assert(landing.includes("<ModuleStudio catalogue={catalogue}/>"))
const {id,tuition_slot,revision,updated_at,...fields}=workshop
for(const fee_inr of [0,499,4999,5000,6999,11999,500000]){
  assert(programmeInput.safeParse({...fields,checkout_kind:null,checkout_slug:null,fee_inr}).success)
}
for(const invalid of [{slug:"../draft"},{status:"unlisted"},{fee_inr:-1},{fee_inr:1.25},{fee_inr:500001},{hero_image_url:"javascript:alert(1)"},{curriculum_modules:[]},{checkout_kind:null}]){
  assert.equal(programmeInput.safeParse({...fields,...invalid}).success,false)
}
assert(content.navigation.every(visiblePublicLink))
assert(content.footer.columns.every(column=>column.links.every(visiblePublicLink)))
for (const href of ["/education","/education?level=pg","/#degrees","https://skylent.live/education"]) {
  assert(!visiblePublicLink({label:"Study",href}))
}
assert(!visiblePublicLink({label:"Degrees",href:"/"}))
const app=readFileSync("src/App.tsx","utf8")
for(const route of [...routes.filter(p=>!p.startsWith("/programmes/")), "/programmes/:slug", "/business", "/campus"])assert(app.includes('path="'+route+'"'),route)
for(const file of ["robots.txt","sitemap.xml","skylent-college-pilot.pdf"])assert(readFileSync("public/"+file).length>0)
const chrome=readFileSync("src/components/CareerPublicChrome.tsx","utf8")
const previews=readFileSync("src/pages/founding/PortalPreviews.tsx","utf8")
for (const [name,href] of [
  ["All programmes","/programmes"],["Career Tracks","/tracks"],["Advanced Certifications","/certifications"],
  ["Overview","/colleges"],["Bootcamps","/colleges/bootcamps"],["TPO & NAAC Report","/colleges/tpo-report"],
  ["Rollout","/colleges/rollout"],["Contact","/colleges/contact"],
]){
  assert(chrome.includes('"'+name+'"')&&chrome.includes('"'+href+'"'),name)
  assert(app.includes('path="'+href+'"'),href)
}
assert.equal(canonicalUrlForPath("/team"),"https://skylent.live/about")
for(const [path,title] of [["/about","About Skylent"],["/programmes","Programmes"]]){
  assert(injectOpenGraphMeta(html,path).includes("<title>"+title+" · Skylent</title>"))
}
assert(landing.includes('id="what-you-get"'))
assert(chrome.includes('["Degrees","/education"]') && app.includes('path="/education"'))
for(const id of ["how-it-works","programmes","modules"]){
  assert(landing.includes('id="'+id+'"'), id)
}
assert(chrome.includes("For Colleges &amp; Universities"))
assert(chrome.includes('to="/skylab">SkyLab</NavLink>'))
assert(!chrome.includes('"/diagnostic"'))
for(const target of ["/sprint","/sprint?track=deployment","/programmes","/diagnostic","/skylent-college-pilot.pdf"]) assert((chrome+landing).includes('"'+target+'"'),target)
assert.equal(CONTACT.phone,"6370044001")
assert.equal(FOUNDER_WHATSAPP,"https://wa.me/916370044001")
for (const file of ["src/pages/ContactPage.tsx","server/src/routes/skylent/reva.ts","src/components/CareerPublicChrome.tsx"]) {
  const source=readFileSync(file,"utf8")
  assert(source.includes("FOUNDER_WHATSAPP")&&source.includes("CONTACT.phone"),file)
}
const skills=records.filter(p=>p.type==="skill_course")
assert.deepEqual(skills.map(m=>m.title),["2-Day Live Weekend Workshop","Data Analytics & SQL","Data Analytics with Generative AI","Full Stack Engineering (React & Node)","Product Management Foundations"])
for(const m of records){
  if(m.type==="skill_course"){
    assert.equal(m.curriculum_modules.length,m.tuition_slot==="workshop"?2:6)
    assert(m.target_roles.length)
  }
  assert(m.capstone_project.title&&m.key_outcomes.length&&m.tools_stack.length&&m.faqs.length)
  for(const path of [m.hero_image_url,m.capstone_project.preview_image_url])assert.equal(readFileSync("public"+path).readUInt16BE(),0xffd8)
}
for(const label of ["Live SQL Lab","Structured Mentor Review"])assert(previews.includes('"'+label+'"'),label)
console.log("Portal pages, programme records, controls and served metadata verified.")

for (const [path, title] of [["/terms","Terms &amp; Conditions"],["/privacy","Privacy Policy"],["/labs","Practice Labs"]]) {
  const page=injectOpenGraphMeta(html,path)
  assert(page.includes("<title>"+title+" · Skylent</title>"))
  assert(page.includes('property="og:title" content="'+title+' · Skylent"'))
}
const preview = injectOpenGraphMeta(html,"/programmes/public-preview",{
  title:"Data & SQL $&", short_summary:'Review "</title><script>invalid()</script>"',
  hero_image_url:"https://example.test/photo.jpg?size=wide&v=1",
})
assert(preview.includes("<title>Data &amp; SQL $&amp; · Skylent</title>"))
assert(!preview.includes("<script>invalid()"))
assert(preview.includes('property="og:image" content="https://example.test/photo.jpg?size=wide&amp;v=1"'))

for (const [route, image, width, height] of [
  ["/colleges", "campus-innovation-hall", 960, 540],
  ["/sprint", "hero-studio", 1088, 612],
] as const) {
  const src = "/images/" + image + ".jpg"
  for (const page of [
    injectOpenGraphMeta(html, route),
    injectOpenGraphMeta(html, "/programmes/preview", {title:"Preview",short_summary:"Preview",hero_image_url:src}),
  ]) {
    assert(page.includes('property="og:image" content="https://skylent.live'+src+'"'))
    for (const [axis, size] of Object.entries({width, height})) {
      assert.equal(page.split('property="og:image:'+axis+'"').length, 2)
      assert(page.includes('property="og:image:'+axis+'" content="'+size+'"'))
    }
  }
}
assert(!preview.includes('property="og:image:width"'), "Unknown uploads must not inherit the previous image dimensions")
