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

// Declarative WebMCP works without a JS bridge. No fields or submit button are
// needed for this zero-argument GET. Keep the form outside React's replaceable root.
const catalogueTool = `<form toolname="open_skylent_programmes"
  tooldescription="Open the public Skylent catalogue to compare programme fees, durations and curricula."
  method="get" action="/programmes" toolautosubmit></form>`

// A browser bridge can be present before it is ready, or reject registration
// asynchronously. Try each supported API until one succeeds, then stop.
const webMcpScript = `<script>
(() => {
  const tool = ${JSON.stringify(tool)};
  tool.execute = async () => (${JSON.stringify(result).replaceAll("<", "\\u003c")});
  async function registerGuide() {
    try {
      if (navigator.modelContext?.registerTool) {
        await navigator.modelContext.registerTool(tool);
        return true;
      }
    } catch { /* Try the document API. */ }
    try {
      if (document.modelContext?.registerTool) {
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
  registerGuide().then(registered => {
    if (!registered && document.readyState === "loading") {
      window.addEventListener("load", registerGuide, { once: true });
    }
  });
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
    page = page.replace("</head>", () => webMcpScript + "</head>")
      .replace("</body>", () => catalogueTool + "</body>")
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
