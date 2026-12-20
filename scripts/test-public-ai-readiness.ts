import assert from "node:assert/strict"
import { once } from "node:events"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import express from "express"
import { publicAgents, sendPublicGuide } from "../server/src/lib/public-agents.js"
import { publicGuide, siteGuide } from "../server/src/lib/public-guide.js"

const template = readFileSync("index.html", "utf8")
const robots = readFileSync("public/robots.txt", "utf8")
assert.match(robots, /^Content-Signal: search=yes, ai-train=no$/m)
for (const path of ["/login", "/signup", "/dashboard/", "/learn/"]) assert(robots.includes("Disallow: " + path))

const course = {
  slug: "product-management", status: "published", title: "Product Management",
  duration_label: "Self-paced", fee_inr: 6999, short_summary: "Build a portfolio.", course: {},
}
const rows = [
  course,
  { ...course, slug: "analytics-sql", course: undefined, fee_inr: 1 },
  { ...course, slug: "withdrawn", title: "Unreleased", status: "draft" },
  { ...course, slug: "bad/slug", title: "Invalid URL" },
  { ...course, slug: "example", title: "A & B", short_summary: "</script><script>alert(1)</script>\n# Fake" },
]
for (const path of ["/login", "/dashboard/student", "/checkout", "/api/v1/payments", "/programmes/withdrawn", "/programmes/missing"]) {
  assert.equal(publicGuide(path, rows), undefined, path)
}
const sitemap = readFileSync("public/sitemap.xml", "utf8")
for (const [, path, date] of sitemap.matchAll(/<loc>https:\/\/skylent\.live([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/g)) {
  assert.equal(new Date(date).toISOString().slice(0, 10), date)
  if (!path.startsWith("/programmes/")) assert(publicGuide(path), path)
}

process.env.SKYLENT_PUBLIC_MAINTENANCE = "0"
const app = express()
app.use(publicAgents)
app.get(/.*/, (req, res) => {
  const guide = publicGuide(req.path, rows)
  return guide ? sendPublicGuide(req, res, template, req.path, guide) : res.status(404).end()
})
const server = app.listen(0, "127.0.0.1")
await once(server, "listening")
try {
  const address = server.address()
  assert(address && typeof address === "object")
  const base = "http://127.0.0.1:" + address.port
  const get = (path: string, accept = "*/*") => fetch(base + path, { headers: { accept } })
  const response = await get("/")
  assert.match(response.headers.get("content-type")!, /^text\/html/)
  assert.match(response.headers.get("vary")!, /Accept/)
  assert.match(response.headers.get("link")!, /llms\.txt.*server-card\.json.*text\/markdown/)
  const html = await response.text()
  assert.equal(html.match(/<h1\b/g)?.length, 1)
  assert.equal(html.match(/application\/ld\+json/g)?.length, 1)
  const graph = (page: string) => JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1])["@graph"]
  const [org, website, page] = graph(html)
  assert.deepEqual([org["@type"], website["@type"], page["@type"]], ["Organization", "WebSite", "WebPage"])
  assert.match(org.sameAs[0], /^https:\/\/www.linkedin.com\/company\//)
  for (const link of ["/about", "/contact", "/terms", "/privacy", "/programmes"]) assert(html.includes(`href="${link}"`))
  for (const fee of ["₹499", "₹4,999", "₹11,999"]) assert(html.includes(fee))
  for (const accept of ["text/html,text/markdown;q=0.1", "text/markdown;q=0,*/*", "text/*", "*/*"]) {
    assert.match((await get("/", accept)).headers.get("content-type")!, /^text\/html/)
  }
  for (const accept of ["text/html", "text/markdown"]) {
    const catalogue = await get("/programmes", accept)
    assert(catalogue.headers.get("content-type")!.startsWith(accept))
    const content = await catalogue.text()
    assert.match(content, /product-management.*₹6,999/)
    assert.match(content, /analytics-sql.*₹4,999/)
    assert.doesNotMatch(content, /Unreleased|withdrawn|Invalid URL/)
  }
  const md = await get("/", "text/markdown, text/html;q=0.1")
  assert.match(md.headers.get("cache-control")!, /no-store/)
  assert.match(await md.text(), /^# Build real projects/)
  const example = await (await get("/programmes/example")).text()
  assert.doesNotMatch(example, /<script>alert/)
  assert.equal(graph(example)[2]["@type"], "Course")
  assert.match(example, /<h1>A &amp; B<\/h1>/)
  assert.doesNotMatch(await (await get("/programmes/example", "text/markdown")).text(), /<script>|^# Fake/m)

  const guide = await get("/llms.txt")
  assert.match(guide.headers.get("content-type")!, /^text\/plain/)
  assert.equal(await guide.text(), siteGuide)
  assert.match(siteGuide, /^# Skylent\n\n> .+\n\n## /)
  assert((siteGuide.match(/^- \[.+?\]\(https:\/\/skylent\.live\/.+?\): .+$/gm) ?? []).length >= 10)
  // The guide inside #root is replaced on mount. The catalogue tool must survive
  // that replacement, and work even if a browser has no JS registration bridge.
  const forms = [...html.matchAll(/<form\b[^>]*\btoolname="[^"]+"[^>]*>[\s\S]*?<\/form>/g)]
  assert.equal(forms.length, 1)
  const form = forms[0][0]
  const root = html.indexOf('<div id="root">')
  assert(forms[0].index! > html.indexOf("<body>") && forms[0].index! + form.length <= root)
  assert.match(form, /toolname="open_skylent_programmes"/)
  assert.match(form, /tooldescription="[^"]+"/)
  assert.match(form, /action="\/programmes" method="get" toolautosubmit>/)
  assert.match(form, /<input type="search" name="q"[^>]+toolparamdescription=/)
  assert.match(form, /<button type="submit">Search<\/button>/)
  assert.equal(form.match(/<input\b/g)?.length, 1)
  assert.doesNotMatch(form, /formaction|formmethod|checkout|payment/i)
  assert.doesNotMatch(await (await get("/programmes")).text(), /toolname=|registerTool/)
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m => m[1].includes("registerTool"))![1]
  for (const target of ["document", "navigator"]) {
    const registered: {name: string, execute: () => Promise<{content: {text:string}[]}>}[] = []
    runInNewContext(script, { document: {}, navigator: {}, [target]: { modelContext: { registerTool: registered.push.bind(registered) } } })
    assert.equal(registered.length, 1)
    assert.equal(registered[0].name, "get_skylent_guide")
    assert.equal((await registered[0].execute()).content[0].text, siteGuide)
  }
  runInNewContext(script, { document: {}, navigator: {}, window: {} })
  const registered: string[] = []
  const bridge = { registerTool: (tool: { name: string }) => { registered.push(tool.name) } }
  const settle = () => new Promise<void>(resolve => setImmediate(resolve))
  for (const first of [bridge, { registerTool() { throw Error("Not ready") } }, { async registerTool() { throw Error("Not ready") } }]) {
    registered.length = 0
    runInNewContext(script, { navigator: { modelContext: first }, document: { modelContext: bridge }, window: {} })
    await settle()
    assert.deepEqual(registered, ["get_skylent_guide"])
  }
  let onLoad: (() => Promise<boolean>) | undefined
  let onReady: (() => Promise<boolean>) | undefined
  const late: { modelContext?: typeof bridge } = {}
  const window = { addEventListener(event: string, fn: () => Promise<boolean>, options: {once: boolean}) {
    assert.equal(event, "load")
    assert(options.once)
    onLoad = fn
  } }
  registered.length = 0
  const loading = { readyState: "loading", addEventListener(event: string, fn: () => Promise<boolean>, options: {once: boolean}) {
    assert.equal(event, "DOMContentLoaded")
    assert(options.once)
    onReady = fn
  } }
  runInNewContext(script, { document: loading, navigator: late, window })
  await settle()
  assert(onLoad && onReady)
  await onReady()
  assert.equal(registered.length, 0)
  late.modelContext = bridge
  await onLoad()
  assert.deepEqual(registered, ["get_skylent_guide"])
  registered.length = 0
  runInNewContext(script, { document: loading, navigator: late, window })
  await Promise.all([onReady(), onLoad()])
  assert.deepEqual(registered, ["get_skylent_guide"])
  registered.length = 0
  runInNewContext(script, { document: loading, navigator: {}, window })
  Object.assign(loading, { modelContext: bridge })
  await onReady()
  assert.deepEqual(registered, ["get_skylent_guide"])
  await onLoad()
  assert.equal(registered.length, 1)
  const manager = { registerTool(tool: { name: string, naturalLanguageProperties: { description: string } }) {
    registered.push(tool.naturalLanguageProperties.description)
  } }
  runInNewContext(script, { document: {}, navigator: {}, window: { toolManager: manager } })
  await settle()
  assert.match(registered[1], /Skylent pages/)

  // Run the actual fallback from the first HTML script with no external resources
  // or browser bridge. Inspect the tools before DOMContentLoaded and load.
  assert.doesNotMatch(script, /\/webmcp\/polyfill\.js/)
  const navigation: string[] = []
  const topLevel = {
    isSecureContext: true, origin: base,
    location: { assign(url: string) { navigation.push(url) } },
    addEventListener(event: string, fn: () => Promise<boolean>, options: { once: boolean }) {
      if (event === "load") window.addEventListener(event, fn, options)
    },
  }
  type Tool = { name: string, description: string, inputSchema: {type: string} }
  class TestDocument {
    readyState = "loading"
    addEventListener = loading.addEventListener
    get defaultView() { return topLevel }
    declare modelContext: {
      getTools(): Promise<Tool[]>
      executeTool(tool: Tool, input: {q?: string}): Promise<string>
    }
  }
  const doc = new TestDocument()
  Object.assign(topLevel, { top: topLevel, parent: topLevel, document: doc })
  const injected = {}
  const channel = new MessageChannel()
  const context = {
    navigator: injected, document: doc, window: topLevel, Document: TestDocument, isSecureContext: true,
    EventTarget, Event, DOMException, crypto, AbortController, URLSearchParams, URL,
    MessageChannel: function () { return channel },
  }
  try {
    for (const overrides of [
      { navigator: { modelContext: bridge } },
      { document: { ...doc, modelContext: {} } },
      { window: { ...topLevel, top: {} } },
      { window: { ...topLevel, isSecureContext: false, get top(): object { return this } } },
    ]) {
      runInNewContext(script, { ...context, ...overrides })
      assert.equal("modelContext" in TestDocument.prototype, false)
    }
    runInNewContext(script, context)
    const api = doc.modelContext
    const tools = Array.from(await api.getTools())
    assert.deepEqual(tools.map(t => t.name), ["get_skylent_guide", "open_skylent_programmes"])
    assert(tools.every(t => t.description && t.inputSchema.type === "object"))
    assert.equal(JSON.parse(await api.executeTool(tools[0], {})).content[0].text, siteGuide)
    assert.deepEqual(navigation, [])
    await assert.rejects(api.executeTool(tools[1], { q: "x".repeat(121) }))
    await api.executeTool(tools[1], { q: "SQL & AI" })
    await api.executeTool(tools[1], {})
    assert.deepEqual(navigation, ["/programmes?q=SQL+%26+AI", "/programmes"])
    await onReady()
    registered.length = 0
    Object.assign(injected, { modelContext: bridge })
    await onLoad()
    assert.deepEqual(registered, ["get_skylent_guide"])
    assert.equal((await api.getTools()).length, 2)
  } finally {
    channel.port1.close()
    channel.port2.close()
  }

  // A rejected cleanup promise must not become an unhandled page error.
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1])
  const cleanup = scripts.find(s => s.includes("getRegistrations"))!
  const preload = scripts.find(s => s.includes("vite:preloadError"))!
  const deny = async () => { throw new Error("Storage unavailable") }
  for (const denied of [true, false]) {
    const serviceWorker = { getRegistrations: denied ? deny : async () => [{ unregister: deny }] }
    const caches = { keys: denied ? deny : async () => ["old"], delete: deny }
    const location = { hostname: "skylent.live" }
    runInNewContext(cleanup, { navigator: { serviceWorker }, caches, window: { location, caches } })
    await settle()
  }
  runInNewContext(preload, {
    window: { addEventListener: (_event: string, run: () => void) => run() },
    sessionStorage: { getItem: () => { throw new Error("Storage unavailable") } },
  })

  const card = await (await get("/.well-known/mcp/server-card.json")).json()
  assert.equal(card.transport.endpoint, "https://skylent.live/mcp")
  assert.deepEqual(await (await get("/.well-known/mcp.json")).json(), card)
  const post = (body: string, headers = {}) => fetch(base + "/mcp", {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers }, body,
  })
  const rpc = async (method: string, params = {}) => (await post(JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }))).json()
  const init = await rpc("initialize", { protocolVersion: card.protocolVersion })
  assert.deepEqual(init.result.capabilities, card.capabilities)
  assert.equal((await post('{"jsonrpc":"2.0","method":"notifications/initialized"}')).status, 202)
  assert.deepEqual((await rpc("tools/list")).result.tools, card.tools)
  assert.equal(card.tools.length, 1)
  const name = card.tools[0].name
  assert.equal((await rpc("tools/call", { name, arguments: {} })).result.content[0].text, siteGuide)
  assert.equal((await rpc("tools/call", { name, arguments: { url: "/dashboard" } })).error.code, -32602)
  assert.equal((await rpc("tools/call", { name: "enrol" })).error.code, -32602)
  assert.equal((await rpc("other")).error.code, -32601)
  assert.equal((await post("{}", { Origin: "https://example.org" })).status, 403)
  assert.equal((await post("{")).status, 400)
  assert.equal((await post(JSON.stringify({ data: "a".repeat(9000) }))).status, 413)
  assert.equal((await get("/mcp")).status, 405)
  process.env.SKYLENT_PUBLIC_MAINTENANCE = "1"
  for (const path of ["/llms.txt", "/.well-known/mcp/server-card.json", "/mcp"]) assert.equal((await get(path)).status, 503)
  console.log("Passed public HTML, pricing, schema, discovery, Markdown, WebMCP, restricted MCP and maintenance checks")
} finally {
  server.close()
}
