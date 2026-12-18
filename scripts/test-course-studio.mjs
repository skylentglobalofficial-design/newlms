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
async function session(role, width = 1440) {
  const context = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 900 },
    isMobile: width === 390,
    hasTouch: width === 390,
    timezoneId: "Asia/Kolkata",
    serviceWorkers: "block",
  })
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
  assert.deepEqual(errors, [])
}
async function shot(p, width, key) {
  await fits(p)
  if (process.env.STUDIO_QA_DIR)
    await p.screenshot({
      path: process.env.STUDIO_QA_DIR + "/" + width + "/" + key + ".png",
      animations: "disabled",
    })
}
// Run with --details. Only edit the course created by this test in the local QA database.
async function editDetails(width) {
  const { page, call } = await session("admin", width)
  const path = "/admin/curriculum/courses"
  const course = await call(path, {
    slug: "studio-details-" + randomUUID().slice(0, 8),
    title: "Product Management",
    category: "Business",
    description: "Turn customer interviews into a product brief.",
    outcomes: ["Frame a problem", "Prioritise a feature"],
    forWhom: ["Product analysts"],
    price: 6999,
    originalPrice: 14999,
  })
  const url = path + "/" + course.id
  const edit = page.getByRole("button", { name: "Edit Course Details" })
  const form = page.getByRole("form", { name: "Edit course details for " + course.title })
  const outcomes = form.getByLabel(/Learning Outcomes/)
  const audience = form.getByLabel(/Who This Course Is For/)
  const save = form.getByRole("button", { name: "Save Course Changes" })
  const patches = []
  page.on("request", request => {
    if (request.method() === "PATCH" && request.url() === origin + "/api/v1" + url)
      patches.push(request.postDataJSON())
  })
  try {
    await page.goto(origin + "/dashboard/admin#curriculum")
    await page.getByRole("combobox", { name: "Open a course" }).selectOption(course.id)
    await page.getByText("DRAFT · /" + course.slug).waitFor()
    await edit.click()
    assert.equal(await outcomes.inputValue(), course.outcomes.join("\n"))
    assert.equal(await audience.inputValue(), course.forWhom[0])
    await outcomes.fill("Unsaved draft")
    await page.getByRole("button", { name: "Cancel Edit" }).click()
    await edit.click()
    assert.equal(await outcomes.inputValue(), course.outcomes.join("\n"))

    await outcomes.fill("x".repeat(241))
    await save.click()
    await page.getByRole("alert").filter({ hasText: "240 characters" }).waitFor()
    assert.deepEqual(patches, [])
    await outcomes.fill("  Write a brief  \n \nTest a hypothesis")
    await audience.fill("Students\n  New product managers  ")
    await save.click()
    await edit.waitFor()
    const expected = { outcomes: ["Write a brief", "Test a hypothesis"], forWhom: ["Students", "New product managers"] }
    assert.deepEqual(patches, [expected])
    await page.reload()
    await edit.click()
    assert.equal(await outcomes.inputValue(), expected.outcomes.join("\n"))
    assert.equal(await audience.inputValue(), expected.forWhom.join("\n"))
    await outcomes.scrollIntoViewIfNeeded()
    await shot(page, width, "edit-course-details")

    // Another editor updates the outcomes while this editor clears only the audience.
    await call(url, { outcomes: ["A newer outcome"] }, "PATCH")
    await audience.fill("")
    await save.click()
    await edit.waitFor()
    assert.deepEqual(patches[1], { forWhom: [] })
    const result = await call(url)
    assert.deepEqual(result.outcomes, ["A newer outcome"])
    assert.deepEqual(result.forWhom, [])
    assert.equal(result.price, course.price)
    assert.equal(result.originalPrice, course.originalPrice)
    await edit.click()
    await save.click()
    await edit.waitFor()
    assert.equal(patches.length, 2, "Saving unchanged details should not write again")
    assert.deepEqual(errors, [])
    console.log(width, "PASS existing course lists, cancel, save, reload and partial clear")
  } finally {
    await page.context().close()
    await prisma.course.delete({ where: { id: course.id } })
  }
}

async function project(width, admin, mentor) {
  const slug = "studio-" + randomUUID().slice(0, 8)
  const title = "Retail inventory with SQL"
  const path = "/admin/curriculum"
  const created = await admin.call(path + "/courses", {
    title,
    slug,
    description: "Use real stock counts to build an inventory report and check warehouse totals.",
    price: 0,
    duration: "4 weeks",
    mode: "Live online",
    category: "Operations",
    outcomes: ["Check warehouse totals", "Write a stock report", "Audit your query"],
  })
  const url = path + "/courses/" + created.id
  const teacher = await prisma.user.findUniqueOrThrow({ where: { email: "demo-teacher@skylent.invalid" } })
  await admin.call(url + "/faculty", { userId: teacher.id })
  const course = await admin.call(url + "/modules", { title: "Warehouse reporting" })
  const module = course.modules[0]
  const data =
    "\n~~~sql\nSELECT SUM(units) AS stock FROM project_data;\n~~~\n~~~csv\nitem,units\nPens,4\nBooks,7\n~~~"
  const add = (props) => admin.call(path + "/modules/" + module.id + "/lectures", { skyLab: true, ...props })
  await add({
    nodeType: "NOTES",
    title: "Count inventory",
    summary: "Check the stock total for our stationery warehouse." + data,
  })
  const cases = ["visibilitychange", "Back", "pagehide", "blur", "manual", "navigation", "reconnect"]
  for (const [i] of cases.entries())
    await add({
      nodeType: "ASSIGNMENT",
      isLockedAssignment: true,
      title: "Inventory check " + (i + 1),
      summary: "Find the item with the most units in stock." + data,
    })
  await admin.call(url + "/publish", {})
  const { page: p, call } = await session("student", width)
  const flushed = []
  await p.exposeFunction("inspectFlush", (x) => flushed.push(x))
  await p.addInitScript(() => {
    const send = window.fetch
    window.fetch = function (resource, options) {
      if (String(resource).includes("/lms/skylab/") && options?.method === "POST") {
        const { action, revision } = JSON.parse(options.body)
        if (action === "LOCK_EXIT" || action === "MANUAL_SUBMIT") {
          void window.inspectFlush({ action, revision, keepalive: options.keepalive })
          if (window.rejectFirstFlush) {
            delete window.rejectFirstFlush
            return Promise.reject(new TypeError("Simulated lost connection"))
          }
        }
      }
      return send.call(this, resource, options)
    }
  })
  try {
    const go = async (route) => {
      await p.goto(origin + route, { waitUntil: "networkidle" })
      await fits(p)
    }
    const click = (label) => p.getByRole("button", { name: label, exact: true }).click()
    await go("/#programmes")
    await p
      .locator('#programmes a[href="/courses/' + slug + '"]')
      .first()
      .waitFor()
    await go("/courses")
    await p
      .locator('a[href="/courses/' + slug + '"]')
      .first()
      .waitFor()
    await go("/courses/" + slug)
    await p.getByText(title, { exact: true }).first().waitFor()
    assert(!(await p.locator("body").innerText()).includes("Pens,4"))
    await shot(p, width, "custom")
    await p.locator("[data-track-enrol]").first().click()
    await p.getByRole("checkbox").first().check()
    await click("Join free course →")
    const editor = p.locator(".lab-panel textarea")
    await editor.waitFor()
    assert.equal(await editor.evaluate((n) => getComputedStyle(n).webkitTextFillColor), "rgb(255, 255, 255)")
    await click("Run SQL")
    await p.locator(".lab-panel td", { hasText: "11" }).waitFor()
    assert.doesNotMatch(await p.locator(".lab-panel").innerText(), /northwind/i)
    await shot(p, width, "project")
    const labs = async () => (await call("/lms/skylab")).filter((a) => a.courseSlug === slug)
    const tasks = await labs()
    assert.equal(tasks.length, 1 + cases.length)
    assert(tasks[1].blocked)
    const complete = p.waitForResponse(
      (r) => r.url().endsWith("/skylab/" + tasks[0].id) && r.request().postDataJSON()?.action === "complete",
    )
    await click("Mark complete")
    assert((await complete).ok())
    assert.equal((await labs())[1].blocked, false)
    for (const [i, event] of cases.entries()) {
      const task = tasks[i + 1]
      await go("/labs?course=" + slug + "&activity=" + task.key)
      await p.bringToFront()
      await click("Start practical assignment →")
      if (!i) await shot(p, width, "confirm")
      await click("Start Lock Mode")
      await editor.waitFor()
      assert(await p.evaluate(() => Boolean(document.fullscreenElement)))
      assert(
        await editor.evaluate(
          (n) => !n.dispatchEvent(new Event("paste", { bubbles: true, cancelable: true })),
        ),
      )
      if (!i) await shot(p, width, "locked")
      if (!i) {
        await editor.fill("SELECT item FROM project_data;")
        await p.waitForTimeout(200)
        const interim = "SELECT item FROM project_data ORDER BY units DESC;"
        const ack = p.waitForResponse(
          (r) => r.url().endsWith("/skylab/" + task.id) && r.request().postDataJSON()?.action === "save",
          { timeout: 5000 },
        )
        const begin = Date.now()
        await editor.fill(interim)
        await p.getByText("Saving…", { exact: true }).waitFor()
        const response = await ack
        const elapsed = Date.now() - begin
        assert(response.ok() && elapsed >= 3000 && elapsed < 5000, "Debounced save time " + elapsed)
        const attempt = await prisma.assignmentProgress.findFirstOrThrow({ where: { nodeId: task.id } })
        assert.equal(attempt.responseText, interim)
        assert.equal(attempt.submittedAt, null)
        await p.getByText("Saved", { exact: true }).waitFor()
        console.log(width, "Debounced save acknowledged in", elapsed, "ms and stored in PostgreSQL")
        await shot(p, width, "saved")
      }
      const answer = "SELECT item FROM project_data ORDER BY units DESC LIMIT 1; -- " + (i + 1)
      if (event === "Back") await p.evaluate(() => history.pushState(null, "", location.href + "#answer"))
      await editor.fill(answer)
      if (event === "navigation") {
        await p.goto(origin + "/courses", { waitUntil: "networkidle" })
        await go("/labs?course=" + slug + "&activity=" + task.key)
      }
      if (event === "reconnect") {
        await p.evaluate(() => {
          window.rejectFirstFlush = true
          window.dispatchEvent(new Event("pagehide"))
        })
        await p.getByRole("button", { name: "Retry submission" }).waitFor()
        assert.equal(await editor.count(), 0)
        await p.evaluate(() => window.dispatchEvent(new Event("online")))
      }
      if (event === "manual") await click("Submit & lock")
      if (event === "Back") await p.goBack()
      if (event === "pagehide") await p.evaluate(() => window.dispatchEvent(new Event("pagehide")))
      if (event === "blur") await p.evaluate(() => window.dispatchEvent(new Event("blur")))
      if (event === "visibilitychange")
        await p.evaluate(() => {
          Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" })
          document.dispatchEvent(new Event("visibilitychange"))
          delete document.visibilityState
        })
      const reason = event === "manual" ? "MANUAL_SUBMIT" : "LOCK_EXIT"
      await p.getByText("Submitted & locked", { exact: true }).waitFor()
      if (!i) await shot(p, width, "receipt")
      assert.equal(flushed.length, i + (event === "reconnect" ? 2 : 1))
      if (event === "reconnect") assert.deepEqual(flushed.at(-1), flushed[i])
      assert.equal(flushed[i].action, reason)
      assert.equal(flushed[i].keepalive, true)
      assert.equal(flushed[i].revision, i === 0 ? 3 : 1)
      const saved = (await labs()).find((a) => a.id === task.id)
      assert.equal(saved.submittedReason, reason)
      assert.equal(saved.response, answer)
      assert(Date.parse(saved.submittedAt))
      const audit = (await admin.call(url + "/practicals")).find((r) => r.title === task.title)
      assert.equal(audit.submittedAt, saved.submittedAt)
      assert.equal(audit.submittedReason, reason)
      const feedback = await mentor.call("/faculty/submissions/" + audit.id)
      assert.equal(feedback.responseText, answer)
      assert.equal(feedback.submittedReason, reason)
      assert.equal(feedback.submittedAt, saved.submittedAt)
      await assert.rejects(
        call("/lms/skylab/" + task.id, {
          session: randomUUID(),
          revision: 50,
          text: "overwrite",
          action: "save",
        }),
        /409/,
      )
      console.log(width, event, reason, "latest answer, mentor, admin and replay protection OK")
    }
    await fits(p)
  } catch (e) {
    console.log(p.url(), (await p.locator("body").innerText()).slice(0, 710), errors)
    throw e
  } finally {
    await p.context().close()
    await admin.call(url + "/unpublish", {})
  }
}
const offerings = [
  ["weekend-workshop", "founding-applied-work-sprint", 499],
  ["builder-sprint", "founding-live-business-deployment", 4999],
]
async function payment(width) {
  assert.equal(process.env.NODE_ENV, "test")
  assert.equal(process.env.PAYU_ENV, "test")
  for (const [slug, target, price] of offerings) {
    const guest = slug === "weekend-workshop"
    const { page: p } = await session(guest ? null : "student", width)
    try {
      let post, endpoint
      p.on("request", (request) => {
        if (request.url().includes("/payments/payu/")) endpoint = new URL(request.url()).pathname
      })
      await p.route("**/*", (r) => {
        const request = r.request(),
          u = new URL(request.url())
        if (u.origin === origin) return r.continue()
        if (u.href !== "https://test.payu.in/_payment") return r.abort()
        post = new URLSearchParams(request.postData())
        return r.fulfill({
          status: 200,
          contentType: "text/html",
          body: "<p>Sandbox form received locally</p>",
        })
      })
      await p.goto(origin + "/courses/" + slug, { waitUntil: "networkidle" })
      assert.equal(new URL(p.url()).pathname, "/sprint")
      await p.locator('#sprint-payment a[href^="/checkout"]').click()
      await p.locator("#checkout-phone").fill("5555550100")
      assert.equal(new URL(p.url()).searchParams.get("slug"), target)
      if (guest) {
        await p.fill("#checkout-name", "Test Learner")
        await p.fill("#checkout-email", "qa-" + randomUUID().slice(0, 8) + "@example.test")
      }
      const pay = p.getByRole("button", { name: /Proceed to PayU/ })
      await pay.click()
      assert.equal(endpoint, undefined)
      await p.getByRole("checkbox").first().check()
      if (!guest) await shot(p, width, "signed")
      await pay.click()
      await p.getByText("Sandbox form received locally").waitFor({ timeout: 4500 })
      assert.equal(endpoint, "/api/v1/payments/payu/" + (guest ? "guest-initiate" : "initiate"))
      assert.equal(Number(post.get("amount")), price)
      assert.equal(post.get("key"), process.env.PAYU_MERCHANT_KEY)
      assert.match(post.get("hash"), /^[a-f0-9]{128}$/i)
      console.log(width, slug, price, endpoint, "consent and sandbox form OK")
      assert.deepEqual(errors, [])
    } catch (e) {
      console.log(p.url(), (await p.locator("body").innerText()).slice(0, 720), errors)
      throw e
    } finally {
      await p.context().close()
    }
  }
}
async function preview(width) {
  const { page: p } = await session(null, width)
  const go = async (path) => {
    await p.goto(origin + path, { waitUntil: "networkidle" })
    assert(
      await p.evaluate(async () => {
        await Promise.all(
          [...document.images].map((i) => {
            i.loading = "eager"
            return i.decode().catch(() => {})
          }),
        )
        return [...document.images].every((i) => i.naturalWidth)
      }),
      path,
    )
    await fits(p)
    await p.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }))
    await p.waitForTimeout(100)
    for (const link of [".portal-contact-actions a:first-child", ".portal-contact-actions a:last-child"]) {
      const el = p.locator(link).first()
      const rect = await el.boundingBox()
      assert(
        rect && rect.y >= 0 && rect.y < 120 && rect.x >= 0 && rect.x + rect.width <= width + 1,
        "Sticky actions " + path,
      )
    }
    assert.equal(
      await p.locator(".portal-contact-actions a:last-child").first().getAttribute("href"),
      "https://wa.me/916370044001",
    )
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }))
  }
  try {
    await go("/")
    const modules = p.locator('#modules [aria-controls="module-preview"]')
    assert.equal(await modules.count(), 5)
    const images = new Set(),
      projects = new Set()
    for (const module of await modules.all()) {
      await module.click()
      const image = p.locator("#module-preview img")
      images.add(
        await image.evaluate(async (i) => {
          i.loading = "eager"
          await i.decode()
          return i.src
        }),
      )
      projects.add(await p.locator("#module-preview .studio-project strong").innerText())
    }
    assert.equal(images.size, 5)
    assert.equal(projects.size, 5)
    await p.locator("#programmes [role=tab]").nth(1).click()
    const cards = p.locator('#programmes [role=tabpanel] article:has(a[href^="/programmes?track="])')
    assert.equal(await p.locator('#programmes [role=tabpanel] a[href="/sprint?track=deployment"]').count(), 1)
    assert.equal(await cards.count(), 4)
    for (const c of await cards.all()) assert((await c.innerText()).includes("₹4,999"))
    const tracks = await cards
      .locator("a.portal-button")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href")))
    for (const path of [
      ...tracks,
      "/courses/full-career-track",
      "/courses",
      "/education",
      "/sprint",
      "/sprint?track=deployment",
      "/login",
      "/colleges",
      "/labs",
    ]) {
      await go(path)
      const content = await p.locator("body").innerText()
      assert.doesNotMatch(content, /Max 20 seats|Session times pending|Check availability again/i)
      if (tracks.includes(path)) {
        assert.equal(await p.locator(".course-weeks details").count(), 6)
        assert.equal(await p.locator(".course-overview .decision-strip dd").count(), 4)
        assert.equal(await p.locator(".course-overview a[data-track-enrol]").count(), 0)
      }
    }
    for (const [slug, target] of offerings) {
      await go("/courses/" + slug)
      assert.equal(await p.locator("a[data-track-enrol]").count(), 0)
      const canonical = slug === "weekend-workshop" ? "/sprint" : "/sprint?track=deployment"
      assert.equal(p.url(), origin + canonical)
      await p.locator("button[data-track-enrol]:visible").first().click()
      await p.getByRole("dialog").getByRole("form", { name: "Enrolment request" }).waitFor()
      if (slug === "weekend-workshop") await shot(p, width, "closed")
      await go("/checkout?kind=workshop&slug=" + target)
      assert.equal(await p.locator("#checkout-phone").count(), 0)
    }
    await go("/diagnostic")
    const link = p.locator('a[href*="mode=full"]').first()
    const box = await link.boundingBox()
    assert(box && box.y + box.height <= (width === 390 ? 770 : 900))
    for (const i of [0, 2, 0]) await p.locator(".portal-check button").nth(i).click()
    await p.getByText("3 of 3 correct").waitFor()
    await shot(p, width, "score")
    await link.click()
    await p.waitForURL("**/diagnostic?mode=full")
    await p.goBack()
    await p.getByText("3 of 3 correct").waitFor()
    await fits(p)
    console.log(width, "course coverage, previews, draft recovery, header, score and Back OK")
  } catch (e) {
    console.log(p.url(), errors)
    throw e
  } finally {
    await p.context().close()
  }
}
try {
  if (process.argv.includes("--details")) {
    for (const width of [390, 1440]) await editDetails(width)
  } else if (process.argv.includes("--batches")) {
    const { checkBatches } = await import("./test-batch-checkout.mjs")
    await checkBatches({ session, origin, prisma, shot, fits, errors })
  } else if (process.argv.includes("--checkout")) {
    for (const width of [390, 1440]) await payment(width)
  } else if (process.argv.includes("--public")) {
    for (const width of [390, 1440]) await preview(width)
  } else {
    const admin = await session("admin"),
      mentor = await session("teacher")
    for (const width of [390, 1440]) await project(width, admin, mentor)
  }
} finally {
  await browser.close()
  await prisma.$disconnect()
}
