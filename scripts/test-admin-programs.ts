/**
 * Programme authoring and managed-link regression tests.
 * Run with: node --import tsx scripts/test-admin-programs.ts
 * Uses real schemas/services/routes against an in-memory transaction adapter. No live DB.
 */
import assert from "node:assert/strict"
process.env.DATABASE_URL = "postgresql://program_test:program_test@127.0.0.1:1/program_test"
const [{ adminProgramsRouter, createProgramSchema, updateProgramSchema, createProgramContent, updateProgramContent, ProgramEditError },
  { backfillProgramCourseLinks, PROGRAM_CATALOG_MANAGED_PREFIX }, { prisma }, { requireAuth, requireCsrf },
  { PROGRAM_CATALOGUE_VISIBILITY_PREFIX, readProgramCatalogueVisibility, programIsCatalogueVisible },
  { default: catalogRouter }, { paymentsRouter }, { lmsRouter }] = await Promise.all([
  import("../server/src/routes/admin-programs.ts"), import("../server/src/lib/program-course-links.ts"),
  import("../server/src/lib/prisma.ts"), import("../server/src/lib/auth.ts"),
  import("../server/src/lib/program-catalogue-visibility.ts"), import("../server/src/routes/catalog.ts"),
  import("../server/src/routes/payments.ts"), import("../server/src/routes/lms.ts"),
])

const p1 = "10000000-0000-4000-8000-000000000001"
const p2 = "10000000-0000-4000-8000-000000000002"
const p3 = "10000000-0000-4000-8000-000000000003"
const c1 = "20000000-0000-4000-8000-000000000001"
const c2 = "20000000-0000-4000-8000-000000000002"
const c3 = "20000000-0000-4000-8000-000000000003"
const missingCourse = "20000000-0000-4000-8000-000000000099"
const initialRevision = new Date("2026-12-07T10:00:00.000Z")
const metadata = {
  name: "Programme", desc: "Learn with published course material.", outcome: "Explain your work.",
  duration: "12 weeks", format: "Online", cert: "Programme certificate", level: "Foundation", programType: "PROFESSIONAL" as const,
  whoIsItFor: ["New learners"], whatYouWillLearn: ["SQL"], learningExperience: ["Guided practice"],
  examPattern: null, examSections: [], enrollmentStatus: "COMING_SOON" as "COMING_SOON" | "OPEN", upcomingBatch: "", careerSupport: null,
}
const input = (ids: string[], revision = initialRevision.toISOString()) => ({ ...metadata, linkedCourseIds: ids, expectedUpdatedAt: revision })
assert(updateProgramSchema.safeParse(input([c1])).success)
assert(!updateProgramSchema.safeParse({ ...input([c1]), price: 1499 }).success, "Pricing cannot enter this endpoint")
assert(!updateProgramSchema.safeParse({ ...input([c1]), pricing: [] }).success)
assert(!updateProgramSchema.safeParse({ ...input([c1]), curriculum: [] }).success)
assert(!updateProgramSchema.safeParse({ ...input([c1]), expectedUpdatedAt: undefined }).success)
assert(!updateProgramSchema.safeParse(input([c1, c1])).success)
assert(!updateProgramSchema.safeParse({ ...input([c1]), desc: "<script>bad</script>" }).success)
assert(!createProgramSchema.safeParse({ ...metadata, linkedCourseIds: [], slug: "../programme" }).success)
assert(updateProgramSchema.safeParse({ ...input([c1]), catalogueVisible: false }).success)
assert(!updateProgramSchema.safeParse({ ...input([c1]), catalogueVisible: "false" }).success)

type Row = typeof metadata & { id: string; slug: string; updatedAt: Date; createdAt: Date; moduleCount: number; projectCount: number }
type LinkRow = { id: string; programId: string; courseId: string; sortOrder: number }
let programs = new Map<string, Row>([
  [p1, { ...metadata, id: p1, slug: "data-analytics-pro", updatedAt: initialRevision, createdAt: initialRevision, moduleCount: 2, projectCount: 1 }],
  [p2, { ...metadata, id: p2, slug: "data-science-ai", updatedAt: initialRevision, createdAt: initialRevision, moduleCount: 2, projectCount: 1 }],
])
const courses = new Map([
  [c1, { id: c1, slug: "data-analytics", title: "Data Analytics", publicationStatus: "PUBLISHED", authoredInApp: false, desc: "Learn analytics.", category: "Data", curriculum: [] }],
  [c2, { id: c2, slug: "python-programming", title: "Python", publicationStatus: "PUBLISHED", authoredInApp: false, desc: "Learn Python.", category: "Data", curriculum: [] }],
  [c3, { id: c3, slug: "product-management", title: "Product Management", publicationStatus: "PUBLISHED", authoredInApp: false, desc: "Learn product decisions.", category: "Product", curriculum: [] }],
])
let links = new Map<string, LinkRow>()
let markers = new Map<string, string>()
let tableExists = false
let failMarker = false
let failVisibilityWrite = false
let txCount = 0
let auditCount = 0
let linkSequence = 0
const lockLog: string[] = []
const legacy = [{ id: "module-keep", order: 0, title: "Existing outline", description: "Preserved", duration: null, topics: [], nodes: [{ id: "node-keep", title: "Existing lesson", nodeType: "TOPIC", duration: null }] }]
const learnerProgress = { nodeId: "node-keep", completedAt: "2026-12-01" }
function loaded(program: Row) {
  return { ...structuredClone(program), curriculum: structuredClone(legacy), programCourses: [...links.values()].filter((link) => link.programId === program.id).sort((a, b) => a.sortOrder - b.sortOrder).map((link) => ({ ...link, course: courses.get(link.courseId) })) }
}
const tx = {
  program: {
    async findUnique(args: any) {
      const value = args.where.id ? programs.get(args.where.id) : [...programs.values()].find((program) => program.slug === args.where.slug)
      return value ? args.include || args.select?.programCourses ? loaded(value) : structuredClone(value) : null
    },
    async findMany(args: any = {}) { return [...programs.values()].map((program) => ({ ...(args.include ? loaded(program) : program), _count: { programCourses: [...links.values()].filter((link) => link.programId === program.id).length } })) },
    async updateMany(args: any) {
      const current = programs.get(args.where.id)
      if (!current || current.updatedAt.toISOString() !== args.where.updatedAt.toISOString()) return { count: 0 }
      programs.set(current.id, { ...current, ...structuredClone(args.data) })
      return { count: 1 }
    },
    async create(args: any) {
      if ([...programs.values()].some((program) => program.slug === args.data.slug)) throw { code: "P2002" }
      const id = "10000000-0000-4000-8000-" + String(programs.size + 10).padStart(12, "0")
      const program = { ...args.data, id, createdAt: new Date(), updatedAt: new Date() } as Row
      programs.set(id, program)
      return structuredClone(program)
    },
  },
  course: {
    async findUnique(args: any) { return [...courses.values()].find((course) => course.slug === args.where.slug) ?? null },
    async findMany(args: any) { return [...courses.values()].filter((course) => !args.where || args.where.id.in.includes(course.id)) },
  },
  programCourse: {
    async deleteMany(args: any) {
      for (const [key, link] of links) {
        if (link.programId === args.where.programId && (!args.where.courseId || !args.where.courseId.notIn.includes(link.courseId))) links.delete(key)
      }
      return { count: 1 }
    },
    async upsert(args: any) {
      const { programId, courseId } = args.where.programId_courseId
      const key = programId + ":" + courseId
      const existing = links.get(key)
      const value = existing ? { ...existing, ...args.update } : { id: "link-" + (++linkSequence), ...args.create }
      links.set(key, value); return value
    },
  },
  async $queryRawUnsafe(sql: string, ...values: unknown[]) {
    if (sql.includes("to_regclass")) return [{ present: tableExists }]
    if (sql.includes('FROM "Program"')) { lockLog.push(String(values[0])); return programs.has(String(values[0])) ? [{ id: values[0] }] : [] }
    if (sql.includes('WHERE "key" = ANY($1::text[])')) {
      const keys = values[0] as string[]
      assert(keys.every((key) => key.startsWith(PROGRAM_CATALOGUE_VISIBILITY_PREFIX)), "Visibility lookup cannot read unrelated runtime settings")
      return keys.filter((key) => markers.has(key)).map((key) => ({ key, value: markers.get(key) }))
    }
    if (sql.includes('WHERE "key" IN (\'price_overrides\'')) return []
    assert(sql.includes('WHERE "key" = $1'), "Only parameterized managed-key reads are allowed")
    return markers.has(String(values[0])) ? [{ key: values[0] }] : []
  },
  async $executeRawUnsafe(sql: string, ...values: unknown[]) {
    if (sql.startsWith("CREATE TABLE")) { tableExists = true; return 0 }
    if (failMarker) throw new Error("marker storage unavailable")
    if (failVisibilityWrite && String(values[0]).startsWith(PROGRAM_CATALOGUE_VISIBILITY_PREFIX)) throw new Error("visibility storage unavailable")
    assert(sql.includes("VALUES ($1, $2, NOW())"))
    assert([PROGRAM_CATALOG_MANAGED_PREFIX, PROGRAM_CATALOGUE_VISIBILITY_PREFIX].some((prefix) => String(values[0]).startsWith(prefix)))
    markers.set(String(values[0]), String(values[1])); return 1
  },
}
const database = {
  ...tx,
  async $transaction<T>(run: (transaction: typeof tx) => Promise<T>) {
    txCount += 1
    const before = structuredClone({ programs, links, markers, tableExists })
    try { return await run(tx) } catch (error) { ({ programs, links, markers, tableExists } = before); throw error }
  },
} as unknown as typeof prisma

assert.equal(await programIsCatalogueVisible(database, p1), true, "Legacy programmes remain visible without the optional settings table")
assert.equal((await readProgramCatalogueVisibility(database, [])).size, 0)

// Legacy installations still receive the default links without a settings table.
await backfillProgramCourseLinks(database)
assert.equal(links.size, 3)
assert(lockLog.includes(p1) && lockLog.includes(p2), "Backfill must lock each Programme before deciding to seed")
const retainedLinkIds = [...links.values()].filter((link) => link.programId === p2).map((link) => link.id).sort()

// Explicit unlinking persists across a fresh backfill call (equivalent to process restart).
const unlinked = await updateProgramContent(database, p1, input([]))
assert(markers.has(PROGRAM_CATALOG_MANAGED_PREFIX + p1))
assert(![...links.values()].some((link) => link.programId === p1))
assert.deepEqual(unlinked.legacyCurriculum, legacy)
const reordered = await updateProgramContent(database, p2, input([c2, c1]))
assert.deepEqual([...links.values()].filter((link) => link.programId === p2).map((link) => link.id).sort(), retainedLinkIds, "Retained associations keep their IDs")
await backfillProgramCourseLinks(database)
assert(![...links.values()].some((link) => link.programId === p1), "Backfill must not restore an admin-unlinked course")
assert.deepEqual([...links.values()].filter((link) => link.programId === p2).sort((a, b) => a.sortOrder - b.sortOrder).map((link) => link.courseId), [c2, c1])
assert.deepEqual(learnerProgress, { nodeId: "node-keep", completedAt: "2026-12-01" })

// A separate unconfigured legacy programme continues to receive its default link.
programs.set(p3, { ...metadata, id: p3, slug: "product-management", updatedAt: initialRevision, createdAt: initialRevision, moduleCount: 0, projectCount: 0 })
await backfillProgramCourseLinks(database)
assert(links.has(p3 + ":" + c3))
assert(!markers.has(PROGRAM_CATALOG_MANAGED_PREFIX + p3))

const beforeConflict = structuredClone(programs.get(p1))
await assert.rejects(updateProgramContent(database, p1, input([c1])), (error: unknown) => error instanceof ProgramEditError && error.status === 409)
assert.deepEqual(programs.get(p1), beforeConflict)
await assert.rejects(updateProgramContent(database, p1, input([missingCourse], unlinked.updatedAt)), (error: unknown) => error instanceof ProgramEditError && error.status === 400)
assert.deepEqual(programs.get(p1), beforeConflict, "Invalid course references roll back the metadata revision")

failMarker = true
const beforeFailure = structuredClone({ programs, links, markers })
await assert.rejects(updateProgramContent(database, p1, input([c1], unlinked.updatedAt)), /marker storage unavailable/)
assert.deepEqual({ programs, links, markers }, beforeFailure, "Marker failure must roll back metadata and association changes")
failMarker = false
const created = await createProgramContent(database, { ...metadata, slug: "new-programme", linkedCourseIds: [c1] })
assert.equal(created.enrollmentStatus, "COMING_SOON")
assert.equal(created.moduleCount, 0)
assert(markers.has(PROGRAM_CATALOG_MANAGED_PREFIX + created.id))
assert.deepEqual(created.linkedCourseIds, [c1])
assert.equal(created.catalogueVisible, true, "Existing create clients keep their default public visibility")
const privateDraft = await createProgramContent(database, { ...metadata, slug: "private-programme", linkedCourseIds: [], catalogueVisible: false })
assert.equal(privateDraft.catalogueVisible, false, "A new programme can be kept out of the public catalogue")
assert.equal(await programIsCatalogueVisible(database, privateDraft.id), false)
const hiddenEdit = await updateProgramContent(database, privateDraft.id, { ...input([], privateDraft.updatedAt), name: "Private edited title" })
assert.equal(hiddenEdit.catalogueVisible, false, "An older client omitting visibility cannot unhide a programme")
const beforeVisibilityFailure = structuredClone({ programs, links, markers })
failVisibilityWrite = true
await assert.rejects(updateProgramContent(database, privateDraft.id, { ...input([c1], hiddenEdit.updatedAt), catalogueVisible: true }), /visibility storage unavailable/)
assert.deepEqual({ programs, links, markers }, beforeVisibilityFailure, "Visibility write failure rolls back metadata, links and revision together")
failVisibilityWrite = false

// Exercise the actual route middleware and handlers. Authentication success is seeded at its existing boundary.
const client = prisma as any
client.$transaction = database.$transaction
client.program.findUnique = tx.program.findUnique
client.program.findMany = tx.program.findMany
client.course.findMany = tx.course.findMany
client.$queryRawUnsafe = tx.$queryRawUnsafe
client.$executeRawUnsafe = tx.$executeRawUnsafe
client.$queryRaw = async () => [{ table_name: "Course", column_name: "publicationStatus" }]
client.adminAuditLog.create = async () => { auditCount += 1; return {} }
type Handler = (req: any, res: any, next: () => void) => unknown
const handlers = (method: string, path: string): Handler[] => {
  const route = (adminProgramsRouter as any).stack.find((layer: any) => layer.route?.path === path && layer.route.methods[method])?.route
  assert(route)
  return route.stack.map((layer: any) => layer.handle)
}
const put = handlers("put", "/:id")
assert.equal(put[0], requireAuth)
assert(put.includes(requireCsrf))
async function request(stack: Handler[], role: string | null, csrf: boolean, body?: unknown, authenticated = false) {
  let status = 200, payload: any = null
  const req = {
    method: "PUT", originalUrl: "/api/v1/admin/programs/" + p1, params: { id: p1 }, body,
    headers: { cookie: csrf ? "csrf=program-test" : "" },
    get(name: string) { return name === "x-csrf-token" && csrf ? "program-test" : undefined },
    auth: role ? { user: { id: p1 }, roles: [{ name: role }] } : undefined,
  }
  const res = { status(value: number) { status = value; return res }, setHeader() {}, json(value: unknown) { payload = value; return res } }
  async function run(index: number): Promise<void> {
    if (index >= stack.length) return
    let next: Promise<void> | null = null
    await stack[index](req, res, () => { next = run(index + 1) })
    if (next) await next
  }
  await run(authenticated ? 1 : 0)
  return { status, payload }
}
const beforeDenied = txCount
assert.equal((await request(put, null, false)).status, 401)
assert.equal((await request(handlers("get", "/"), null, false)).status, 401)
assert.equal((await request(handlers("get", "/"), "PLATFORM_ADMIN", false, undefined, true)).status, 403)
assert.equal((await request(handlers("post", "/"), "PLATFORM_ADMIN", true, {}, true)).status, 403)
assert.equal((await request(put, "PLATFORM_ADMIN", true, {}, true)).status, 403)
assert.equal((await request(put, "STUDENT", true, {}, true)).status, 403)
assert.equal((await request(put, "ADMIN", false, {}, true)).status, 403)
assert.equal(txCount, beforeDenied)
assert.equal((await request(put, "ADMIN", true, { ...input([], unlinked.updatedAt), price: 1499 }, true)).status, 400)
const saved = await request(put, "ADMIN", true, input([c1], unlinked.updatedAt), true)
assert.equal(saved.status, 200)
assert.equal(auditCount, 1)
assert.equal((await request(put, "ADMIN", true, input([], unlinked.updatedAt), true)).status, 409)
failMarker = true
assert.equal((await request(put, "ADMIN", true, input([], saved.payload.data.updatedAt), true)).status, 503)
assert.equal(auditCount, 1, "Failed saves cannot audit success")
failMarker = false

// Public catalogue and both new-enrolment entry points enforce the same hide setting.
const hidden = await updateProgramContent(database, p1, { ...input([c1], saved.payload.data.updatedAt), enrollmentStatus: "OPEN", catalogueVisible: false })
assert.equal(hidden.catalogueVisible, false)
const visibilityKey = PROGRAM_CATALOGUE_VISIBILITY_PREFIX + p1
markers.set("unrelated_private_setting", "not readable by the public catalogue")
type PublicResult = { status: number; payload: any; failure: unknown }
async function callRoute(router: any, method: string, path: string, req: any): Promise<PublicResult> {
  const route = router.stack.find((layer: any) => layer.route?.path === path && layer.route.methods[method])?.route
  assert(route)
  const result: PublicResult = { status: 200, payload: null, failure: null }
  const response = {
    status(status: number) { result.status = status; return response },
    setHeader() {}, set() { return response },
    json(value: unknown) { result.payload = value; return response },
  }
  await route.stack.at(-1).handle(req, response, (error: unknown) => { result.failure = error })
  return result
}
const catalogueRequest = () => callRoute(catalogRouter, "get", "/programs", {})
const detailRequest = () => callRoute(catalogRouter, "get", "/programs/:slug", { params: { slug: "data-analytics-pro" } })
// This fixture exercises a programme with no separate batch listing.
client.publicProgramme.findFirst = async () => null
const offerRequest = () => callRoute(paymentsRouter, "get", "/offer", { query: { targetKind: "program", targetSlug: "data-analytics-pro" } })
let existingEnrollment = false
client.userEnrollment.findUnique = async () => existingEnrollment ? { id: "existing-enrolment", status: "active", certificateEligible: false, certificateStatus: "not_started", lastAccessedNodeId: null } : null
client.userEnrollment.findFirst = client.userEnrollment.findUnique
client.session.findUnique = async () => ({ id: "test-session", expiresAt: new Date(Date.now() + 60_000), user: { id: "existing-learner", roles: [] } })
client.lessonProgress.findMany = async () => []
client.quizAttempt.findMany = async () => []
client.assignmentProgress.findMany = async () => []
const enrolRequest = () => callRoute(lmsRouter, "post", "/enrollments", { body: { programSlug: "data-analytics-pro" }, auth: { user: { id: "existing-learner" } } })
const accessRequest = (signedIn: boolean) => callRoute(lmsRouter, "get", "/programs/:slug/access", {
  params: { slug: "data-analytics-pro" }, headers: { cookie: signedIn ? "sid=test-session-token" : "" }, get() { return undefined },
})
const publicList = await catalogueRequest()
assert.equal(publicList.failure, null)
assert(!publicList.payload.data.some((program: any) => program.id === p1 || program.id === privateDraft.id), "Hidden programmes are removed from the shared home/course catalogue")
assert.equal((await detailRequest()).status, 404, "A copied programme detail URL stays hidden")
assert.equal((await offerRequest()).status, 404, "A copied checkout URL cannot obtain a hidden programme offer")
assert.equal((await enrolRequest()).status, 404, "The direct enrolment API cannot bypass catalogue hiding")
assert.equal((await accessRequest(false)).status, 404, "Anonymous access checks cannot distinguish a hidden programme")
assert.equal((await accessRequest(true)).status, 404, "Non-enrolled access checks cannot expose a hidden programme name")
existingEnrollment = true
assert.equal((await enrolRequest()).status, 200, "An existing learner can still reopen the hidden programme")
assert.equal((await accessRequest(true)).payload.data.canAccess, true, "An enrolled learner can still check access to the hidden programme")
const visible = await updateProgramContent(database, p1, { ...input([c1], hidden.updatedAt), enrollmentStatus: "OPEN", catalogueVisible: true })
assert.equal(visible.catalogueVisible, true)
assert((await catalogueRequest()).payload.data.some((program: any) => program.id === p1), "Unhiding restores the same record")
assert.equal((await detailRequest()).status, 200)
assert.equal((await offerRequest()).status, 200)
client.publicProgramme.findFirst = async () => ({status:"published",checkout_enabled:false,price_inr:11999})
assert.equal((await offerRequest()).status,404,"A listing switch can close an otherwise visible programme")
client.publicProgramme.findFirst = async () => null
markers.set(visibilityKey, "broken-json")
assert((await catalogueRequest()).failure instanceof Error, "Unreadable visibility cannot silently show withdrawn records")
assert.equal((await offerRequest()).status, 503, "Purchase fails closed when visibility cannot be checked")
assert.equal((await enrolRequest()).status, 200, "A visibility-store failure does not affect an existing learner")
assert.equal((await accessRequest(true)).payload.data.canAccess, true, "Existing programme access does not depend on public visibility storage")
existingEnrollment = false
assert.equal((await enrolRequest()).status, 503, "Visibility failure cannot grant a new free enrolment")
markers.set(visibilityKey, JSON.stringify({ visible: true }))
assert.deepEqual(learnerProgress, { nodeId: "node-keep", completedAt: "2026-12-01" }, "Hide and restore keep learner progress intact")
await prisma.$disconnect()
console.log("admin-programs: auth, CSRF, optimistic edits, rollback, managed links, public visibility, offer gating and existing learner access passed")
