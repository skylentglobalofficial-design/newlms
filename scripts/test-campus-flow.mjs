// Disposable QA database only. Exercise the real HTTP routes, cookie sessions and rendered pages.
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { pathToFileURL } from "node:url"
import { PrismaClient } from "@prisma/client"
const db = new URL(process.env.DATABASE_URL)
const origin = "http://127.0.0.1:3099"
assert(
  db.hostname === "127.0.0.1" &&
    db.pathname === "/skylent_qa" &&
    process.env.DIRECT_URL === db.href &&
    process.env.FRONTEND_URL === origin,
)
const password = process.env.DEMO_ACCOUNTS_PASSWORD
assert(password?.length >= 12)
const prisma = new PrismaClient()
const { chromium } = await import(
  process.env.HOMEPAGE_PLAYWRIGHT_MODULE
    ? pathToFileURL(process.env.HOMEPAGE_PLAYWRIGHT_MODULE).href
    : "playwright"
)
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH })
const errors = []
const id = randomUUID().slice(0, 8),
  slug = "qa-sql-" + id,
  title = "Query clinic " + id
async function session(role, width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" })
  const page = await context.newPage()
  page.setDefaultTimeout(14000)
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 160))
  })
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + new URL(r.url()).pathname)
  })
  const api = origin + "/api/v1"
  async function call(path, data, method = data ? "POST" : "GET") {
    const csrf = (await context.cookies()).find((c) => c.name === "csrf")?.value
    const r = await context.request.fetch(api + path, {
      method,
      data,
      headers: { "X-CSRF-Token": csrf ?? "" },
    })
    const body = await r.json()
    assert(r.ok(), method + " " + path + " " + r.status() + " " + body.error)
    return body.data
  }
  if (role) {
    await call("/auth/csrf")
    await call("/auth/login", { email: "demo-" + role + "@skylent.invalid", password })
  }
  return { page, call }
}
async function fits(page) {
  await page.waitForLoadState("networkidle")
  assert(
    await page.evaluate(() => {
      const el = document.querySelector(".auth-shell-content") ?? document.documentElement
      return el.clientWidth >= el.scrollWidth && document.documentElement.scrollWidth <= innerWidth
    }),
    "Overflow in " + page.url(),
  )
}
const course = await prisma.course.findFirstOrThrow({ where: { slug: "demo-teaching-course" } })
const requests = [],
  listings = [],
  groups = []
let moduleId, enrollmentId, contactId, collegeId
try {
  const { call: admin, page: control } = await session("admin")
  const { call: teacher, page: studio } = await session("teacher")
  const { call: student, page: learn } = await session("student", 390)
  const { page: publicPage } = await session(null, 375)
  const {
    id: ignored,
    tuition_slot,
    updated_at,
    revision,
    ...template
  } = (await admin("/admin/programmes")).find((p) => !p.tuition_slot && p.type === "skill_course")
  const fields = {
    ...template,
    slug,
    portal: "both",
    title,
    courseId: course.id,
    checkout_enabled: false,
    checkout_kind: null,
    checkout_slug: null,
    status: "published",
    is_featured: true,
    interview_slots: 1,
  }
  const entry = await admin("/admin/programmes", fields)
  listings.push(entry.id)
  await control.goto(origin + "/dashboard/admin#catalogue")
  const editor = control.locator(".programme-editor")
  await editor.locator("select").first().selectOption(entry.id)
  await editor.locator('[name="courseId"] option[value="' + course.id + '"]').waitFor({ state: "attached" })
  await editor.locator('[name="schedule"]').fill("Saturday clinic")
  const edited = title + " revised"
  await editor.locator('[name="title"]').fill(edited)
  await editor.locator('[name="fee"]').fill("799")
  await editor.locator(".pe-save").click()
  await editor.getByText(/saved as published/).waitFor()
  for (const path of ["/", "/colleges"]) {
    await publicPage.goto(origin + path)
    await publicPage.getByRole("link", { name: edited, exact: true }).first().waitFor()
    await fits(publicPage)
  }
  const listing = await admin("/public/catalog/" + slug)
  assert.equal(listing.schedule_label, "Saturday clinic")
  assert.equal(listing.audience, "both")
  console.log("Admin create and edit appeared on both portals")
  assert.equal(listing.price_inr, 799)
  const applicant = "qa-partner-" + id + "@example.test"
  contactId = (await prisma.user.create({ data: { email: applicant, displayName: "Partner Contact" } })).id
  const form = publicPage.locator("#request")
  await form.getByLabel("Full name", { exact: true }).fill("Partner Contact")
  await form.getByLabel("Email", { exact: true }).fill(applicant)
  await form.getByLabel("College / institution").fill("QA campus " + id)
  await form.locator("textarea").fill("BCA placement cell for our upcoming cohort")
  await form.locator("input[type=checkbox]").check()
  await form.getByRole("button", { name: /Request 2-Day Campus Bootcamp/ }).click()
  await form.getByText(/Enquiry received/).waitFor()
  const office = await admin("/campus/office")
  const lead = office.requests.find((r) => r.email === applicant)
  requests.push(lead.id)
  assert.equal(lead.institutionName, "QA campus " + id)
  await admin("/campus/approve/" + lead.id, { scope: "college", programmeId: entry.id })
  collegeId = (await prisma.collegeMembership.findFirstOrThrow({ where: { userId: contactId } })).collegeId
  assert(await prisma.userRole.findFirst({ where: { userId: contactId, role: { name: "COLLEGE_ADMIN" } } }))
  console.log("Public campus form, approval and administrator membership passed")
  const mentorId = office.mentors.find((m) => m.email === "demo-teacher@skylent.invalid").id
  const mail = "demo-student@skylent.invalid"
  const studentId = (await prisma.user.findUniqueOrThrow({ where: { email: mail } })).id
  const workspaces = []
  for (const scope of ["college", "organisation"]) {
    const { call, page } = await session(scope, scope === "college" ? 1440 : 375)
    const proposedTitle = scope + " " + id
    const request = await call("/campus/request", {
      proposedTitle,
      message: "Data practice with reviewed queries.",
    })
    requests.push(request.id)
    await admin("/campus/approve/" + request.id, { scope, programmeId: entry.id })
    const visible = (await call("/campus/cohorts")).programmes.find((p) => p.title === proposedTitle)
    assert(visible)
    listings.push(visible.id)
    const group = await call("/campus/cohorts", {
      programmeId: visible.id,
      title: proposedTitle,
      department: "BCA",
      capacity: 10,
    })
    groups.push(group.id)
    const path = "/campus/cohorts/" + group.id
    await admin(path + "/mentor", { mentorId })
    const { invite } = (await call("/campus/cohorts")).groups.find((g) => g.id === group.id)
    if (scope === "college") await student("/campus/join", { invite })
    else await call(path + "/students", [{ email: mail, department: "MBA" }])
    workspaces.push({ scope, page, call, group })
  }
  assert(!(await workspaces[1].call("/campus/cohorts")).groups.some((g) => g.id === groups[0]))
  const batch = "/campus/cohorts/" + groups[0]
  const scheduled = {
    title: "Scheduled clinic",
    startTime: new Date(Date.now() + 7200000).toISOString(),
    endTime: new Date(Date.now() + 10800000).toISOString(),
    meetingUrl: "https://example.test/meeting",
  }
  const future = await teacher(batch + "/session", scheduled)
  const change = "/campus/sessions/" + future.id
  const newLink = "https://example.test/rescheduled"
  await teacher(change, { ...scheduled, meetingUrl: newLink }, "PATCH")
  assert((await student("/campus/study")).sessions.some((s) => s.meetingUrl === newLink))
  await teacher(change, {}, "DELETE")
  assert(!(await student("/campus/study")).sessions.some((s) => s.meetingUrl === newLink))
  const start = Date.now() - 60000
  const sessionRecord = await teacher(batch + "/session", {
    title,
    meetingUrl: "https://example.test/session",
    startTime: new Date(start).toISOString(),
    endTime: new Date(start + 3600000).toISOString(),
  })
  assert(!(await admin("/events")).some((e) => e.id === sessionRecord.id))
  await teacher("/campus/sessions/" + sessionRecord.id + "/marks", [
    { userId: studentId, status: "ATTENDED" },
  ])
  const base = "/faculty/courses/" + course.id
  moduleId = (await teacher(base + "/modules", { title: "Lab " + id })).id
  const node = await teacher(base + "/lectures", {
    moduleId,
    title,
    summary: "Find the account count",
    nodeType: "ASSIGNMENT",
    dueAt: new Date(Date.now() + 86400000).toISOString(),
  })
  await learn.goto(origin + "/dashboard/student")
  const task = learn.locator(".campus details").filter({ hasText: title })
  await task.locator("summary").click()
  await task.locator('textarea[name="answer"]').fill("SELECT COUNT(*) FROM accounts;")
  await task.getByText("Submit for review").click()
  await learn.getByText(title + " · In review", { exact: true }).waitFor()
  await fits(learn)
  const record = async () => (await student("/campus/study")).courses.find((e) => e.courseId === course.id)
  enrollmentId = (await record()).id
  const submission = await prisma.assignmentProgress.findFirstOrThrow({
    where: { nodeId: node.id, enrollmentId },
  })
  const feedback = "/faculty/submissions/" + submission.id
  assert.match((await teacher(feedback)).responseText, /COUNT/)
  await teacher(feedback + "/grade", { decision: "changes", grade: 65, feedback: "Add an alias" })
  await student("/campus/study/" + enrollmentId, {
    nodeId: node.id,
    answer: "SELECT COUNT(*) AS total FROM accounts;",
  })
  await teacher(feedback + "/grade", {
    decision: "approved",
    grade: 95,
    feedback: "Clear alias and correct query.",
  })
  await learn.reload()
  await learn
    .getByText(title + " · Approved", { exact: false })
    .first()
    .click()
  await learn.locator(".campus-text").filter({ hasText: /Clear alias and correct query/ }).waitFor()
  await learn.getByText(/Mentor review · 95/).waitFor()
  console.log("Cohorts, invitation, roster, private attendance, SQL submission, revision and feedback passed")
  const booking = await student("/campus/interviews", {
    programmeId: entry.id,
    requested: new Date(Date.now() + 86400000).toISOString(),
  })
  await admin("/campus/interviews/" + booking.id, { link: "https://example.test/interview" })
  const issue = await admin(batch + "/certificate", { userId: studentId, revoke: false })
  const cert = await admin("/certificates/verify/" + issue.code)
  assert(cert.valid && cert.cohortCode && cert.completedAt && cert.institution)
  await publicPage.goto(origin + "/verify/" + issue.code)
  await publicPage.getByText(new RegExp(cert.cohortCode)).first().waitFor()
  for (const { scope, page, call, group } of workspaces) {
    await page.goto(origin + "/dashboard/" + scope)
    if (scope === "organisation") await page.getByRole("button", { name: "Open menu", exact: true }).click()
    await page
      .locator(scope === "organisation" ? ".auth-shell-rail--drawer" : ".auth-shell-rail--desktop")
      .getByRole("button", { name: /Live cohorts/ })
      .click()
    await page.locator(".campus-report").waitFor()
    await fits(page)
    const download = page.waitForEvent("download")
    await page.locator(".campus-report").getByText("Export Cohort CSV").click()
    const text = Buffer.concat(await (await (await download).createReadStream()).toArray()).toString("utf8")
    assert(text.includes(scope === "college" ? "BCA" : "MBA") && text.includes("100") && !text.includes("@"))
    const saved = (await call("/campus/cohorts")).groups.find((g) => g.id === group.id)
    assert.equal(saved.students[0].readiness, 100)
    if (scope === "college") assert.equal(saved.students[0].present, 1)
  }
  await admin(batch + "/certificate", { userId: studentId, revoke: true })
  assert.equal(
    (await prisma.skylentCertificate.findUniqueOrThrow({ where: { code: issue.code } })).revoked,
    true,
  )
  await studio.goto(origin + "/dashboard/faculty")
  await studio
    .locator(".auth-shell-rail--desktop")
    .getByRole("button", { name: /Live cohorts/ })
    .click()
  await studio.locator(".campus-report").waitFor()
  await fits(studio)
  await control.goto(origin + "/dashboard/admin#operations")
  await control.getByText("PayU transaction log").waitFor()
  await fits(control)
  assert.deepEqual(errors, [])
  console.log("Both CSV exports, interview, verification and revocation passed. No browser or HTTP errors.")
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
  const linked = await prisma.cohortSeat.findFirst({ where: { cohortId: { in: groups } } })
  await prisma.event.deleteMany({ where: { cohortId: { in: groups } } })
  const cohorts = await prisma.teachingCohort.findMany({ where: { id: { in: groups } } })
  await prisma.skylentCertificate.deleteMany({ where: { cohortCode: { in: cohorts.map((g) => g.code) } } })
  await prisma.teachingCohort.deleteMany({ where: { id: { in: groups } } })
  if (linked) await prisma.userEnrollment.delete({ where: { id: linked.enrollmentId } })
  if (moduleId) await prisma.curriculumModule.delete({ where: { id: moduleId } })
  await prisma.mockBooking.deleteMany({ where: { programmeId: { in: listings } } })
  if (collegeId) await prisma.college.delete({ where: { id: collegeId } })
  if (contactId) await prisma.user.delete({ where: { id: contactId } })
  await prisma.skylentEnquiry.deleteMany({ where: { id: { in: requests } } })
  await prisma.publicProgramme.deleteMany({ where: { id: { in: listings } } })
  await prisma.$disconnect()
}
