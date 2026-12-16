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
const ids = []
const email = (role) => "demo-" + role + "@skylent.invalid"
let nodeId, certId
try {
  const teacher = await session("teacher", 390)
  const college = await session("college", 390)
  const operator = "operator-" + id
  const learner = "learner-" + id
  const passwordHash = (await prisma.user.findUniqueOrThrow({ where: { email: email("student") } }))
    .passwordHash
  for (const [key, role] of [
    [operator, "ADMIN"],
    [learner, "STUDENT"],
  ]) {
    const user = await prisma.user.create({
      data: {
        email: email(key),
        displayName: "QA " + key,
        passwordHash,
        roles: { create: { role: { connectOrCreate: { where: { name: role }, create: { name: role } } } } },
      },
    })
    ids.push(user.id)
  }
  const studentId = ids[1]
  const dataCourse = await prisma.course.findUniqueOrThrow({ where: { slug: "data-analytics" } })
  await prisma.userEnrollment.create({ data: { userId: studentId, courseId: dataCourse.id } })
  const enrollment = await prisma.userEnrollment.create({
    data: { userId: studentId, courseId: course.id, status: "active" },
  })
  const admin = await session(operator)
  const student = await session(learner, 390)
  const module = await prisma.curriculumModule.findFirstOrThrow({ where: { courseId: course.id } })
  const node = await teacher.call("/faculty/courses/" + course.id + "/lectures", {
    moduleId: module.id,
    nodeType: "ASSIGNMENT",
    title,
  })
  nodeId = node.id
  await prisma.assignmentProgress.create({
    data: {
      userId: studentId,
      nodeId,
      enrollmentId: enrollment.id,
      status: "submitted",
      submittedAt: new Date(),
      responseText: "https://github.com/example/skylent-review/pull/12?view=changes",
    },
  })
  const { page: review } = teacher
  await review.goto(origin + "/dashboard/faculty")
  const roster = review.locator(".course-roster").filter({hasText: course.title})
  await roster.locator("summary").click()
  await roster.getByText("QA " + learner, {exact:true}).waitFor()
  await review.getByRole("button", { name: "Review & Grade" }).first().click()
  const drawer = review.getByRole("dialog", { name: "Mentor feedback" })
  assert.equal(await drawer.locator(".pr-link").getAttribute("href"), "https://github.com/example/skylent-review/pull/12")
  assert(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth))
  await review.keyboard.press("Escape")
  await drawer.waitFor({state:"hidden"})
  await review.getByRole("button", { name: "Review & Grade" }).first().click()
  await review.getByRole("button", { name: "Request changes", exact: true }).click()
  await review.getByText("Changes requested · Feedback sent.").waitFor()
  await fits(review)
  const returned = await student.call("/workspace/student")
  assert.equal(returned.reviews[0].feedback, "Changes requested")
  assert.equal(returned.reviews[0].pullRequest.number, "12")
  await prisma.userEnrollment.update({where: {id: enrollment.id}, data:{status:"completed"}})
  console.log("Mentor decision and learner feedback passed")
  const { page: learn } = student
  await learn.goto(origin + "/dashboard/student")
  await learn.locator(".module-list li").first().waitFor()
  await learn.locator("#mentor-feedback .pr-link").first().waitFor()
  await fits(learn)
  await learn.getByText("Request a slot").click()
  const date = new Date(Date.now() + 172800000).toISOString().slice(0, 16)
  await learn.locator("input[name=time]").fill(date)
  await learn.getByRole("button", { name: "Request interview" }).click()
  await learn
    .getByText(/Awaiting confirmation/)
    .first()
    .waitFor()
  await fits(learn)
  const { page: approve } = admin
  await approve.goto(origin + "/dashboard/admin")
  await approve.getByText("Review request", { exact: true }).first().click()
  const url = "https://example.test/meeting/" + id
  await approve.locator("input[name=link]").first().fill(url)
  await approve.getByRole("button", { name: "Confirm slot" }).first().click()
  await approve.getByText("Confirmed", { exact: true }).first().waitFor()
  await learn.reload()
  await learn
    .getByText(/Join interview/)
    .first()
    .waitFor()
  assert.equal(
    await learn
      .getByText(/Join interview/)
      .first()
      .getAttribute("href"),
    url,
  )
  await learn.getByText("Cancel booking").click()
  await learn.getByText("Confirm cancellation").click()
  await learn.getByText("Request a slot").waitFor()
  assert.equal((await admin.call("/workspace/interviews")).length, 0)
  console.log("Interview request, operator confirmation, learner link and cancellation passed")
  const contact = await prisma.user.findUniqueOrThrow({ where: { email: email("college") } })
  const { collegeId } = await prisma.collegeMembership.findFirstOrThrow({ where: { userId: contact.id } })
  await prisma.collegeMembership.create({ data: { collegeId, userId: studentId } })
  const cert = await prisma.skylentCertificate.create({
    data: {
      code: "SKL-2026-SQL-" + id.toUpperCase(),
      learnerName: "QA Learner",
      userId: studentId,
      courseId: course.id,
      courseTitle: course.title,
    },
  })
  certId = cert.id
  await prisma.event.create({
    data: {
      title,
      description: title,
      slug,
      hostId: contact.id,
      status: "COMPLETED",
      eventType: "WORKSHOP",
      courseSlug: course.slug,
      startTime: new Date(Date.now() - 7200000),
      endTime: new Date(Date.now() - 3600000),
      registrations: { create: { userId: studentId, status: "ATTENDED" } },
    },
  })
  const report = await college.call("/college/dashboard")
  const row = report.departments.find((r) => r.name === "Unassigned")
  assert.equal(row.workshopCompleted, 1)
  assert.equal(row.attended, 1)
  assert.equal(row.certificates, 1)
  const { page: verify } = college
  await verify.goto(origin + "/dashboard/college")
  await verify.locator("input[name=code]").fill(cert.code)
  await verify.getByRole("button", { name: "Verify certificate", exact: false }).click()
  await verify.waitForURL(origin + "/verify/" + cert.code)
  await verify.getByText("QA Learner", { exact: true }).first().waitFor()
  await fits(verify)
  console.log("Attendance, linked course completion and public certificate verification passed")
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await prisma.event.deleteMany({ where: { slug } })
  if (certId) await prisma.skylentCertificate.delete({ where: { id: certId } })
  if (nodeId) await prisma.curriculumNode.delete({ where: { id: nodeId } })
  await prisma.user.deleteMany({ where: { id: { in: ids } } })
  await prisma.$disconnect()
}
