import { readFileSync } from "node:fs"
import express, { Router } from "express"
import rateLimit from "express-rate-limit"
import { z } from "zod"
import { discoveryLinks, injectPublicGuide, siteGuide, type publicGuide } from "./public-guide.js"
import { CANONICAL_ORIGIN, canonicalUrlForPath } from "./public-host.js"
import { NO_STORE } from "./security-middleware.js"
import { publicMaintenanceEnabled } from "./public-maintenance.js"

const tool = {
  name: "get_skylent_guide",
  description: "Find public Skylent pages for programme fees, practical labs, campus partnerships, credential verification and learner support.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, openWorldHint: false },
}
const result = { content: [{ type: "text", text: siteGuide }] }

// Use the same public GET filter as the catalogue. Like the skip link, this
// keyboard shortcut enters the viewport on focus. It survives React mounting.
const catalogueTool = `<form id="skylent-programme-search" role="search" toolname="open_skylent_programmes" tooldescription="Search the public Skylent catalogue by skill or topic, or browse all programmes and fees." action="/programmes" method="get" toolautosubmit>
  <label>Search programmes <input type="search" name="q" maxlength="120" toolparamdescription="Optional skill or topic, for example SQL"></label>
  <button type="submit">Search</button>
</form>`

const catalogueStyle = `<style>
#skylent-programme-search{position:fixed;top:8px;left:8px;z-index:2147483647;max-width:calc(100% - 16px);transform:translateY(-150%);background:#fff;color:#0a0a0d;padding:12px;border:1px solid #4c1d95;border-radius:8px}
#skylent-programme-search:focus-within{transform:none}
#skylent-programme-search input{max-width:100%;border:1px solid currentColor;padding:4px}
#skylent-programme-search button{padding:6px 12px;color:#fff;background:#4c1d95}
</style>`

// A renderer can inspect the page before it downloads external scripts. Use the
// same pinned standalone build as /webmcp/polyfill.js, read once at startup.
function readWebMcpPolyfill() {
  try {
    const entry = import.meta.resolve("@w3c/webmcp-polyfill")
    return readFileSync(new URL("./polyfill.js", entry), "utf8").replace(/<\/script/gi, "<\\/script")
  } catch {
    // A missing optional asset must never stop the API or native registration.
    return ""
  }
}
const webMcpPolyfill = readWebMcpPolyfill()

// A browser bridge can be present before it is ready, or reject registration
// asynchronously. Try each supported API until one succeeds, then stop.
const webMcpScript = `<script>
(() => {
  const tool = {
    name: ${JSON.stringify(tool.name)},
    description: ${JSON.stringify(tool.description)},
    inputSchema: ${JSON.stringify(tool.inputSchema)},
    execute: async () => (${JSON.stringify(result).replaceAll("<", "\\u003c")}),
    annotations: ${JSON.stringify(tool.annotations)}
  };
  let fallbackContext;
  async function registerGuide() {
    try {
      if (navigator.modelContext?.registerTool && navigator.modelContext !== fallbackContext) {
        await navigator.modelContext.registerTool(tool);
        return true;
      }
    } catch { /* Try the document API. */ }
    try {
      if (document.modelContext?.registerTool && document.modelContext !== fallbackContext) {
        await document.modelContext.registerTool(tool);
        return true;
      }
    } catch { /* Try the ToolManager API. */ }
    try {
      if (window.toolManager?.registerTool) {
        const { name, description, inputSchema, execute } = tool;
        await window.toolManager.registerTool({ name, execute, naturalLanguageProperties: { description, inputSchema } });
        return true;
      }
    } catch { /* The public catalogue form remains available. */ }
    return false;
  }
  // Retry only failed registrations. An injected bridge may arrive with deferred
  // scripts, or after a slow subresource. Never register a successful tool twice.
  let registration = registerGuide();
  function retry() {
    registration = registration.then(ready => ready || registerGuide());
    return registration;
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", retry, { once: true });
  }
  if (document.readyState && document.readyState !== "complete") {
    window.addEventListener("load", retry, { once: true });
  }

  // Retries alone cannot register a tool on browsers that ship no WebMCP API.
  // Never replace an existing context (including a partial or restricted one).
  if (typeof window === "undefined" || !window.isSecureContext || window.top !== window ||
      "modelContext" in document || "modelContext" in navigator || "toolManager" in window) return;
  try {
    ${webMcpPolyfill}
    // The polyfill cannot discover declarative forms. Start both registrations
    // during parsing so either tool is available independently of the other.
    fallbackContext = document.modelContext;
    void Promise.allSettled([
      fallbackContext.registerTool(tool),
      fallbackContext.registerTool({
        name: "open_skylent_programmes",
        description: "Open the public Skylent catalogue, optionally filtered by skill or topic.",
        inputSchema: {
          type: "object", additionalProperties: false,
          properties: { q: { type: "string", maxLength: 120, description: "Skill or topic, for example SQL" } }
        },
        execute: async ({ q = "" } = {}) => {
          if (typeof q !== "string" || q.length > 120) throw new TypeError("Invalid programme search");
          const target = q ? "/programmes?" + new URLSearchParams({ q }) : "/programmes";
          window.location.assign(target);
          return { content: [{ type: "text", text: "Opening Skylent programmes." }] };
        }
      })
    ]);
  } catch { /* The public GET form still works if the optional API is unavailable. */ }
})();
</script>`

export function sendPublicGuide(
  req: express.Request, res: express.Response, html: string, path: string, guide: NonNullable<ReturnType<typeof publicGuide>>,
) {
  res.vary("Accept")
  res.set("Link", [
    ...discoveryLinks,
    `<${canonicalUrlForPath(path)}>; rel="alternate"; type="text/markdown"`,
  ].join(", "))
  // An ordinary navigation (including */*) must keep getting the original app.
  if (/\btext\/markdown\b/i.test(req.get("Accept") ?? "") && req.accepts(["text/html", "text/markdown"]) === "text/markdown") {
    return res.set("Cache-Control", NO_STORE).type("text/markdown").send(guide.md)
  }
  let page = injectPublicGuide(html, path, guide)
  if (path === "/") {
    // Register before the app bundle and expose a complete form in initial HTML.
    page = page.replace("<title>", () => webMcpScript + "<title>")
      .replace("</head>", () => catalogueStyle + "</head>")
      .replace('<div id="root">', () => catalogueTool + '<div id="root">')
  }
  return res.type("html").send(page)
}

const versions = ["2025-11-25", "2025-06-18", "2025-03-26"]
const serverInfo = { name: "skylent-public-guide", title: "Skylent public guide", version: "1.0.0" }
const capabilities = { tools: { listChanged: false } }
const endpoint = CANONICAL_ORIGIN + "/mcp"
// Expose both the path used by Hostinger and the SEP-1649 discovery path.
const cardPaths = ["/.well-known/mcp/server-card.json", "/.well-known/mcp.json"]
const card = {
  $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
  name: serverInfo.name, version: "1.0", protocolVersion: versions[0], serverInfo,
  description: tool.description, url: endpoint, endpoint,
  transport: { type: "streamable-http", endpoint }, capabilities, tools: [tool],
}

const rpc = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.int()]).optional(),
  method: z.string().min(1),
  params: z.record(z.string(), z.unknown()).optional(),
})
const call = z.object({ name: z.literal(tool.name), arguments: z.strictObject({}).optional() })

// A stateless, JSON-only Streamable HTTP server. One constant public resource,
// no user/session lookup, remote fetches, catalogue writes or tool dispatch by name.
export const publicAgents = Router()
publicAgents.use(["/mcp", ...cardPaths, "/llms.txt"], (req, res, next) => {
  if (publicMaintenanceEnabled(req.hostname, process.env.SKYLENT_PUBLIC_MAINTENANCE)) {
    return res.set({ "Cache-Control": "no-store", "Retry-After": "3600" }).status(503).end()
  }
  next()
})
publicAgents.get("/llms.txt", (_req, res) => res.set("Cache-Control", "public, max-age=300").type("text/plain").send(siteGuide))
publicAgents.get(cardPaths, (_req, res) => res.set("Cache-Control", "public, max-age=300").json(card))
publicAgents.all("/mcp", (req, res, next) => {
  res.set("Cache-Control", "no-store")
  const origin = req.get("Origin")
  if (origin !== undefined && origin !== CANONICAL_ORIGIN && origin !== "https://www.skylent.live") return res.status(403).end()
  if (req.method !== "POST") return res.set("Allow", "POST").status(405).end()
  if (!req.is("application/json")) return res.status(415).end()
  const version = req.get("MCP-Protocol-Version")
  if (version !== undefined && !versions.includes(version)) return res.status(400).end()
  next()
})
publicAgents.post("/mcp",
  rateLimit({ windowMs: 60_000, max: 60, standardHeaders: true, legacyHeaders: false }),
  express.json({ limit: "8kb", inflate: false }),
  (req: express.Request, res: express.Response) => {
    const parsed = rpc.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } })
    const { method, id, params } = parsed.data
    if (id === undefined) return res.status(method.startsWith("notifications/") ? 202 : 400).end()
    const reply = (result: unknown) => res.json({ jsonrpc: "2.0", id, result })
    const invalid = () => res.json({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid params" } })
    switch (method) {
      case "initialize": {
        const version = params?.protocolVersion
        if (typeof version !== "string") return invalid()
        return reply({ protocolVersion: versions.includes(version) ? version : versions[0], serverInfo, capabilities })
      }
      case "ping": return reply({})
      case "tools/list": return reply({ tools: [tool] })
      case "tools/call": return call.safeParse(params).success ? reply(result) : invalid()
      default: return res.json({ jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } })
    }
  },
  ((error, _req, res, next) => {
    if (error.type === "entity.parse.failed") return res.status(400).json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })
    if (error.status === 413) return res.status(413).end()
    if (error.status === 415) return res.status(415).end()
    next(error)
  }) as express.ErrorRequestHandler,
)
