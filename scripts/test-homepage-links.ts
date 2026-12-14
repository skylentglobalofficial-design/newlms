import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { DEFAULT_SITE_CONTENT } from "../src/lib/site-content"
import { resolveHomepageHref, resolveHomepageLinks, visiblePublicLink } from "../src/lib/homepage-links"

const content = structuredClone(DEFAULT_SITE_CONTENT)
assert.equal(resolveHomepageHref("#courses", content), "/#programmes")
assert.equal(resolveHomepageHref("/?public=1#courses", content), "/?public=1#programmes")
assert.equal(resolveHomepageHref("/course/python#curriculum", content), "/course/python#curriculum")
assert.equal(resolveHomepageHref("https://example.com/#skyai", content), "https://example.com/#skyai")
assert.equal(resolveHomepageHref("/#degrees", content, { degrees: false }), "/education")
assert.equal(resolveHomepageHref("/#programmes", content, { courses: false }), "/courses")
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
assert.doesNotMatch(icon,/<image|base64|data:|#007B78/i)
const pwa=JSON.parse(readFileSync("public/manifest.webmanifest","utf8"))
assert.equal(pwa.name,"Skylent — Practical Tech, Data & AI Career Programmes")
assert.equal(pwa.theme_color,"#4C1D95")
assert(pwa.icons.some((item:{src:string})=>item.src==="/favicon.svg?v=royal-purple-20261214"))
const landing=readFileSync("src/pages/founding/FoundingLaunch.tsx","utf8")
assert(landing.includes('PROPOSED_WORKSHOP_DATES="26–27 Dec 2026"'))
assert(landing.includes('PROPOSED_DEPLOYMENT_START="3 Jan 2027"'))
assert(!landing.includes("20–21 Dec 2026"))
console.log("Public metadata, favicon, manifest and proposed workshop dates verified.")

// Exercise the same post-build metadata transformation used by Express, including
// a second pass to detect duplicate titles and social tags on hard refresh.
import { canonicalUrlForPath, injectCanonicalLink, injectOpenGraphMeta } from "../server/src/lib/public-host"
import { CAREER_TIERS, MODULES, WEEKEND_WORKSHOP } from "../src/components/programme/career-marketing"

const description = "Practical tech, data and AI career programmes for grad students and working professionals, plus campus workshops for colleges and TPOs. Explore published curricula, projects and confirmed batches."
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
  assert(page.includes("https://skylent.live/images/"+(route==="/"?"hero-studio":"campus-innovation-hall")+".jpg"))
}
verifyMeta(injectOpenGraphMeta(html,"/business"),true)
import { campusRedirectLocation, CONTACT, FOUNDER_WHATSAPP } from "../server/src/lib/portal-info"
assert.equal(campusRedirectLocation("/business"),"/colleges")
assert.equal(campusRedirectLocation("/business/?utm_source=campus"),"/colleges?utm_source=campus")
for (const path of ["/api/business","/business/courses","/businesses","//business"]) assert.equal(campusRedirectLocation(path),null)
const sitemap=readFileSync("public/sitemap.xml","utf8")
const routes=["/","/colleges","/programmes","/sprint","/labs","/diagnostic","/verify"]
assert.deepEqual(Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g),m=>m[1]),routes.map(path=>"https://skylent.live"+path))
for (const path of routes) assert.equal(canonicalUrlForPath(path),"https://skylent.live"+path)
assert.deepEqual([WEEKEND_WORKSHOP.fee,...CAREER_TIERS.map(t=>t.price)],[499,4999,11999])
assert.equal(WEEKEND_WORKSHOP.title,"2-Day Live Weekend Workshop")
assert.equal(WEEKEND_WORKSHOP.slug,"founding-applied-work-sprint")
assert(content.navigation.every(visiblePublicLink))
assert(content.footer.columns.every(column=>column.links.every(visiblePublicLink)))
for (const href of ["/education","/education?level=pg","/#degrees","https://skylent.live/education"]) {
  assert(!visiblePublicLink({label:"Study",href}))
}
assert(!visiblePublicLink({label:"Degrees",href:"/"}))
const app=readFileSync("src/App.tsx","utf8")
for(const route of [...routes,"/business"])assert(app.includes('path="'+route+'"'),route)
for(const file of ["robots.txt","sitemap.xml","skylent-college-pilot.pdf"])assert(readFileSync("public/"+file).length>0)
const chrome=readFileSync("src/components/CareerPublicChrome.tsx","utf8")
const previews=readFileSync("src/pages/founding/PortalPreviews.tsx","utf8")
for (const [name,id] of [
  ["How It Works","how-it-works"],["What You Get","what-you-get"],["Modules","modules"],
  ["SkyLab","skylab"],["Tuition","tuition"],["2-Day Blueprint","blueprint"],
  ["TPO & NAAC Report","report"],["Campus FAQ","campus-faq"],
]){
  assert(chrome.includes('"'+name+'"')&&chrome.includes('"#'+id+'"'),name)
  assert((landing+previews).includes('id="'+id+'"'),id)
}
for(const target of ["/sprint","/sprint?track=deployment","/programmes","/diagnostic","/skylent-college-pilot.pdf"]) assert((chrome+landing).includes('"'+target+'"'),target)
assert.equal(CONTACT.phone,"6370044001")
assert.equal(FOUNDER_WHATSAPP,"https://wa.me/916370044001")
for (const file of ["src/pages/ContactPage.tsx","server/src/routes/skylent/reva.ts","src/components/CareerPublicChrome.tsx"]) {
  const source=readFileSync(file,"utf8")
  assert(source.includes("FOUNDER_WHATSAPP")&&source.includes("CONTACT.phone"),file)
}
assert.deepEqual(MODULES.map(m=>m.title),["2-Day Live Workshop","Data Analytics & SQL","Data Analytics with Generative AI","Full Stack Engineering (React & Node)","Product Management Foundations"])
assert.deepEqual(MODULES.map(m=>m.id),["01","02","03","04","05"])
for(const m of MODULES){
  assert.equal(m.lessons.length,m.path?6:2)
  assert(m.roles.length && m.capstone)
  assert.equal(readFileSync("public/images/"+m.image+".jpg").readUInt16BE(),0xffd8)
}
for(const label of ["All","Graduates","Working Pros","Live SQL Lab","Senior Engineer PR Review","B.Tech CSE/IT","BCA/MCA","MBA/BBA"])assert((landing+previews).includes('"'+label+'"'),label)
console.log("Both portal navigations, module assets, preview controls and served metadata verified.")
