// Manual only. Run against a disposable, seeded PostgreSQL database and a local production build.
// NODE_ENV=test FRONTEND_URL=http://127.0.0.1:8443 node --test scripts/test-dashboard-progress.mjs
import { strict as assert } from "node:assert"
import { randomBytes, randomUUID } from "node:crypto"
import { before, after, test } from "node:test"
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcrypt"
import { chromium } from "playwright"

const baseURL = process.env.FRONTEND_URL
assert.equal(process.env.NODE_ENV, "test")
for (const url of [baseURL, process.env.DATABASE_URL]) assert.equal(new URL(url).hostname, "127.0.0.1")
const db = new PrismaClient()
const tag = "progress-" + randomUUID()
const ids = []
const colleges = [], orgs = []
const pages = {}
const secret = randomBytes(32).toString("base64url")
let browser, learner, assigned, other, empty, done, programme
const at = new Date("2026-01-12T14:30:00Z")

async function get(page, path, status = 200) {
  const r = await page.request.get("/api/v1" + path)
  assert.equal(r.status(), status, path + " returned " + r.status())
  return path.includes("export.csv") ? r.text() : (await r.json()).data
}
async function account(name, role, index) {
  const user = await db.user.create({ data: {
    email: randomUUID() + "@example.test", displayName: name, passwordHash: await bcrypt.hash(secret, 10),
    roles: { create: { role: { connectOrCreate: { where: { name: role }, create: { name: role } } } } },
  } })
  ids.push(user.id)
  if (index != null && role !== "ORGANISATION_ADMIN") {
    await db.collegeMembership.create({ data: { userId: user.id, collegeId: colleges[index].id } })
  }
  if (index != null && role !== "COLLEGE_ADMIN") {
    await db.organisationMembership.create({ data: { userId: user.id, organisationId: orgs[index].id } })
  }
  return user
}
async function login(user) {
  const page = await browser.newPage({ baseURL, serviceWorkers: "block" })
  page.setDefaultTimeout(8000)
  await page.route("**/*", r => {
    const url = new URL(r.request().url())
    return url.origin === baseURL && r.request().method() === "GET" ? r.continue() : r.abort()
  })
  const { csrfToken } = await (await page.request.get("/api/v1/auth/csrf")).json()
  const login = await page.request.post("/api/v1/auth/login", {
    headers: { "X-CSRF-Token": csrfToken }, data: { email: user.email, password: secret },
  })
  assert.equal(login.status(), 200)
  return page
}
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--disable-dev-shm-usage"] })
  for (const n of [0, 1]) {
    const data = { name: "Campus " + n, slug: tag + "-" + n }
    colleges.push(await db.college.create({ data }))
    orgs.push(await db.organisation.create({ data }))
  }
  const faculty = await account("Mentor", "FACULTY")
  learner = await account("Jaya", "STUDENT", 0)
  const outsider = await account("OtherCampus", "STUDENT", 1)
  await account("Unenrolled", "STUDENT", 0)
  await account("=42", "STUDENT", 0)
  pages.faculty = await login(faculty)
  pages.college = await login(await account("College", "COLLEGE_ADMIN", 0))
  pages.organisation = await login(await account("Organisation", "ORGANISATION_ADMIN", 0))
  pages.student = await login(learner)

  async function course(slug) {
    return db.course.findUniqueOrThrow({ where: { slug }, include: { curriculum: { include: { nodes: true } } } })
  }
  // The first dashboard read syncs the seeded curriculum. Count the same nodes the UI will use.
  await get(pages.faculty, "/faculty/dashboard")
  assigned = await course("data-analytics")
  other = await course("python-programming")
  empty = await course("power-bi")
  programme = await db.program.findUniqueOrThrow({ where: { slug: "data-science-ai" } })
  await db.facultyCourseAssignment.createMany({ data: [assigned, empty].map(c => ({ userId: faculty.id, courseId: c.id })) })
  const direct = await db.userEnrollment.create({ data: { userId: learner.id, courseId: assigned.id } })
  const linked = await db.userEnrollment.create({ data: { userId: learner.id, programId: programme.id } })
  await db.userEnrollment.create({ data: { userId: outsider.id, courseId: other.id } })
  done = await course("full-stack-web")
  await db.facultyCourseAssignment.create({ data: { userId: faculty.id, courseId: done.id } })
  await db.userEnrollment.create({ data: { userId: learner.id, courseId: done.id, status: "completed",
    lessonProgress: { create: done.curriculum.flatMap(m => m.nodes).map(node => ({ nodeId: node.id, completedAt: at, lastAccessedAt: at })) },
  } })
  await db.lessonProgress.createMany({ data: [
    { enrollmentId: direct.id, nodeId: assigned.curriculum[0].nodes[0].id, completedAt: at, lastAccessedAt: at },
    { enrollmentId: linked.id, nodeId: other.curriculum[0].nodes[0].id, completedAt: at, lastAccessedAt: new Date() },
  ] })
  await db.skylentCertificate.createMany({ data: [done, assigned].map(c => ({
    userId: learner.id, code: randomUUID(), courseId: c.id, courseTitle: c.title,
    learnerName: learner.displayName, revoked: c.id === assigned.id,
  })) })
})
after(async () => {
  await browser?.close()
  await db.skylentCertificate.deleteMany({ where: { userId: { in: ids } } })
  await db.user.deleteMany({ where: { id: { in: ids } } })
  await db.college.deleteMany({ where: { id: { in: colleges.map(c => c.id) } } })
  await db.organisation.deleteMany({ where: { id: { in: orgs.map(c => c.id) } } })
  await db.$disconnect()
})

async function nav(page, name) {
  await page.locator(".auth-shell-topbar").waitFor()
  const button = page.getByRole("button", { name, exact: true }).first()
  if (!(await button.isVisible())) await page.getByRole("button", { name: "Open menu" }).click()
  await page.getByRole("button", { name, exact: true }).first().click()
}
async function fits(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 &&
    [...document.querySelectorAll("table")].every(t => t.getBoundingClientRect().right <= innerWidth + 1)))
}
async function csv(page, name) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByText(name, { exact: true }).click()])
  const chunks = []
  for await (const chunk of await download.createReadStream()) chunks.push(chunk)
  return Buffer.concat(chunks).toString()
}

test("role gates on progress, dashboards and exports", async () => {
  for (const path of ["/faculty/progress", "/college/dashboard", "/organisation/dashboard",
    "/college/dashboard/export.csv", "/organisation/dashboard/export.csv"]) await get(pages.student, path, 403)
  await get(pages.college, "/organisation/dashboard/export.csv", 403)
  await get(pages.organisation, "/college/dashboard/export.csv", 403)
  await get(pages.faculty, "/college/dashboard", 403)
})
test("programme-only learner is visible only through the assigned course", async () => {
  const member = await account("Linked", "STUDENT")
  const enrollment = await db.userEnrollment.create({ data: { userId: member.id, programId: programme.id } })
  try {
    await db.lessonProgress.create({ data: {
      enrollmentId: enrollment.id, nodeId: other.curriculum[0].nodes[0].id, completedAt: at,
    } })
    const row = (await get(pages.faculty, "/faculty/progress")).find(r => r.learnerName === "Linked")
    assert.equal(row.courseTitle, assigned.title)
    assert.equal(row.lastActivity, null)
    assert.equal(row.completedCount, 0)
  } finally {
    await db.userEnrollment.delete({ where: { id: enrollment.id } })
  }
})
for (const width of [1440, 390]) {
  async function open(role, path = "/dashboard/" + role) {
    const p = pages[role]
    await p.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await p.goto(path)
    return p
  }
  test(width + " F2 scope, lesson progress, filter and empty state", async () => {
    const p = await open("faculty")
    await get(p, "/faculty/progress?courseId=" + other.id, 403)
    await get(p, "/faculty/progress?courseSlug=" + other.slug, 403)
    const rows = await get(p, "/faculty/progress")
    assert.equal(rows.length, 2)
    const analytics = rows.find(row => row.courseTitle === assigned.title)
    const fullStack = rows.find(row => row.courseTitle === done.title)
    assert.ok(analytics && fullStack)
    assert.equal(analytics.lastActivity, at.toISOString())
    assert.equal(analytics.learnerName, "Jaya")
    assert.equal(analytics.completedCount, 1)
    assert.equal(analytics.totalLessons, assigned.curriculum.flatMap(m => m.nodes).length)
    assert.equal(fullStack.learnerName, "Jaya")
    assert.equal(fullStack.completionPercent, 100)
    await nav(p, "Progress")
    const table = p.getByRole("table", { name: "Learner progress" })
    await table.getByText("Jaya").nth(1).waitFor()
    const select = p.getByRole("combobox", { name: "Course", exact: true })
    assert.equal(await select.inputValue(), "")
    assert.equal(await select.locator("option:checked").innerText(), "All assigned courses")
    assert.equal(await table.locator("tbody tr").count(), 2)
    assert.match(await table.innerText(), /7%/)
    assert.match(await table.innerText(), /100%/)
    assert.deepEqual(await table.locator("time").evaluateAll(times => times.map(t => t.dateTime)), [at.toISOString(), at.toISOString()])
    await fits(p)
    await select.selectOption(empty.slug)
    await p.getByText("No learners are enrolled in this course.").waitFor()
    await select.selectOption(assigned.slug)
    await table.getByText("Jaya").waitFor()
    assert.equal(await table.locator("tbody tr").count(), 1)
    assert.match(await table.innerText(), /Data Analytics/)
  })
  test(width + " F3 account link", async () => {
    const p = await open("faculty")
    await p.getByRole("link", { name: "Account & Password" }).click()
    await p.getByText("Update your password", { exact: true }).waitFor()
    assert.equal(new URL(p.url()).pathname, "/account/password")
  })
  test(width + " public programme category filter omits test categories", async () => {
    const p = pages.student
    await p.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await p.goto("/programmes")
    if (width === 390) await p.getByRole("button", { name: "Filters", exact: true }).click()
    const category = p.getByRole("combobox", { name: "Category", exact: true })
    await category.waitFor()
    const options = (await category.locator("option").allTextContents()).map(text => text.trim())
    assert.deepEqual(options, ["All categories", "Data & AI", "Full Stack", "Product", "Career Tracks"])
  })
  for (const scope of ["college", "organisation"]) {
    const isCollege = scope === "college"
    const endpoint = "/" + scope + "/dashboard"
    test(width + " " + scope + " tenant enforcement and readiness totals", async () => {
      const p = pages[scope]
      const tenants = isCollege ? colleges : orgs
      for (const suffix of ["", "/export.csv", "/export.csv?view=readiness"]) {
        await get(p, endpoint + suffix + (suffix.includes("?") ? "&" : "?") + scope + "Id=" + tenants[1].id, 403)
      }
      const data = await get(p, endpoint + "?" + scope + "Id=" + tenants[0].id)
      assert.doesNotMatch(JSON.stringify(data), /OtherCampus/)
      assert.deepEqual(data.readiness, { enrolledLearners: 1, activeCourses: 2, completionRatePercent: 33,
        issuedCertificates: 1, totalEnrolments: 3, completedEnrolments: 1 })
      const report = await get(p, endpoint + "/export.csv")
      assert.match(report, /Jaya/)
      assert.doesNotMatch(report, /OtherCampus/)
    })
    test(width + " " + scope + " operational tables and filtered export", async () => {
      const p = await open(scope)
      await nav(p, isCollege ? "Enrolments" : "Programmes")
      const table = p.getByRole("table", { name: isCollege ? "Enrolments" : "Learner progress" })
      await table.getByText("Jaya").first().waitFor()
      assert.equal(await table.locator("tbody tr").count(), 3)
      assert.ok((await table.innerText()).includes(learner.id))
      await fits(p)
      await p.getByRole("combobox", { name: "Course or programme", exact: true }).selectOption({ label: programme.name })
      assert.equal(await table.locator("tbody tr").count(), 1)
      // Two completed nodes across both linked courses, including the direct enrolment.
      const lessonCount = [assigned, other].flatMap(c => c.curriculum.flatMap(m => m.nodes)).length
      await table.getByText(Math.round(200 / lessonCount) + "%", { exact: true }).waitFor()
      const filtered = await csv(p, isCollege ? "Export enrolments CSV" : "Export learner progress CSV")
      assert.ok(filtered.includes(programme.name) && filtered.includes(learner.id))
      assert.equal(filtered.trim().split("\n").length, 2)
      if (isCollege) {
        await nav(p, "Members")
        await p.getByRole("combobox", { name: "Status", exact: true }).selectOption("not_enrolled")
        const members = await csv(p, "Export members CSV")
        assert.match(members, /Unenrolled/)
        assert.ok(members.includes("\"'=42\""))
        assert.doesNotMatch(members, /Jaya|OtherCampus/)
        await p.getByLabel("Search learners").fill("unknown")
        await p.getByText("No results match these filters.").waitFor()
      } else {
        await p.getByRole("table", { name: "Programme progress" }).getByText(programme.name).waitFor()
      }
    })
    test(width + " " + scope + " reports, print layout and readiness CSV", async () => {
      const p = await open(scope)
      await nav(p, "Reports")
      const summary = p.getByLabel("Readiness summary")
      await summary.getByText("33%").waitFor()
      assert.ok(await summary.evaluate(el => [...el.children].every(cell =>
        [...cell.children].every(text => text.getBoundingClientRect().right <= cell.getBoundingClientRect().right + 1),
      )))
      await fits(p)
      const text = await csv(p, isCollege ? "Export readiness CSV" : "Export team readiness CSV")
      assert.ok(text.includes('"1","2","33%","1"') && text.includes(programme.name))
      assert.doesNotMatch(text, /OtherCampus/)
      await p.emulateMedia({ media: "print" })
      try {
        assert.ok(await summary.isVisible())
        assert.ok(!await p.locator(".auth-shell-topbar").isVisible())
        assert.ok((await p.pdf({ format: "A4" })).length > 1000)
      } finally { await p.emulateMedia({ media: "screen" }) }
    })
  }
  test(width + " S5 six programme links and previews have zero 404s", async () => {
    const page = pages.student
    const errors = []
    const onResponse = r => { if (r.status() === 404) errors.push(new URL(r.url()).pathname) }
    const onError = e => errors.push(e.name)
    const onConsole = message => {
      if (message.type() === "error" && /\b404\b/.test(message.text())) errors.push("Console 404")
    }
    page.on("console", onConsole)
    page.on("response", onResponse)
    page.on("pageerror", onError)
    try {
      await open("student", "/dashboard/student#explore-programmes")
      const cards = page.locator('#live-courses a.sk-course-card__link[href^="/programmes/"]')
      await page.locator(".course-catalogue__results").getByText(/open for enrolment/).waitFor()
      await cards.nth(5).waitFor()
      const urls = await cards.evaluateAll(links => links.map(a => a.getAttribute("href")))
      assert.equal(urls.length, 6)
      const published = (await (await page.request.get("/api/public/programmes")).json()).data
      for (const [i, url] of urls.entries()) {
        assert.ok(published.some(item => url === "/programmes/" + item.slug), url)
        await cards.nth(i).click()
        const dialog = page.getByRole("dialog", { name: "Course details" })
        await dialog.locator(".pld-back").waitFor()
        assert.equal(await dialog.getByText("Open full page").getAttribute("href"), url)
        await dialog.getByRole("button", { name: "Close details" }).click()
        await dialog.waitFor({ state: "hidden" })
      }
      for (const url of new Set(urls)) {
        await page.goto(url)
        await page.locator("main h1").first().waitFor()
        await page.waitForLoadState("networkidle")
      }
      for (const slug of ["data-analytics-pro", "data-science-ai", "full-stack", "generative-ai-program", "product-management", "sql-certificate"]) {
        await page.goto("/programmes/" + slug)
        await page.locator("main h1").first().waitFor()
        assert.ok(published.some(item => "/programmes/" + item.slug === new URL(page.url()).pathname))
      }
      assert.deepEqual(errors, [])
    } finally {
      page.off("console", onConsole)
      page.off("response", onResponse)
      page.off("pageerror", onError)
    }
  })
}
