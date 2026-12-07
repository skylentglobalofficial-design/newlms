/**
 * Public website CMS regression checks. Run: npx tsx scripts/test-site-content.ts
 * Uses the real schemas, store functions and route middleware with an in-memory SQL adapter.
 * No database, HTTP listener, browser or live configuration is accessed.
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  DEFAULT_SITE_CONTENT, PUBLIC_SITE_CONTENT_KEY, SiteContentConflictError,
  defaultSiteContentSnapshot, isSafeSiteContentUrl, publicSiteContentSnapshot, readSiteContent, siteContentSchema, writeSiteContent,
  type SiteContentDatabase,
} from "../server/src/lib/public-site-content.ts"

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const serverSource = readFileSync(new URL("../server/src/lib/public-site-content.ts", import.meta.url), "utf8")
const browserSource = readFileSync(new URL("../src/lib/site-content.ts", import.meta.url), "utf8")
assert.equal(
  serverSource.split("// This module has no Prisma import")[0].trim(),
  browserSource.split('import { apiV1 }')[0].trim(),
  "Browser and server validation/defaults must stay identical",
)
assert.deepEqual(siteContentSchema.parse(DEFAULT_SITE_CONTENT), DEFAULT_SITE_CONTENT)
assert.equal(DEFAULT_SITE_CONTENT.announcement, null)
assert.equal(DEFAULT_SITE_CONTENT.companyLogos.entries.length, 0)
assert.equal(DEFAULT_SITE_CONTENT.testimonials.entries.length, 0, "New sites must not invent learner reviews")
assert(!DEFAULT_SITE_CONTENT.footer.columns.some((column) => column.links.some((link) => /₹/.test(link.label))))

// A pre-extension publication hydrates new fields without replacing deliberately authored content.
const legacy = clone(DEFAULT_SITE_CONTENT) as Record<string, any>
for (const key of ["platformOverview", "labCatalogue", "aiFeatures", "testimonials"]) delete legacy[key]
legacy.hero.line1 = "Our published headline"
legacy.sections.skylab.description = "An intentionally customised description."
legacy.labPreview.title = "Our own project sample"
const hydrated = siteContentSchema.parse(legacy)
assert.equal(hydrated.hero.line1, legacy.hero.line1)
assert.equal(hydrated.sections.skylab.description, legacy.sections.skylab.description)
assert.equal(hydrated.labPreview.title, legacy.labPreview.title)
assert.deepEqual(hydrated.labCatalogue, DEFAULT_SITE_CONTENT.labCatalogue)
assert.deepEqual(hydrated.aiFeatures, DEFAULT_SITE_CONTENT.aiFeatures)
assert.deepEqual(hydrated.testimonials.entries, [])
hydrated.labCatalogue.entries[0].name = "Unsaved local edit"
assert.equal(DEFAULT_SITE_CONTENT.labCatalogue.entries[0].name, "Web development", "Hydration must not let one editor mutate defaults for another")
const emptyCollections = clone(DEFAULT_SITE_CONTENT)
emptyCollections.labCatalogue.entries = []
assert.deepEqual(siteContentSchema.parse(emptyCollections).labCatalogue.entries, [], "An intentionally cleared catalogue must stay empty")

const noDestination = clone(DEFAULT_SITE_CONTENT)
delete noDestination.labCatalogue.entries.find((entry) => entry.status === "available")!.href
assert(!siteContentSchema.safeParse(noDestination).success, "An available lab requires a destination")
const duplicateLab = clone(DEFAULT_SITE_CONTENT)
duplicateLab.labCatalogue.entries[1].id = duplicateLab.labCatalogue.entries[0].id
assert(!siteContentSchema.safeParse(duplicateLab).success)
const duplicateStep = clone(DEFAULT_SITE_CONTENT)
duplicateStep.platformOverview.steps[1].id = duplicateStep.platformOverview.steps[0].id
assert(!siteContentSchema.safeParse(duplicateStep).success)
const unsafeLab = clone(DEFAULT_SITE_CONTENT)
unsafeLab.labCatalogue.entries[1].href = "javascript:alert(1)"
assert(!siteContentSchema.safeParse(unsafeLab).success)
const emptyFeature = clone(DEFAULT_SITE_CONTENT)
emptyFeature.aiFeatures.notes.description = ""
assert(!siteContentSchema.safeParse(emptyFeature).success)
const drafts = clone(DEFAULT_SITE_CONTENT)
drafts.testimonials.entries = [
  { id: "draft-story", name: "Private draft learner", role: "", course: "Example course", quote: "Draft text awaiting permission.", image: null, published: false, consentConfirmed: false },
  { id: "approved-story", name: "Consenting learner", role: "Student", course: "Example course", quote: "A supplied test review.", image: null, published: true, consentConfirmed: true },
]
assert(siteContentSchema.safeParse(drafts).success)
const noPermission = clone(drafts); noPermission.testimonials.entries[0].published = true
assert(!siteContentSchema.safeParse(noPermission).success, "Consent must be confirmed before publication")
const duplicateStory = clone(drafts); duplicateStory.testimonials.entries[1].id = duplicateStory.testimonials.entries[0].id
assert(!siteContentSchema.safeParse(duplicateStory).success)
const projected = publicSiteContentSnapshot({ content: drafts, source: "published", updatedAt: "2026-12-07T15:00:00.000Z" })
assert.deepEqual(projected.content.testimonials.entries.map((entry) => entry.id), ["approved-story"])
assert.equal(drafts.testimonials.entries.length, 2, "Public projection cannot remove the administrator's saved draft")
assert(!JSON.stringify(projected).includes("Private draft learner"), "Draft story details cannot be returned to public callers")

for (const href of ["/courses", "/courses?type=professional", "/#skyai", "#platform-overview", "https://images.example.test/portrait.webp"]) {
  assert(isSafeSiteContentUrl(href), "Expected allowed URL: " + href)
}
for (const href of ["javascript:alert(1)", "data:image/svg+xml,test", "//example.test", "/\\example.test", "/%2fexample.test", "https://user:password@example.test", "http://example.test", "https://example.test/\npath", "/%0apath", "file:///tmp/x"]) {
  assert(!isSafeSiteContentUrl(href), "Expected unsafe URL rejection: " + href)
}
const html = clone(DEFAULT_SITE_CONTENT); html.hero.description = "<b>Offer</b>"
assert(!siteContentSchema.safeParse(html).success)
assert(!siteContentSchema.safeParse({ ...DEFAULT_SITE_CONTENT, gateway_settings: { secret: "never" } }).success)
const duplicates = clone(DEFAULT_SITE_CONTENT); duplicates.navigation[1].id = duplicates.navigation[0].id
assert(!siteContentSchema.safeParse(duplicates).success)
const tooMany = clone(DEFAULT_SITE_CONTENT); tooMany.mentors.cards = Array.from({ length: 13 }, (_, index) => ({ ...DEFAULT_SITE_CONTENT.mentors.cards[0], id: "mentor-" + index }))
assert(!siteContentSchema.safeParse(tooMany).success)
const invalidSchedule = clone(DEFAULT_SITE_CONTENT); invalidSchedule.announcement = {
  id: "real-campaign", message: "New course available", startsAt: "2026-12-08T10:00:00Z", endsAt: "2026-12-08T09:00:00Z",
}
assert(!siteContentSchema.safeParse(invalidSchedule).success)
const validSchedule = clone(invalidSchedule); validSchedule.announcement!.endsAt = "2026-12-09T09:00:00Z"
assert(siteContentSchema.safeParse(validSchedule).success)
const emptyChart = clone(DEFAULT_SITE_CONTENT); emptyChart.labPreview.chartRows = []
assert(!siteContentSchema.safeParse(emptyChart).success)
const negativeChart = clone(DEFAULT_SITE_CONTENT); negativeChart.labPreview.chartRows[0].value = -1
assert(!siteContentSchema.safeParse(negativeChart).success)
const noSlides = clone(DEFAULT_SITE_CONTENT); noSlides.labPreview.slides = []
assert(!siteContentSchema.safeParse(noSlides).success)
const twoCorrect = clone(DEFAULT_SITE_CONTENT); twoCorrect.aiPreview.choices[0].correct = true
assert(!siteContentSchema.safeParse(twoCorrect).success)
const noCorrect = clone(DEFAULT_SITE_CONTENT); noCorrect.aiPreview.choices[1].correct = false
assert(!siteContentSchema.safeParse(noCorrect).success)
const noChoices = clone(DEFAULT_SITE_CONTENT); noChoices.aiPreview.choices = []
assert(!siteContentSchema.safeParse(noChoices).success)
const richText = clone(DEFAULT_SITE_CONTENT); richText.hero.description = 'Learn "SQL", build projects — नई शुरुआत 🎓'
richText.testimonials.entries = drafts.testimonials.entries
assert.equal(siteContentSchema.parse(JSON.parse(JSON.stringify(richText))).hero.description, richText.hero.description)

type Row = { value: string; updatedAt: Date }
let row: Row | null = null
let writes = 0
let queries = 0
let failure: "read" | "write" | "ddl" | null = null
const sqlCalls: Array<{ sql: string; params: unknown[] }> = []
const database: SiteContentDatabase = {
  async $executeRawUnsafe(sql) {
    if (failure === "ddl") throw new Error("storage unavailable")
    assert(sql.startsWith('CREATE TABLE IF NOT EXISTS "_skylent_runtime_config"'))
    return 0
  },
  async $queryRawUnsafe<T>(sql: string, ...params: unknown[]): Promise<T> {
    queries += 1
    sqlCalls.push({ sql, params })
    assert.equal(params[0], PUBLIC_SITE_CONTENT_KEY, "Only the fixed public-content key is accessed")
    if (sql.startsWith("SELECT")) {
      if (failure === "read") throw new Error("database offline")
      return (row ? [clone(row)] : []) as T
    }
    if (failure === "write") throw new Error("storage unavailable")
    assert(!sql.includes("Learn"), "Content must be a bound parameter, never SQL interpolation")
    assert.equal(typeof params[1], "string")
    if (sql.startsWith("INSERT")) {
      if (row) return [] as T
    } else {
      assert(sql.startsWith("UPDATE"))
      assert(sql.includes('"updatedAt" = $3::timestamptz'), "Updates must compare the saved revision atomically")
      if (!row || new Date(row.updatedAt).toISOString() !== params[2]) return [] as T
    }
    writes += 1
    row = { value: params[1] as string, updatedAt: new Date(Date.UTC(2026, 11, 7, 15, 0, writes)) }
    return [clone(row)] as T
  },
}

assert.equal((await readSiteContent(database)).source, "default")
const first = await writeSiteContent(database, richText, null)
assert.equal(first.source, "published")
assert.equal(first.content.hero.description, richText.hero.description)
assert.equal(first.updatedAt, "2026-12-07T15:00:01.000Z")
assert.deepEqual(await readSiteContent(database), first)
await assert.rejects(writeSiteContent(database, DEFAULT_SITE_CONTENT, null), SiteContentConflictError)
const second = await writeSiteContent(database, validSchedule, first.updatedAt)
await assert.rejects(writeSiteContent(database, richText, first.updatedAt), SiteContentConflictError)
assert.deepEqual(await readSiteContent(database), second, "A stale publication must not replace newer content")
const beforeInvalid = queries
await assert.rejects(writeSiteContent(database, html, second.updatedAt))
assert.equal(queries, beforeInvalid, "Invalid content must not reach storage")
failure = "write"
await assert.rejects(writeSiteContent(database, DEFAULT_SITE_CONTENT, second.updatedAt), /storage unavailable/)
failure = "ddl"
await assert.rejects(writeSiteContent(database, DEFAULT_SITE_CONTENT, second.updatedAt), /storage unavailable/)
failure = "read"
await assert.rejects(readSiteContent(database), /database offline/)
failure = null
const missingTable: SiteContentDatabase = {
  ...database,
  async $queryRawUnsafe() { throw { code: "P2010", meta: { code: "42P01" } } },
}
assert.deepEqual(await readSiteContent(missingTable), defaultSiteContentSnapshot())
const legacyStore: SiteContentDatabase = {
  ...database,
  async $queryRawUnsafe<T>() { return [{ value: JSON.stringify(legacy), updatedAt: new Date("2026-12-07T14:00:00.000Z") }] as T },
}
const legacySnapshot = await readSiteContent(legacyStore)
assert.equal(legacySnapshot.source, "published")
assert.equal(legacySnapshot.content.hero.line1, legacy.hero.line1)
assert.deepEqual(legacySnapshot.content.labCatalogue, DEFAULT_SITE_CONTENT.labCatalogue)
const corruptStore: SiteContentDatabase = {
  ...database,
  async $queryRawUnsafe<T>() { return [{ value: '{"version":99}', updatedAt: new Date() }] as T },
}
await assert.rejects(readSiteContent(corruptStore), undefined, "Corrupt persisted data cannot be reported as a successful default read")

// Load real authentication/role/CSRF middleware, but replace the Prisma methods used by this route.
// A reserved non-service URL ensures this test never uses an environment's actual database.
process.env.DATABASE_URL = "postgresql://cms_test:cms_test@127.0.0.1:1/cms_test"
const [{ siteContentRouter }, { prisma }, { requireAuth, requireCsrf }] = await Promise.all([
  import("../server/src/routes/site-content.ts"),
  import("../server/src/lib/prisma.ts"),
  import("../server/src/lib/auth.ts"),
])
const prismaStub = prisma as unknown as {
  $queryRawUnsafe: SiteContentDatabase["$queryRawUnsafe"]
  $executeRawUnsafe: SiteContentDatabase["$executeRawUnsafe"]
  adminAuditLog: { create: (input: unknown) => Promise<unknown> }
}
prismaStub.$queryRawUnsafe = database.$queryRawUnsafe.bind(database)
prismaStub.$executeRawUnsafe = database.$executeRawUnsafe.bind(database)
let auditWrites = 0
prismaStub.adminAuditLog.create = async () => { auditWrites += 1; return {} }

type Handler = (req: any, res: any, next: () => void) => unknown
type RouteLayer = { route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: Handler }> } }
const routeStack = (method: string, path: string) => {
  const route = (siteContentRouter as unknown as { stack: RouteLayer[] }).stack
    .find((layer) => layer.route?.path === path && layer.route.methods[method])?.route
  assert(route, "Expected route " + method + " " + path)
  return route.stack.map((layer) => layer.handle)
}
const adminRead = routeStack("get", "/admin")
const adminWrite = routeStack("put", "/admin")
assert.equal(adminRead[0], requireAuth)
assert.equal(adminWrite[0], requireAuth)
assert(adminWrite.includes(requireCsrf))

async function request(handlers: Handler[], role: string | null, csrf: boolean, body?: unknown, authenticated = false) {
  let status = 200
  let payload: any = null
  const headers = { cookie: csrf ? "csrf=cms-test-token" : "" }
  const req = {
    method: "PUT", originalUrl: "/api/v1/site-content/admin", headers, body,
    get(name: string) { return name.toLowerCase() === "x-csrf-token" && csrf ? "cms-test-token" : undefined },
    auth: role ? { user: { id: "00000000-0000-4000-8000-000000000001" }, roles: [{ name: role }] } : undefined,
  }
  const res = {
    status(value: number) { status = value; return res },
    setHeader() { return res },
    json(value: unknown) { payload = value; return res },
  }
  async function run(index: number): Promise<void> {
    if (index >= handlers.length) return
    let next: Promise<void> | null = null
    await handlers[index](req, res, () => { next = run(index + 1) })
    if (next) await next
  }
  // Authentication success is supplied at the existing auth boundary; role, CSRF and handlers stay real.
  await run(authenticated ? 1 : 0)
  return { status, payload }
}
const beforeAuth = writes
assert.equal((await request(adminRead, null, false)).status, 401)
assert.equal((await request(adminWrite, null, false, {})).status, 401)
assert.equal((await request(adminWrite, "STUDENT", true, {}, true)).status, 403)
assert.equal((await request(adminWrite, "PLATFORM_ADMIN", true, {}, true)).status, 403)
assert.equal((await request(adminRead, "PLATFORM_ADMIN", false, undefined, true)).status, 403)
assert.equal((await request(adminWrite, "ADMIN", false, {}, true)).status, 403)
assert.equal(writes, beforeAuth, "Unauthorized requests cannot persist content")
assert.equal((await request(adminRead, "ADMIN", false, undefined, true)).status, 200)
const invalid = await request(adminWrite, "ADMIN", true, { content: html, expectedUpdatedAt: second.updatedAt }, true)
assert.equal(invalid.status, 400)
const published = await request(adminWrite, "ADMIN", true, { content: richText, expectedUpdatedAt: second.updatedAt }, true)
assert.equal(published.status, 200)
assert.equal(published.payload.data.content.hero.description, richText.hero.description)
assert.equal(auditWrites, 1)
assert.equal((await request(adminWrite, "ADMIN", true, { content: richText, expectedUpdatedAt: second.updatedAt }, true)).status, 409)
failure = "write"
const unavailable = await request(adminWrite, "ADMIN", true, { content: richText, expectedUpdatedAt: published.payload.data.updatedAt }, true)
assert.equal(unavailable.status, 503)
assert.equal(auditWrites, 1, "Failed persistence cannot record a successful publication")
failure = "read"
assert.equal((await request(routeStack("get", "/"), null, false)).status, 503)
failure = null
const publicRead = await request(routeStack("get", "/"), null, false)
assert.equal(publicRead.status, 200)
assert.deepEqual(publicRead.payload.data.content.testimonials.entries.map((entry: { id: string }) => entry.id), ["approved-story"])
const adminStories = await request(adminRead, "ADMIN", false, undefined, true)
assert.equal(adminStories.payload.data.content.testimonials.entries.length, 2, "Admin GET retains both the public story and unpublished draft")
assert(!JSON.stringify(publicRead.payload).includes("Private draft learner"))
await prisma.$disconnect()
console.log("site-content: legacy hydration, lab/feature/story validation, public draft filtering, storage, conflict, auth, CSRF and failure checks passed")
