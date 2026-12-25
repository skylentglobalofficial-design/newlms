// Manual only. Run on a disposable, seeded PostgreSQL with the web app proxying /api to the test server.
import { strict as assert } from "node:assert"
import { spawnSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { PrismaClient } from "@prisma/client"
import { chromium } from "playwright"

const baseURL = process.env.FRONTEND_URL
for (const url of [baseURL, process.env.DATABASE_URL]) {
  assert.equal(new URL(url).hostname, "127.0.0.1", "Use a local disposable database and server")
}
assert.equal(process.env.NODE_ENV, "test")
assert.deepEqual(process.argv.slice(2), ["--confirm"])
const db = new PrismaClient()
const tag = "qa-live-" + randomUUID()
const course = "/lms/courses/data-analytics"
const lab = "/labs/data-analytics/northwind"
const practice = "/practice/workspaces/data-analytics"
const matrix = [
  ...["roles", "users", "programmes", "organisations", "colleges", "employers", "practice-workspaces",
    "curriculum/courses", "audit", "reports"].map(path => ["/admin/" + path, []]),
  ["/faculty/dashboard", ["faculty"]], ["/faculty/doubts", ["faculty"]],
  ["/college/dashboard", ["college"]], ["/college/dashboard/export.csv", ["college"]],
  ["/career/employer/jobs", ["recruiter"]],
  ...[course, lab, practice].map(path => [path, ["faculty", "student"]]),
]
const pages = {}
const users = {}
function cli(...args) {
  return spawnSync(process.execPath, ["--import", "tsx", "scripts/qa-live-users.ts", ...args], { encoding: "utf8" })
}
function create() {
  const result = cli("create", "--confirm")
  assert.equal(result.status, 0, result.stderr)
  const lines = result.stdout.trim().split("\n").map(line => line.split("\t"))
  assert.equal(lines.length, 5)
  assert.equal(new Set(lines.map(pair => pair[1])).size, 5)
  assert.ok(lines.every(([email, secret]) => email.startsWith("qa-live-") && secret.length >= 32))
  return lines
}
async function request(page, path, status = 200, data, method = "POST") {
  const url = "/api/v1" + path
  const api = page.request
  const result = data === undefined ? await api.get(url) : await api.fetch(url, {
    method, data, headers: { "X-CSRF-Token": (await (await api.get("/api/v1/auth/csrf")).json()).csrfToken },
  })
  assert.equal(result.status(), status, path + " got " + result.status())
  if (result.headers()["content-type"]?.includes("json")) return result.json()
}
async function visible(page, text) {
  await page.getByText(text, { exact: true }).first().waitFor({ state: "visible" })
}
async function run(browser) {
  assert.notEqual(cli("create").status, 0)
  assert.notEqual(cli("cleanup", "--confirm", "--all").status, 0)
  const collision = await db.user.create({ data: { email: "qa-live-admin@skylent.test" } })
  try {
    assert.notEqual(cli("create", "--confirm").status, 0)
    assert.notEqual(cli("cleanup", "--confirm").status, 0)
    assert.equal(await db.userRole.count({ where: { userId: collision.id } }), 0)
  } finally {
    await db.user.delete({ where: { id: collision.id } })
  }
  const visitor = await browser.newPage({ baseURL, serviceWorkers: "block" })
  visitor.setDefaultTimeout(9000)
  await visitor.route("**/*", route => new URL(route.request().url()).origin === baseURL && route.request().method() === "GET"
    ? route.continue() : route.abort())
  for (const slug of ["founding-applied-work-sprint", "founding-live-business-deployment"]) {
    await request(visitor, "/payments/offer?targetKind=workshop&targetSlug=" + slug, 404)
  }
  const pm = (await request(visitor, "/payments/offer?targetKind=course&targetSlug=product-management")).data
  assert.equal(pm.price, 6999)
  await visitor.goto("/checkout?kind=course&slug=product-management")
  await visible(visitor, "Sign in to continue")
  await visitor.getByRole("link", { name: "Refund Policy", exact: true }).first().waitFor()
  await visitor.goto("/terms#enrolment")
  await visitor.locator("#grievance").getByText(/Grievance Officer/).first().waitFor()
  await visitor.close()
  console.log("Closed batches, PM sign-in and legal links passed")
  const first = create()
  const reset = create()
  assert.ok(reset.every((pair, i) => pair[1] !== first[i][1]))
  for (const [email, password] of reset) {
    const page = await browser.newPage({ baseURL, serviceWorkers: "block", viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(6500)
    await page.route("**/*", route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort())
    const auth = await request(page, "/auth/login", 200, { email, password })
    assert.equal(auth.mustChangePassword, false)
    pages[auth.role] = page
    users[auth.role] = auth.user
  }
  assert.deepEqual(Object.keys(pages).sort(), ["college", "faculty", "recruiter", "student", "superadmin"])
  const { superadmin: admin, faculty, recruiter, student, college } = pages
  const outsider = await db.user.create({ data: { email: randomUUID() + "@example.test" } })
  try {
    const tenant = await db.college.findUniqueOrThrow({ where: { slug: "qa-live-college" } })
    await db.collegeMembership.create({ data: { userId: outsider.id, collegeId: tenant.id } })
    assert.notEqual(cli("cleanup", "--confirm").status, 0)
    assert.equal(await db.collegeMembership.count({ where: { userId: outsider.id } }), 1)
    assert.equal(await db.user.count({ where: { email: { startsWith: "qa-live-" } } }), 5)
  } finally {
    await db.user.delete({ where: { id: outsider.id } })
  }
  console.log("CLI confirmation, ownership collisions, shared tenant, reset and five real logins passed")
  for (const [role, page] of Object.entries(pages)) {
    for (const [path, allowed] of matrix) {
      await request(page, path, role === "superadmin" || allowed.includes(role) ? 200 : 403)
    }
  }
  console.log(matrix.length * Object.keys(pages).length, "role/endpoint checks passed")
  const dataCourse = await db.course.findUniqueOrThrow({ where: { slug: "data-analytics" } })
  const assignment = { userId: users.faculty.id, courseId: dataCourse.id }
  await db.facultyCourseAssignment.delete({ where: { userId_courseId: assignment } })
  for (const path of [course, lab, practice]) await request(faculty, path, 403)
  await db.facultyCourseAssignment.create({ data: assignment })
  const enrollment = { userId: users.student.id, courseId: dataCourse.id }
  await db.userEnrollment.delete({ where: { userId_courseId: enrollment } })
  for (const path of [course, lab, practice]) await request(student, path, 403)
  await db.userEnrollment.create({ data: enrollment })
  for (const page of [admin, faculty]) {
    const workspace = (await request(page, course)).data
    assert.ok(workspace.preview && workspace.enrollment === null)
    const writes = []
    page.on("request", r => { if (r.method() !== "GET" && /\/api\/v1\/(lms|labs)\//.test(r.url())) writes.push(r.url()) })
    await page.goto("/learn/data-analytics")
    await visible(page, "Read-only preview")
    await page.getByText("Preview SQL lab").click()
    await visible(page, "SQL examples")
    assert.equal(await page.getByRole("button", { name: /Run query|Save work/ }).count(), 0)
    assert.equal(writes.length, 0)
    const legacy = await db.userEnrollment.create({ data: {
      userId: page === admin ? users.superadmin.id : users.faculty.id, courseId: dataCourse.id,
    } })
    assert.equal((await request(page, course)).data.preview, true)
    await request(page, course + "/lessons/l1/progress", 403, { action: "complete" })
    await request(page, lab + "/sql/run", 403, { query: "SELECT 1" })
    await request(page, lab + "/work", 403, { operation: "valid_net_revenue" })
    await db.userEnrollment.delete({ where: { id: legacy.id } })
  }
  assert.equal(await db.userEnrollment.count({ where: { userId: { in: [users.superadmin.id, users.faculty.id] } } }), 0)
  console.log("A4 F1 preview, denials and write isolation passed")
  await student.setViewportSize({ width: 390, height: 844 })
  for (const path of ["/os/practice/data-analytics", "/os/projects/data-analytics/northwind-commercial-review"]) {
    await student.goto(path)
    if (path.includes("practice")) await student.waitForURL("**/os/labs/data-analytics/northwind?mode=sql")
    if (path.includes("practice")) await student.getByRole("tab", { name: "Retail Sales SQL" }).waitFor()
    const nav = student.locator(".auth-shell-bottom-nav")
    await nav.locator("button").nth(4).waitFor({ state: "visible" })
    assert.equal(await nav.locator("button").count(), 5)
    assert.ok(!/Certificates/.test(await nav.innerText()))
    assert.ok(await nav.evaluate(n => n.scrollWidth <= n.clientWidth + 1))
  }
  await student.setViewportSize({ width: 1440, height: 900 })
  console.log("S2 S4 SQL routing and both 390px navs passed")

  const { data: listings } = await request(admin, "/admin/programmes")
  const { id, tuition_slot, revision, updated_at, ...template } = listings.find(item => item.tuition_slot === "workshop")
  const body = { ...template, title: "QA listing", slug: tag, checkout_kind: null, checkout_slug: null, fee_inr: 5000 }
  const endpoint = "/admin/programmes"
  for (const invalid of [
    { title: "xyz" }, { category: "zzz" }, { short_summary: "TBD" }, { curriculum_modules: [] },
    { curriculum_modules: [{ ...body.curriculum_modules[0], deliverable: "xxxx" }] },
    { capstone_project: { ...body.capstone_project, description: "placeholder" } },
  ]) await request(admin, endpoint, 400, { ...body, ...invalid })
  const draft = (await request(admin, endpoint, 201, { ...body, title: "xyz", status: "draft" })).data
  await request(admin, endpoint + "/" + draft.id, 400, {
    programme: { ...body, category: "zzz" }, revision: draft.revision,
  }, "PUT")
  let listing = (await request(admin, endpoint + "/" + draft.id, 200, {
    programme: body, revision: draft.revision,
  }, "PUT")).data
  for (const fee_inr of [0, 499, 4999, 11999, 500000, 6999]) {
    listing = (await request(admin, endpoint + "/" + listing.id, 200, {
      programme: { ...body, fee_inr }, revision: listing.revision,
    }, "PUT")).data
    assert.equal(listing.fee_inr, fee_inr)
  }
  for (const fee_inr of [-1, 3.5, 500001]) await request(admin, endpoint, 400, { ...body, fee_inr })
  await request(admin, endpoint + "/" + id, 400, { programme: { ...template, fee_inr: 5000 }, revision }, "PUT")
  await admin.goto("/dashboard/admin#catalogue")
  await admin.locator('.programme-editor option[value="' + listing.id + '"]').waitFor({ state: "attached" })
  await admin.getByLabel("Edit listing").selectOption(listing.id)
  await admin.getByLabel("Hero image URL").fill("/images/qa-invalid.jpg")
  await admin.getByText(/Image could not load/).waitFor()
  await admin.getByLabel("Upload hero image").setInputFiles("public/images/data-analytics.jpg")
  await admin.locator('img[alt="Hero preview"][src^="blob:"]').waitFor()
  await admin.getByLabel("Fee in INR").fill("5000")
  await admin.getByText("Save programme", { exact: true }).click()
  await admin.getByText(/QA listing saved as published/).waitFor()
  await admin.goto("/programmes/" + tag)
  await admin.waitForFunction(() => document.querySelector('img.site-photo[src^="/api/public/programmes/hero/"]')?.naturalWidth > 0)
  await request(admin, endpoint + "/" + listing.id, 200, {
    programme: { ...body, hero_image_url: "/images/qa-invalid.jpg" }, revision: listing.revision + 1,
  }, "PUT")
  await admin.reload()
  await admin.waitForFunction(() => [...document.querySelectorAll("img.site-photo")].some(img => img.naturalWidth > 0 && !img.src.includes("qa-invalid")))
  console.log("A1 A2 A5 fees, upload, warning, saved image and fallback passed")

  await admin.goto("/dashboard/admin#orgs")
  await admin.getByLabel("College name").fill("QA isolated college")
  await admin.getByLabel("College slug").fill(tag)
  await admin.getByText("Create college", { exact: true }).click()
  await visible(admin, "QA isolated college")
  const campus = (await request(admin, "/admin/colleges")).data.find(c => c.slug === tag)
  await admin.goto("/dashboard/admin#users")
  const row = admin.locator("#admin-users li").filter({ hasText: users.college.email })
  const role = row.getByLabel(/Role for/)
  const picker = row.getByLabel(/College for/)
  assert.equal(await role.inputValue(), "college")
  const original = await picker.inputValue()
  assert.ok(original)
  for (const next of [campus.id, original]) {
    await picker.selectOption(next)
    const saved = admin.waitForResponse(r => r.url().endsWith("/role") && r.request().method() === "PATCH")
    await row.getByText("Save role").click()
    assert.equal((await saved).status(), 200)
    await admin.reload()
    assert.equal(await picker.inputValue(), next)
  }
  await request(college, "/college/dashboard?collegeId=" + campus.id, 403)
  await db.collegeMembership.create({ data: { collegeId: original, userId: users.student.id } })
  await college.goto("/dashboard/college")
  await college.getByRole("button", { name: "Enrolments", exact: true }).click()
  await college.locator("table[aria-label=Enrolments] tbody tr").filter({ hasText: users.student.id }).filter({ hasText: users.student.displayName }).waitFor()
  console.log("A3 C2 college provisioning, persistence, isolation and learner ID passed")

  const employer = (await request(recruiter, "/career/employer/jobs")).employers[0]
  const job = (await request(recruiter, "/career/employer/jobs", 201, {
    title: tag, description: "Isolated role audit listing", skills: [], status: "OPEN",
  })).data
  assert.equal(job.status, "DRAFT")
  await recruiter.goto("/dashboard/recruiter")
  await visible(recruiter, "Employer verification pending — publish unlocks after admin approval")
  await visible(recruiter, "ACTIVE JOB POSTINGS (0)")
  assert.ok(await recruiter.getByRole("button", { name: "Publish", exact: true }).isDisabled())
  const publish = "/career/employer/jobs/" + job.id + "/publish"
  await request(recruiter, publish, 403, {})
  await db.job.update({ where: { id: job.id }, data: { status: "OPEN" } })
  assert.equal((await request(student, "/career/jobs?employerId=" + employer.id)).data.length, 0)
  await request(student, "/career/jobs/" + job.id, 404)
  await request(admin, "/admin/employers/" + employer.id + "/verify", 200, {})
  await request(recruiter, publish, 200, {})
  await recruiter.reload()
  await visible(recruiter, "ACTIVE JOB POSTINGS (1)")
  assert.equal((await request(student, "/career/jobs/" + job.id)).data.skillMatch, null)
  await db.careerOsAccess.create({ data: { userId: users.student.id, reason: tag } })
  await student.goto("/career-os/jobs")
  await student.locator(".job-result-row").filter({ hasText: tag }).click()
  for (const selector of [".job-result-row", ".career-jobs-detail"]) {
    await student.locator(selector).getByText("No required skills listed").first().waitFor()
  }
  console.log("R1 R3 S1 pending/approved publishing, counts and unscored jobs passed")

  await db.skylentCertificate.create({ data: {
    code: tag, userId: users.student.id, courseId: dataCourse.id, learnerName: users.student.displayName, courseTitle: dataCourse.title,
  } })
  await student.goto("/dashboard/student#student-evidence")
  const card = student.locator("#student-evidence")
  await card.getByText(new RegExp(tag)).waitFor()
  assert.doesNotMatch(await card.innerText(), /coming soon/i)
  await student.goto("/account/password")
  await visible(student, "Update your password")
  await db.user.update({ where: { id: users.student.id }, data: { mustChangePassword: true } })
  await student.reload()
  await visible(student, "Change your password")
  console.log("S3 S6 issued certificate and both password states passed")
}

assert.equal(await db.user.count({ where: { email: { startsWith: "qa-live-" } } }), 0, "Use a clean test database")
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  await run(browser)
} finally {
  await browser.close()
  await db.skylentCertificate.deleteMany({ where: { code: tag } })
  await db.publicProgramme.deleteMany({ where: { slug: tag } })
  await db.college.deleteMany({ where: { slug: tag } })
  assert.equal(cli("cleanup", "--confirm").status, 0)
  assert.equal(cli("cleanup", "--confirm").status, 0)
  assert.equal(await db.college.count({ where: { slug: "qa-live-college" } }), 0)
  assert.equal(await db.employer.count({ where: { slug: "qa-live-employer" } }), 0)
  assert.equal(await db.user.count({ where: { email: { startsWith: "qa-live-" } } }), 0)
  await db.$disconnect()
}
