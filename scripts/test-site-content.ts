/**
 * Public website CMS regression checks. Run: npx tsx scripts/test-site-content.ts
 * Uses the real schemas, store functions and route middleware with an in-memory SQL adapter.
 * No database, HTTP listener, browser or live configuration is accessed.
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  DEFAULT_LAB_EXAMPLES, DEFAULT_SITE_CONTENT, PUBLIC_SITE_CONTENT_KEY, SiteContentConflictError,
  createDefaultLabExample, defaultSiteContentSnapshot, isSafeSiteContentUrl, publicSiteContentSnapshot, readSiteContent, siteContentLinkWarnings, siteContentSchema, writeSiteContent,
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
const effort = {slug:"product-management", weekly_effort:"4–6 hrs/week"}
const withEffort = (courseEfforts: unknown[]) => siteContentSchema.safeParse({
  ...DEFAULT_SITE_CONTENT, cataloguePresentation:{featuredKeys:[],courseEfforts},
})
assert(withEffort([effort]).success)
assert(!withEffort([effort, effort]).success)
assert(!withEffort([{...effort,weekly_effort:" "}]).success)
assert.equal(DEFAULT_SITE_CONTENT.announcement, null)
assert.equal(DEFAULT_SITE_CONTENT.companyLogos.entries.length, 0)
assert.equal(DEFAULT_SITE_CONTENT.testimonials.entries.length, 0, "New sites must not invent learner reviews")
assert(!DEFAULT_SITE_CONTENT.footer.columns.some((column) => column.links.some((link) => /₹/.test(link.label))))

// A pre-extension publication hydrates new fields without replacing deliberately authored content.
const legacy = clone(DEFAULT_SITE_CONTENT) as Record<string, any>
for (const key of ["platformOverview", "labCatalogue", "aiFeatures", "aiPromptCards", "cataloguePresentation", "testimonials"]) delete legacy[key]
legacy.hero.line1 = "Our published headline"
delete legacy.hero.imageTreatment
delete legacy.hero.imagePosition
legacy.sections.skylab.description = "An intentionally customised description."
legacy.labPreview.title = "Our own project sample"
const hydrated = siteContentSchema.parse(legacy)
assert.equal(hydrated.hero.line1, legacy.hero.line1)
assert.equal(hydrated.hero.imageTreatment, "cutout", "Existing transparent portraits retain their framing")
assert.equal(hydrated.hero.imagePosition, 50)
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

// PR253 content has catalogue/AI metadata but no per-workspace examples or tab labels.
const previousPublication = clone(DEFAULT_SITE_CONTENT) as Record<string, any>
delete previousPublication.aiPromptCards
delete previousPublication.cataloguePresentation
previousPublication.labCatalogue.entries.forEach((entry: any) => { delete entry.example })
Object.values(previousPublication.aiFeatures).forEach((feature: any) => { delete feature.label; delete feature.hint })
previousPublication.labCatalogue.entries[1].name = "Our edited SQL workspace"
previousPublication.labCatalogue.entries[1].description = "An authored workspace description."
previousPublication.aiFeatures.chat.title = "Our authored teaching heading"
previousPublication.aiPreview.concept = "Our existing lesson must not be silently replaced."
const hydratedPrevious = siteContentSchema.parse(previousPublication)
assert.equal(hydratedPrevious.labCatalogue.entries[1].name, "Our edited SQL workspace")
assert.equal(hydratedPrevious.labCatalogue.entries[1].description, "An authored workspace description.")
assert.deepEqual(hydratedPrevious.labCatalogue.entries[1].example, DEFAULT_LAB_EXAMPLES.sql)
assert.deepEqual(hydratedPrevious.labCatalogue.entries[0].example, DEFAULT_LAB_EXAMPLES.web)
assert.equal(hydratedPrevious.aiFeatures.chat.title, "Our authored teaching heading")
assert.equal(hydratedPrevious.aiFeatures.chat.label, "Chat")
assert.equal(hydratedPrevious.aiPreview.concept, previousPublication.aiPreview.concept)
assert.deepEqual(hydratedPrevious.cataloguePresentation.featuredKeys, [])
assert.deepEqual(hydratedPrevious.aiPromptCards, DEFAULT_SITE_CONTENT.aiPromptCards)
hydratedPrevious.labCatalogue.entries[1].example.files[0].code = "Local draft edit"
assert.notEqual(DEFAULT_LAB_EXAMPLES.sql.files[0].code, "Local draft edit", "Hydrated examples must not share mutable defaults")

const authoredExample = clone(DEFAULT_SITE_CONTENT)
authoredExample.labCatalogue.entries[1].example = {
  title: "Review an authored example", task: "Inspect the literal code without executing it.",
  files: [{ name: "demo.html", code: '  <script>window.__cmsExecution = true</script>\n<div title="a > b">Hello</div>\n' }],
  output: { kind: "text", text: '<img src=x onerror="alert(1)"> is text, not a live element.' }, caption: "Prepared text output.",
}
authoredExample.aiFeatures.chat.label = "Ask and understand"
authoredExample.aiFeatures.chat.hint = "A custom purpose"
assert.deepEqual(siteContentSchema.parse(authoredExample), authoredExample, "Code punctuation, whitespace and authored labels must round-trip unchanged")
const noFiles = clone(authoredExample)
noFiles.labCatalogue.entries[1].example = createDefaultLabExample("other")
assert(siteContentSchema.safeParse(noFiles).success, "A structured non-code project brief does not need a fake source file")
for (const kind of ["web", "sql", "python", "ml", "c", "cpp", "other"] as const) {
  const content = clone(DEFAULT_SITE_CONTENT)
  content.labCatalogue.entries[0].example = createDefaultLabExample(kind)
  assert(siteContentSchema.safeParse(content).success, `Prepared ${kind} output must validate`)
}
const unevenTable = clone(DEFAULT_SITE_CONTENT)
unevenTable.labCatalogue.entries[1].example.output = { kind: "table", columns: ["Category", "Total"], rows: [["Books"]] }
assert(!siteContentSchema.safeParse(unevenTable).success, "A results table cannot publish misaligned cells")
const duplicateColumns = clone(DEFAULT_SITE_CONTENT)
duplicateColumns.labCatalogue.entries[1].example.output = { kind: "table", columns: ["Total", "Total"], rows: [["1", "2"]] }
assert(!siteContentSchema.safeParse(duplicateColumns).success)
const duplicateFiles = clone(authoredExample)
duplicateFiles.labCatalogue.entries[1].example.files.push(clone(duplicateFiles.labCatalogue.entries[1].example.files[0]))
assert(!siteContentSchema.safeParse(duplicateFiles).success)
const oversizedFile = clone(authoredExample)
oversizedFile.labCatalogue.entries[1].example.files[0].code = "x".repeat(8001)
assert(!siteContentSchema.safeParse(oversizedFile).success)
const controlCode = clone(authoredExample)
controlCode.labCatalogue.entries[1].example.files[0].code = "print(1)\u0000"
assert(!siteContentSchema.safeParse(controlCode).success)
const unsafeOutput = clone(authoredExample) as Record<string, any>
unsafeOutput.labCatalogue.entries[1].example.output = { kind: "browser-card", title: "Result", eyebrow: "", body: "Example", actionLabel: "Go", srcDoc: "<script>alert(1)</script>" }
assert(!siteContentSchema.safeParse(unsafeOutput).success, "Output is a bounded presentation shape, never arbitrary HTML attributes")
const oversizedCatalogue = clone(DEFAULT_SITE_CONTENT)
oversizedCatalogue.labCatalogue.entries = Array.from({ length: 24 }, (_, index) => ({
  ...clone(DEFAULT_SITE_CONTENT.labCatalogue.entries[1]), id: `large-${index}`,
  example: { ...createDefaultLabExample("sql"), files: Array.from({ length: 6 }, (_, file) => ({ name: `file-${file}.txt`, code: "x".repeat(1800) })) },
}))
assert(!siteContentSchema.safeParse(oversizedCatalogue).success, "Bound the total homepage sample payload without truncating authored source")
const orderedCatalogue = clone(DEFAULT_SITE_CONTENT)
orderedCatalogue.cataloguePresentation.featuredKeys = ["course:sql-foundations", "program:business-basics"]
assert(siteContentSchema.safeParse(orderedCatalogue).success)
orderedCatalogue.cataloguePresentation.featuredKeys.push("course:sql-foundations")
assert(!siteContentSchema.safeParse(orderedCatalogue).success, "A catalogue record cannot be featured twice")
orderedCatalogue.cataloguePresentation.featuredKeys = ["javascript:alert(1)"]
assert(!siteContentSchema.safeParse(orderedCatalogue).success)
const invalidPrompt = clone(DEFAULT_SITE_CONTENT) as Record<string, any>
invalidPrompt.aiPromptCards[0].action = "javascript:alert(1)"
assert(!siteContentSchema.safeParse(invalidPrompt).success, "Prompt actions are an enum, not executable instructions or destinations")
const emptyPrompts = clone(DEFAULT_SITE_CONTENT); emptyPrompts.aiPromptCards = []
assert.deepEqual(siteContentSchema.parse(emptyPrompts).aiPromptCards, [], "Intentionally removed prompt cards must not reappear")

assert.deepEqual(siteContentLinkWarnings(DEFAULT_SITE_CONTENT), [])
const hiddenLinks = clone(DEFAULT_SITE_CONTENT)
hiddenLinks.sections.skyai.visible = false
hiddenLinks.navigation = hiddenLinks.navigation.slice(0, 4)
hiddenLinks.navigation.push({ id: "unknown-anchor", label: "Unknown section", href: "/?public=1#missing-section" })
hiddenLinks.navigation.push({ id: "course-alias", label: "Course alias", href: "#courses" })
hiddenLinks.navigation.push({ id: "another-page", label: "Lesson section", href: "/courses#curriculum" })
hiddenLinks.navigation.push({ id: "stories", label: "Stories", href: "#testimonials" })
assert(siteContentSchema.safeParse(hiddenLinks).success, "Link guidance must not reject a previously published hidden section")
const warnings = siteContentLinkWarnings(hiddenLinks)
assert(warnings.some((warning) => warning.includes("skyai section is hidden")))
assert(warnings.some((warning) => warning.includes("#missing-section")))
assert(warnings.some((warning) => warning.includes("no learner story is published")))
assert(!warnings.some((warning) => warning.includes("Course alias") || warning.includes("Lesson section")), "Known homepage aliases and other-page anchors are not falsely flagged")
const storyAlias = clone(DEFAULT_SITE_CONTENT)
storyAlias.navigation = [{ id: "stories", label: "Stories", href: "/#learner-stories" }]
assert.deepEqual(siteContentLinkWarnings(storyAlias), ["Navigation: Stories: no learner story is published, so the testimonial section is hidden."], "The rendered learner-stories ID is a recognised alias with the same publication guidance")
const logoLink = clone(DEFAULT_SITE_CONTENT)
logoLink.sections.skyai.visible = false
logoLink.companyLogos.entries = [{ id: "test-logo", name: "Test company", src: "/test-logo.svg", href: "/#skyai" }]
assert(siteContentLinkWarnings(logoLink).includes("Company logo: Test company: the skyai section is hidden. Review this link before publishing."), "Logo destinations receive the same homepage anchor guidance")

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
const proof = clone(drafts)
proof.testimonials.entries[1].quote = ""
proof.testimonials.entries[1].outcome = "QA project"
proof.companyLogos.entries = [
  { id:"hidden", name:"Private entry", src:"", category:"hiring", verified:true, published:false },
  { id:"legacy", name:"Unverified", src:"/mark.svg" },
  { id:"visible", name:"Approved entry", src:"", category:"campus", verified:true, published:true },
]
proof.sampleClassUrl = "/video/sample.mp4"
assert(siteContentSchema.safeParse(proof).success)
assert.deepEqual(publicSiteContentSnapshot({content:proof, source:"published", updatedAt:null}).content.companyLogos.entries.map(e=>e.id), ["visible"])
assert.equal(proof.companyLogos.entries.length, 3)
const unverified = clone(proof)
unverified.companyLogos.entries[2].verified = false
assert(!siteContentSchema.safeParse(unverified).success)
for (const sampleClassUrl of ["javascript:alert(1)", "//example.test/demo.mp4", "https://example.test/page"]) {
  assert(!siteContentSchema.safeParse({...proof,sampleClassUrl}).success)
}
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
richText.labCatalogue.entries[1].example = clone(authoredExample.labCatalogue.entries[1].example)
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
assert.deepEqual(first.content.labCatalogue.entries[1].example, richText.labCatalogue.entries[1].example, "Literal sample source survives the real storage serialization path")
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
