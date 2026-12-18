// Run via scripts/test-course-studio.mjs --batches on disposable local fixtures only.
import assert from "node:assert/strict"
import { createHash, randomUUID } from "node:crypto"

export async function checkBatches({ session, origin, prisma, shot, fits, errors }) {
  assert.equal(process.env.NODE_ENV, "test")
  assert.equal(process.env.PAYU_ENV, "test")
  assert.equal(new URL(process.env.DATABASE_URL).hostname, "127.0.0.1")
  assert.equal(origin, "http://127.0.0.1:3099")
  const key = process.env.PAYU_MERCHANT_KEY,
    salt = process.env.PAYU_MERCHANT_SALT
  assert(key && salt)
  const hash = (fields) => createHash("sha512").update(fields.join("|")).digest("hex")
  const admin = await session("admin")
  const signed = await session("student")
  // Use invalid data to verify the shared admin guard without broadcasting an update.
  await assert.rejects(signed.call("/payments/admin/app-update", {}), /403/)
  await assert.rejects(admin.call("/payments/admin/app-update", {}), /400/)
  const slug = "qa-business-" + randomUUID().slice(0, 8)
  const builder = "/admin/curriculum"
  const course = await admin.call(builder + "/courses", {
    title: "Operations reporting",
    description: "Build a weekly business report from source data.",
    slug,
    price: 3280,
    mode: "Live online",
    category: "Operations",
  })
  const url = builder + "/courses/" + course.id
  const { modules } = await admin.call(url + "/modules", { title: "Weekly reporting" })
  await admin.call(builder + "/modules/" + modules[0].id + "/lectures", {
    title: "Tracking sales",
    nodeType: "NOTES",
  })
  await admin.call(url + "/publish", {})
  const mapping = builder + "/checkout-batches"
  const programmeSlugs = [
    "analytics-sql",
    "analytics-generative-ai",
    "full-stack-engineering",
    "product-management-foundations",
    "full-career-track",
    slug,
  ]
  const paths = ["data-analytics", "data-analytics-genai", "full-stack", "product-management"].map(
    (k) => "/programmes?track=" + k,
  )
  const products = (await admin.call(mapping)).courses
  const fixtures = []
  const route = "/payments/payu/initiate"
  const quote = (target) =>
    signed.call("/payments/offer?" + new URLSearchParams({ ...target, availability: "1" }))
  const consent = { accepted: true, policyVersion: "2026-12-18" }
  const order = (t) => ({ ...t.target, amount: t.price, phone: "5555550100", consent })
  const reject = async (data, status = 409) =>
    assert.rejects(signed.call(route, data), new RegExp(" " + status + " "))
  const reference = Date.now() + 35 * 86400000
  const localDate = (s) =>
    new Date(s).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    })
  async function callback(params, change = {}) {
    const fields = { ...params, ...change, status: "success" }
    const { status, udf1, udf2, udf3, email, firstname, productinfo, amount, txnid } = fields
    fields.hash = hash([
      salt,
      status,
      ...Array(7).fill(""),
      udf3,
      udf2,
      udf1,
      email,
      firstname,
      productinfo,
      amount,
      txnid,
      key,
    ])
    const r = await fetch(origin + "/api/v1/payments/payu/response", {
      method: "POST",
      body: new URLSearchParams(fields),
      redirect: "manual",
    })
    assert.equal(r.status, 303)
    return r.headers.get("location")
  }
  async function visit(width, t, closed) {
    const guest = t.index === 0
    const { page: p } = await session(guest || closed ? null : "student", width)
    let attempted = 0,
      posted
    await p.route("**/*", (r) => {
      const req = r.request(),
        u = new URL(req.url())
      if (u.origin === origin) return r.continue()
      if (u.href !== "https://test.payu.in/_payment") return r.abort()
      attempted++
      assert.equal(req.method(), "POST")
      posted = Object.fromEntries(new URLSearchParams(req.postData()))
      return r.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<p>Sandbox form intercepted locally</p>",
      })
    })
    try {
      const path = t.index === 5 && width === 390 ? "/course/" + t.slug : t.path
      await p.goto(origin + path, { waitUntil: "networkidle" })
      await fits(p)
      const cta = p.locator("[data-track-enrol]").first()
      assert.equal(await cta.evaluate((n) => n.tagName), closed ? "BUTTON" : "A")
      if (closed) {
        assert.match(await cta.innerText(), /Request a batch|Request access/)
        await cta.click()
        await p.getByRole("dialog").getByRole("form", { name: "Enrolment request" }).waitFor()
        await shot(p, width, "closed-" + t.index)
        assert.equal(await p.locator("#checkout-phone").count(), 0)
        assert.equal(attempted, 0)
        return
      }
      assert.equal(await cta.innerText(), "Enrol Now →")
      assert((await p.locator(".decision-strip").innerText()).includes("₹"+t.price.toLocaleString("en-IN")))
      await cta.click()
      await p.locator("#checkout-phone").waitFor()
      const query = new URL(p.url()).searchParams
      assert.equal(query.get("kind"), "batch")
      assert.equal(query.get("slug"), t.slug)
      assert.equal(query.get("batchId"), t.event.id)
      assert.equal(query.get("courseId"), t.id)
      assert.equal(await p.locator("h1").innerText(), t.title)
      const dates = await p.locator(".batch-dates").innerText()
      assert(
        dates.includes(localDate(t.event.startTime)) && dates.includes(localDate(t.event.endTime)),
        dates,
      )
      assert.equal(await p.locator(".programme-fee").innerText(), "₹" + t.price.toLocaleString("en-IN"))
      assert.match(await p.locator(".refund-note").innerText(), /24 hours/)
      await p.evaluate(() => document.fonts.ready)
      await shot(p, width, "quote-" + t.index)
      if (guest) {
        await p.fill("#checkout-name", "Test Learner")
        await p.fill("#checkout-email", "batch-" + randomUUID().slice(0, 8) + "@example.test")
      }
      await p.fill("#checkout-phone", "5555550100")
      const pay = p.getByRole("button", { name: /Proceed to PayU/ })
      await pay.click()
      assert.equal(attempted, 0)
      await p.keyboard.press("Escape")
      await p.getByRole("checkbox").first().check()
      if (width === 390) {
        await p.locator(".pricing-card").evaluate((n) => n.scrollIntoView({ block: "center" }))
        await p.waitForTimeout(450) // Let the native required-checkbox tooltip finish fading.
        await shot(p, width, "form-" + t.index)
      }
      await pay.click()
      await p.getByText("Sandbox form intercepted locally").waitFor({ timeout: 6000 })
      assert.equal(attempted, 1)
      assert.equal(posted.key, key)
      assert.equal(posted.amount, t.price.toFixed(2))
      assert.equal(posted.productinfo, t.slug + ":" + t.event.id)
      assert.equal(posted.udf1, t.slug)
      assert.equal(posted.udf2, t.event.id)
      assert.equal(posted.udf3, t.id)
      const { txnid, amount, productinfo, firstname, email, udf1, udf2, udf3 } = posted
      assert.equal(
        posted.hash,
        hash([
          key,
          txnid,
          amount,
          productinfo,
          firstname,
          email,
          udf1,
          udf2,
          udf3,
          ...Array(7).fill(""),
          salt,
        ]),
      )
      const [stored] =
        await prisma.$queryRaw`SELECT "value" FROM "_skylent_runtime_config" WHERE "key"=${"payu_txn_" + txnid}`
      const pending = JSON.parse(stored.value)
      assert.equal(pending.status, "initiated")
      assert.equal(pending.targetSlug, t.slug)
      assert.equal(pending.courseId, t.id)
      assert.equal(pending.batchId, t.event.id)
      assert.deepEqual(errors, [])
      console.log(width, t.slug, t.price, t.event.id, "signed fields + stored order match")
      t.posted = posted
    } catch (error) {
      console.error(
        t.slug,
        p.url(),
        errors,
        (
          await p
            .locator("body")
            .innerText()
            .catch(() => "")
        ).slice(0, 500),
      )
      throw error
    } finally {
      await p.context().close()
    }
  }
  try {
    for (const [index, courseSlug] of programmeSlugs.entries()) {
      const c = products.find((c) => c.slug === courseSlug)
      assert(c, courseSlug)
      assert.equal(c.price, index === 5 ? 3280 : index === 4 ? 11999 : 4999)
      const start = new Date(reference + index * 86400000)
      start.setUTCHours(13, 30, 0, 0)
      const event = await prisma.event.create({
        data: {
          title: c.title + " · QA",
          slug: "qa-" + randomUUID(),
          description: "Isolated batch for QA.",
          hostName: "QA Mentor",
          startTime: start,
          endTime: new Date(start.getTime() + (index === 4 ? 84 : 42) * 86400000),
          status: index === 5 ? "PUBLISHED" : "DRAFT",
          eventType: "WORKSHOP",
          capacity: 20,
          isOnline: true,
        },
      })
      const target = { targetKind: "batch", targetSlug: c.slug, batchId: event.id, courseId: c.id }
      const t = { ...c, event, index, target, path: paths[index] ?? "/programmes/" + courseSlug }
      fixtures.push(t)
      const link = { batchId: event.id, courseId: c.id, courseSlug }
      if (index === 5) {
        const p = admin.page
        await p.goto(origin + "/dashboard/curriculum", { waitUntil: "networkidle" })
        const details = p.locator("details").filter({ hasText: "Link a checkout batch" }).last()
        await details.locator("summary").click({ timeout: 5000 })
        await details.locator("select").nth(0).selectOption(c.id)
        await details.locator("select").nth(1).selectOption(event.id)
        await details.getByRole("button", { name: "Link batch to course" }).click()
        await details.getByText(/Batch status is unchanged/).waitFor()
        await fits(p)
        console.log("Admin Course Builder linked a published fixture via the UI")
      } else await admin.call(mapping, link)
      await assert.rejects(admin.call(mapping, link), /409/)
      if (index === 5) continue
      assert.equal(await quote(target), null)
      await reject(order(t))
      for (const width of [390, 1440]) await visit(width, t, true)
      assert.equal(await prisma.eventRegistration.count({ where: { eventId: event.id } }), 0)
      console.log(courseSlug, "draft fallback both widths, 0 registrations")
    }
    for (const t of fixtures) {
      await prisma.event.update({ where: { id: t.event.id }, data: { status: "PUBLISHED" } })
      const q = await quote(t.target)
      assert.equal(q.price, t.price)
      assert.equal(q.title, t.title)
      assert.equal(q.batch.courseSlug, t.slug)
      assert.equal(q.batch.courseId, t.id)
      assert.equal(q.batch.batchId, t.event.id)
      await reject({ ...order(t), amount: 1 })
      await reject({ ...order(t), consent: undefined }, 400)
      await reject({ ...order(t), batchId: undefined })
      await reject({ ...order(t), batchId: fixtures[(t.index + 1) % fixtures.length].event.id })
      await reject({ ...order(t), courseId: fixtures[(t.index + 1) % fixtures.length].id })
      await reject({
        targetKind: "workshop",
        targetSlug: t.event.slug,
        amount: 99,
        phone: "5555550100",
        consent,
      })
      await assert.rejects(signed.call("/events/" + t.event.slug + "/register", {}), /409/)
    }
    const first = fixtures[0]
    for (const [change, restore] of [
      [{ capacity: 0 }, { capacity: 20 }],
      [{ hostName: null }, { hostName: "QA Mentor" }],
      [{ status: "CANCELLED" }, { status: "PUBLISHED" }],
      [{ startTime: new Date(0) }, { startTime: first.event.startTime }],
    ]) {
      await prisma.event.update({ where: { id: first.event.id }, data: change })
      assert.equal(await quote(first.target), null)
      await reject(order(first))
      await prisma.event.update({ where: { id: first.event.id }, data: restore })
    }
    await assert.rejects(signed.call("/lms/enrollments", { courseSlug: slug, consent }), /409/)
    for (const width of [390, 1440]) for (const t of fixtures) await visit(width, t, false)
    for (const t of fixtures) {
      assert.equal(await prisma.eventRegistration.count({ where: { eventId: t.event.id } }), 0)
      assert.match(
        await callback(t.posted, { udf2: fixtures[(t.index + 1) % fixtures.length].event.id }),
        /payment=pending/,
      )
      assert.equal(await prisma.eventRegistration.count({ where: { eventId: t.event.id } }), 0)
      if (t.index === 4) {
        await prisma.event.update({ where: { id: t.event.id }, data: { status: "DRAFT" } })
        assert.match(await callback(t.posted), /payment=pending/)
        assert.equal(await prisma.eventRegistration.count({ where: { eventId: t.event.id } }), 0)
        await prisma.event.update({ where: { id: t.event.id }, data: { status: "PUBLISHED" } })
      }
      const location = await callback(t.posted)
      assert(!location.includes("payment=pending"), location)
      assert.equal(await callback(t.posted), location)
      assert.equal(await prisma.eventRegistration.count({ where: { eventId: t.event.id } }), 1)
    }
    assert.equal(await prisma.userEnrollment.count({ where: { courseId: course.id } }), 1)
    assert.deepEqual(errors, [])
    console.log(
      "PASS draft and closed gates, consent, amount, mismatched course/batch, registration, callbacks and replay. No browser errors or overflow.",
    )
  } finally {
    await prisma.event.updateMany({
      where: { id: { in: fixtures.map((t) => t.event.id) } },
      data: { status: "DRAFT" },
    })
    await admin.call(url + "/unpublish", {})
  }
}
