/**
 * Programme authoring and managed-link regression tests.
 * Run with: node --import tsx scripts/test-admin-programs.ts
 * Uses real schemas/services/routes against an in-memory transaction adapter. No live DB.
 */
import assert from "node:assert/strict"
process.env.DATABASE_URL = "postgresql://program_test:program_test@127.0.0.1:1/program_test"
const [{ adminProgramsRouter, createProgramSchema, updateProgramSchema, createProgramContent, updateProgramContent, ProgramEditError },
  { backfillProgramCourseLinks, PROGRAM_CATALOG_MANAGED_PREFIX }, { prisma }, { requireAuth, requireCsrf }] = await Promise.all([
  import("../server/src/routes/admin-programs.ts"), import("../server/src/lib/program-course-links.ts"),
  import("../server/src/lib/prisma.ts"), import("../server/src/lib/auth.ts"),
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
  examPattern: null, examSections: [], enrollmentStatus: "COMING_SOON" as const, upcomingBatch: "", careerSupport: null,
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

type Row = typeof metadata & { id: string; slug: string; updatedAt: Date; createdAt: Date; moduleCount: number; projectCount: number }
type LinkRow = { id: string; programId: string; courseId: string; sortOrder: number }
let programs = new Map<string, Row>([
  [p1, { ...metadata, id: p1, slug: "data-analytics-pro", updatedAt: initialRevision, createdAt: initialRevision, moduleCount: 2, projectCount: 1 }],
  [p2, { ...metadata, id: p2, slug: "data-science-ai", updatedAt: initialRevision, createdAt: initialRevision, moduleCount: 2, projectCount: 1 }],
])
const courses = new Map([
  [c1, { id: c1, slug: "data-analytics", title: "Data Analytics", publicationStatus: "PUBLISHED" }],
  [c2, { id: c2, slug: "python-programming", title: "Python", publicationStatus: "PUBLISHED" }],
  [c3, { id: c3, slug: "product-management", title: "Product Management", publicationStatus: "PUBLISHED" }],
])
let links = new Map<string, LinkRow>()
let markers = new Map<string, string>()
let tableExists = false
let failMarker = false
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
      return value ? args.include ? loaded(value) : structuredClone(value) : null
    },
    async findMany() { return [...programs.values()].map((program) => ({ ...program, _count: { programCourses: [...links.values()].filter((link) => link.programId === program.id).length } })) },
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
    assert(sql.includes('WHERE "key" = $1'), "Only parameterized managed-key reads are allowed")
    return markers.has(String(values[0])) ? [{ key: values[0] }] : []
  },
  async $executeRawUnsafe(sql: string, ...values: unknown[]) {
    if (sql.startsWith("CREATE TABLE")) { tableExists = true; return 0 }
    if (failMarker) throw new Error("marker storage unavailable")
    assert(sql.includes("VALUES ($1, $2, NOW())"))
    assert(String(values[0]).startsWith(PROGRAM_CATALOG_MANAGED_PREFIX))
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

// Exercise the actual route middleware and handlers. Authentication success is seeded at its existing boundary.
const client = prisma as any
client.$transaction = database.$transaction
client.program.findUnique = tx.program.findUnique
client.program.findMany = tx.program.findMany
client.course.findMany = tx.course.findMany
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
await prisma.$disconnect()
console.log("admin-programs: schema, auth, CSRF, optimistic edits, transactional rollback and managed-link restart checks passed")
