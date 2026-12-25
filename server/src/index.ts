import { workspaceRouter } from "./routes/workspace.js"
import "dotenv/config"
import { existsSync, readFileSync } from "node:fs"
import { dirname, extname, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"

import express from "express"

import { assertProductionEnv, redactSecrets } from "./lib/env.js"
import { describeAiReadiness } from "./lib/skylent-ai/service.js"
import { isWebRoute } from "./lib/web-routes.js"
import { REFUND_ALIASES, REFUND_POLICY, campusRedirectLocation, courseRedirectLocation } from "./lib/portal-info.js"
import { apexRedirectLocation, injectCanonicalLink, injectOpenGraphMeta, programmeSitemap } from "./lib/public-host.js"
import { publicAgents, sendPublicGuide } from "./lib/public-agents.js"
import { publicGuide } from "./lib/public-guide.js"
import { isPublicMarketingPath, publicMaintenanceEnabled, MAINTENANCE_HTML, MAINTENANCE_META } from "./lib/public-maintenance.js"
import { checkMigrationState, decideStartup } from "./lib/migration-guard.js"
import { ensureRevenueCheckout } from "./lib/revenue-batch.js"
import { prisma } from "./lib/prisma.js"
import { isDatabaseUnavailableError, isMissingSchemaError } from "./lib/schema-capabilities.js"
import {
  authCredentialsRateLimit,
  createCorsMiddleware,
  jsonBodyParser,
  NO_STORE,
  securityHeaders,
} from "./lib/security-middleware.js"
import catalogRouter from "./routes/catalog.js"
import healthRouter from "./routes/health.js"
import { webRelease } from "./lib/web-release.js"
import { publicAiHealth } from "./lib/skylent-ai/health.js"
import { adminRouter } from "./routes/admin.js"
import { adminPlatformRouter } from "./routes/admin-platform.js"
import { elixirRouter } from "./routes/elixir.js"
import { practiceAdminRouter } from "./routes/practice-admin.js"
import { practiceRouter } from "./routes/practice.js"
import { adminEmployersRouter } from "./routes/admin-employers.js"
import { adminMediaRouter } from "./routes/admin-media.js"
import { authRouter } from "./routes/auth.js"
import { courseLabs, watchCourseLabs } from "./routes/course-labs.js"
import { lmsRouter } from "./routes/lms.js"
import { skylentAiRouter } from "./routes/skylent-ai.js"
import { labsRouter } from "./routes/labs.js"
import { workplaceRouter } from "./routes/workplace.js"
import { projectsRouter } from "./routes/projects.js"
import { facultyRouter } from "./routes/faculty.js"
import { organisationRouter } from "./routes/organisation.js"
import { collegeRouter } from "./routes/college.js"
import { lmsMaterialsRouter } from "./routes/lms-materials.js"
import { careerRouter } from "./routes/career/index.js"
import { careerRiseRouter } from "./routes/career-rise.js"
import { adminCurriculumRouter } from "./routes/admin-curriculum.js"
import { skylentCertificatesRouter } from "./routes/skylent/certificates.js"
import { skylentEnquiriesRouter } from "./routes/skylent/enquiries.js"
import { revaRouter } from "./routes/skylent/reva.js"
import { eventsRouter } from "./routes/events.js"
import { degreesRouter } from "./routes/degrees.js"
import { paymentsRouter } from "./routes/payments.js"
import { foundingOfferForSlug } from "./lib/founding-offers.js"
import { flagAllowed } from "./lib/portal-settings.js"
import { capabilityRouter } from "./routes/capability.js"
import { siteContentRouter } from "./routes/site-content.js"
import { adminProgramsRouter } from "./routes/admin-programs.js"
import { campus } from "./routes/campus.js"
import { programmeTitle } from "./lib/launch-programmes.js"
import { publicProgrammes, programmeAdmin, catalogRouter as publicCatalog, resolveProgramme, publishedProgrammes } from "./routes/public-programmes.js"

assertProductionEnv()

// Hostinger can run the compiled entry directly, bypassing server.js.
if (process.env.NODE_ENV === "production") {
  process.env.SKYLENT_APPLIED_SPRINT_CHECKOUT ??= "1"
  process.env.SKYLENT_DEPLOYMENT_CHECKOUT ??= "1"
}

const app = express()
const port = Number(process.env.PORT ?? 3000)

app.disable("x-powered-by")

if (process.env.NODE_ENV === "production") {
  const hops = Number(process.env.TRUST_PROXY ?? 1)
  app.set("trust proxy", Number.isFinite(hops) && hops >= 0 ? hops : 1)
}

app.use(securityHeaders)
app.use((request, response, next) => {
  const location = apexRedirectLocation(request.hostname, request.originalUrl)
  if (!location) {
    next()
    return
  }
  const status = request.method === "GET" || request.method === "HEAD" ? 301 : 308
  response.redirect(status, location)
})
// Only the public guide handles MCP, with a smaller body limit and its own origin check.
if (process.env.NODE_ENV === "production") app.use(publicAgents)
app.use(createCorsMiddleware())
app.use(jsonBodyParser())
app.use(express.urlencoded({ extended: true }))
app.use("/api/v1/auth/login", authCredentialsRateLimit)
app.use("/api/v1/auth/signup", authCredentialsRateLimit)
app.use("/api/v1/health", healthRouter)
app.use("/api/v1/catalog", catalogRouter)
app.use("/api/v1/campus", campus)
app.use("/api/v1/public",publicCatalog)
app.use("/api/public/programmes", publicProgrammes)
app.use("/api/v1/admin/programmes", programmeAdmin)
app.use("/api/v1/site-content", siteContentRouter)
app.use("/api/v1/auth", authRouter)
app.use("/api/v1/lms", skylentAiRouter)
app.use("/api/v1/lms/projects", projectsRouter)
app.use("/api/v1/lms/skylab",courseLabs)
app.use("/api/v1/lms", lmsRouter)
app.use("/api/v1/labs/workplace", workplaceRouter)
app.use("/api/v1/labs", labsRouter)
app.use("/api/v1/faculty", facultyRouter)
app.use("/api/v1/workspace", workspaceRouter)
app.use("/api/v1/organisation", organisationRouter)
app.use("/api/v1/college", collegeRouter)
app.use("/api/v1/lms", lmsMaterialsRouter)
app.use("/api/v1/career", careerRouter)
app.use("/api/v1/career-rise", careerRiseRouter)
app.use("/api/v1/admin/curriculum", adminCurriculumRouter)
app.use("/api/v1/admin/programs", adminProgramsRouter)
app.use("/api/v1/admin", adminRouter)
app.use("/api/v1/admin", adminPlatformRouter)
app.use("/api/v1/elixir", elixirRouter)
app.use("/api/v1/admin", practiceAdminRouter)
app.use("/api/v1/practice", practiceRouter)
app.use("/api/v1/admin", adminEmployersRouter)
app.use("/api/v1/admin", adminMediaRouter)
app.use("/api/v1/certificates", skylentCertificatesRouter)
app.use("/api/v1/enquiries", skylentEnquiriesRouter)
app.use("/api/v1/reva", revaRouter)
app.use("/api/v1/events", eventsRouter)
app.use("/api/v1/degrees", degreesRouter)
// This header describes the operator switch only. The payment route still checks
// the listing, event, seat limit, gateway and account setup before quoting a fee.
app.get("/api/v1/payments/offer", (req, res, next) => {
  const { availability, targetKind, targetSlug } = req.query
  if (availability === "1" && targetKind === "workshop" && typeof targetSlug === "string") {
    const offer = foundingOfferForSlug(targetSlug)
    if (offer) res.set("X-Skylent-Checkout", flagAllowed(offer.flag) ? "enabled" : "disabled")
  }
  next()
})
app.use("/api/v1/payments", paymentsRouter)
app.use("/api/v1/capability", capabilityRouter)
app.use("/api", (_request, response) => {
  response.status(404).json({ error: "Not found" })
})

if (process.env.NODE_ENV === "production") {
  const clientDist = resolve(dirname(fileURLToPath(import.meta.url)), "../../dist")
  const publicPages = new Set([
    "/", "/programmes", "/colleges", "/skylab", "/career-os", "/sprint", "/about", "/terms", "/privacy", "/verify",
  ])

  // Before static index.html and the SPA fallback; APIs have already been routed.
  app.use((request, response, next) => {
    if ((request.method === "GET" || request.method === "HEAD") &&
      publicMaintenanceEnabled(request.hostname, process.env.SKYLENT_PUBLIC_MAINTENANCE) &&
      isPublicMarketingPath(request.path)) {
      response.setHeader("Cache-Control", "no-store")
      response.setHeader("Retry-After", "3600")
      response.status(503).type("html").send(MAINTENANCE_HTML)
      return
    }
    next()
  })

  // The raw SPA template has no public guide or WebMCP tools. Keep the
  // homepage alias on the same handler as /, including its original query.
  app.get("/index.html", (request, response) => {
    const query = request.originalUrl.indexOf("?")
    response.redirect(301, "/" + (query < 0 ? "" : request.originalUrl.slice(query)))
  })

  app.get(REFUND_ALIASES, (_request, response) => response.redirect(301, REFUND_POLICY))

  app.get(["/courses", "/courses/:slug"], (request, response, next) => {
    const location = courseRedirectLocation(request.originalUrl)
    if (!location) return next()
    response.redirect(301, location)
  })

  app.get("/team", (request, response) => {
    const query = request.originalUrl.indexOf("?")
    response.redirect(301, "/about" + (query < 0 ? "" : request.originalUrl.slice(query)))
  })

  app.get(["/business", "/campus", "/institutions"], (request, response) => {
    response.redirect(301, campusRedirectLocation(request.originalUrl) ?? "/colleges")
  })

  app.get("/sitemap.xml", async (_request, response) => {
    try {
      const template = readFileSync(resolve(clientDist, "sitemap.xml"), "utf8")
      const items = await publishedProgrammes()
      response.set("Cache-Control", "public, max-age=300").type("application/xml")
        .send(programmeSitemap(template, items))
    } catch {
      response.status(503).set("Retry-After", "60").end()
    }
  })

  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders(response, filePath) {
        if (filePath.endsWith("manifest.webmanifest")) response.setHeader("Content-Type", "application/manifest+json; charset=utf-8")
        if (filePath.endsWith("index.html") || filePath.endsWith("sw.js") || filePath.endsWith("manifest.webmanifest")) {
          response.setHeader("Cache-Control", NO_STORE)
          response.setHeader("Pragma", "no-cache")
          response.setHeader("Expires", "0")
          return
        }
        if (filePath.includes(`${sep}assets${sep}`)) {
          response.setHeader("Cache-Control", "public, max-age=31536000, immutable")
        }
      },
    }),
  )

  // Share concurrent catalogue reads, but never hold the SPA shell for a slow database.
  let reading: ReturnType<typeof publishedProgrammes> | undefined
  function guideListings() {
    reading ??= publishedProgrammes().catch(() => []).finally(() => { reading = undefined })
    return Promise.race([reading, new Promise<[]>(resolve => setTimeout(() => resolve([]), 250).unref())])
  }

  app.get(/^(?!\/api(?:\/|$)).*/, async (request, response, next) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      next()
      return
    }
    const extension = extname(request.path)
    if (extension && extension !== ".html") {
      response.status(404).end()
      return
    }
    const indexPath = resolve(clientDist, "index.html")
    if (!existsSync(indexPath)) {
      next()
      return
    }
    let html = ""
    try {
      html = readFileSync(indexPath, "utf8")
    } catch (error) {
      next(error)
      return
    }
    const maintenance = publicMaintenanceEnabled(request.hostname, process.env.SKYLENT_PUBLIC_MAINTENANCE)
    if (maintenance) {
      html = html.replace("</head>", MAINTENANCE_META + "\n</head>")
    }
    // Inject the requested portal’s preview into the shared HTML before React loads.
    const slug = /^\/programmes\/([^/]+)\/?$/i.exec(request.path)?.[1]
    let item
    let status = isWebRoute(request.path) ? 200 : 404
    if (slug && !/^[a-z0-9-]{1,100}$/.test(slug)) status = 404
    else if (slug) {
      try {
        const resolved = await resolveProgramme(slug)
        item = resolved.item
        if (!item && !resolved.fallback) status = 404
      } catch {
        // Do not tell crawlers to remove a real programme during a DB outage.
        status = 503
        response.set("Retry-After", "60")
      }
    }
    // Only share successful marketing shells. Never cache a draft 404 or a DB outage.
    const path = request.path.replace(/\/$/, "") || "/"
    const marketing = publicPages.has(path) || path.startsWith("/programmes/") || path.startsWith("/colleges/")
    if (marketing && status === 200 && !maintenance && !response.hasHeader("Set-Cookie")) {
      response.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600")
      html = html.replace(/\s*<meta\s+http-equiv="(?:Cache-Control|Pragma|Expires)"[^>]*>/gi, "")
    } else {
      response.setHeader("Cache-Control", NO_STORE)
      response.setHeader("Pragma", "no-cache")
      response.setHeader("Expires", "0")
    }
    const canonicalHtml = injectCanonicalLink(html, request.path)
    const programme = item ? {...item, title:programmeTitle(item)} : null
    const pageHtml = injectOpenGraphMeta(canonicalHtml, request.path, programme)
    if (status === 200 && !maintenance) {
      const listings = item ? [item] : path === "/programmes" ? await guideListings() : []
      const guide = publicGuide(path, listings)
      if (guide) return sendPublicGuide(request, response, pageHtml, path, guide)
    }
    response.status(status).type("html").send(pageHtml)
  })
}

app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
  if (
    error &&
    typeof error === "object" &&
    "type" in error &&
    error.type === "entity.too.large"
  ) {
    response.status(413).json({ error: "Request body too large" })
    return
  }
  const requestId = typeof response.locals?.requestId === "string" ? response.locals.requestId : undefined
  const detail = redactSecrets(error instanceof Error ? error.message : String(error))
  console.error("Unhandled request error:", requestId ? `[requestId=${requestId}] ${detail}` : detail)
  if (response.headersSent) {
    next(error)
    return
  }
  if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
    response.status(503).json({
      error: "This service is temporarily unavailable.",
      code: "unavailable",
      ...(requestId ? { requestId } : {}),
    })
    return
  }
  response.status(500).json({ error: "Internal server error", ...(requestId ? { requestId } : {}) })
})

let server: ReturnType<typeof app.listen> | undefined

async function start(): Promise<void> {
  const state = await checkMigrationState()
  if (decideStartup(state, process.env.SKYLENT_SEPTEMBER_COMPAT) !== "listen") {
    const detail =
      state.status === "unknown"
        ? redactSecrets(state.reason)
        : `Pending: ${state.pending.join(", ") || "none"}. Failed: ${state.failed.join(", ") || "none"}.`
    console.error(
      `Refusing to listen. Database schema is not ready for this release. ${detail} Run \`npx prisma migrate deploy\` before starting the API.`,
    )
    await prisma.$disconnect()
    process.exit(1)
  }
  if (state.status === "pending") {
    console.error("Compatibility listen. Migrations remain pending. Health stays unavailable.")
  }

  if (state.status !== "pending") {
    watchCourseLabs()
    await ensureRevenueCheckout().catch((error) => {
      console.error("[revenue] January workshop batch could not be opened:", error instanceof Error ? error.name : "unknown")
    })
  }
  server = app.listen(port, "0.0.0.0", () => {
    const ai = describeAiReadiness()
    console.log(`API listening on port ${port}`)
    console.log(`AI readiness: ${publicAiHealth()} (${ai.reason}). Release: ${webRelease}`)
  })
}

void start()

let shuttingDown = false
function shutdown(signal: string) {
  if (shuttingDown) return
  shuttingDown = true
  console.log(`Received ${signal}, shutting down`)
  const finish = (closeError?: Error | null) => {
    void prisma.$disconnect().finally(() => {
      process.exit(closeError ? 1 : 0)
    })
  }
  if (!server) {
    finish()
    return
  }
  const timer = setTimeout(() => finish(new Error("shutdown timeout")), 10_000)
  timer.unref()
  server.close((error) => finish(error))
}

process.on("SIGTERM", () => shutdown("SIGTERM"))
process.on("SIGINT", () => shutdown("SIGINT"))
