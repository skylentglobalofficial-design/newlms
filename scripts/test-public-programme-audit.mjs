// Manual smoke test. Use a disposable, freshly seeded database and local production server.
// NODE_ENV=test FRONTEND_URL=http://127.0.0.1:8443 node scripts/test-public-programme-audit.mjs
import assert from "node:assert/strict"
import { PrismaClient } from "@prisma/client"
import { chromium } from "playwright"

const baseURL = process.env.FRONTEND_URL
assert.equal(process.env.NODE_ENV, "test")
for (const url of [baseURL, process.env.DATABASE_URL]) assert.equal(new URL(url).hostname, "127.0.0.1")
const db = new PrismaClient()
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const courses = await db.course.findMany({
  where: { slug: { in: ["data-analytics", "product-management"] } },
  select: { id: true, authoredInApp: true, mode: true, desc: true },
})
let dummy
try {
  // Reproduce the public CMS and Course Builder mix on the disposable seed.
  assert.equal(courses.length, 2)
  const { id, tuition_slot, updated_at, ...template } = await db.publicProgramme.findUniqueOrThrow({
    where: { slug: "weekend-workshop" },
  })
  dummy = await db.publicProgramme.create({ data: {
    ...template, slug: "xyz", title: "xyz", category: "zzz", duration_label: "6hour",
    tools_stack: ["sss"], short_summary: "zzzz", checkout_kind: null, checkout_slug: null,
    capstone_project: { title: "eee", description: "sss", preview_image_url: "" },
    curriculum_modules: [{ ...template.curriculum_modules[0], deliverable: "xxxx" }],
  } })
  await db.course.updateMany({ where: { id: { in: courses.map(c => c.id) } }, data: { authoredInApp: true, mode: "Self-paced" } })
  await db.course.update({ where: { slug: "data-analytics" }, data: { desc: "Analyse business data using Python, SQL and Power BI." } })
  const page = await browser.newPage({ baseURL, serviceWorkers: "block" })
  page.setDefaultTimeout(9000)
  await page.route("**/*", r => new URL(r.request().url()).origin === baseURL && r.request().method() === "GET" ? r.continue() : r.abort())
  for (const [path, status, location] of [
    ["/no-such-public-page", 404], ["/colleges/not-a-route", 404], ["/programmes/xyz", 404],
    ["/api/public/programmes/xyz", 404], ["/programmes/unknown-course-abc", 404],
    ["/institutions", 301, "/colleges"], ["/institutions/?ref=qa", 301, "/colleges?ref=qa"],
    ["/refund", 301, "/terms#enrolment"], ["/refund-policy", 301, "/terms#enrolment"],
    ["/career-os/projects/example", 200], ["/dashboard/faculty", 200], ["/programmes/analytics-sql", 200],
  ]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await page.request.fetch(path, { method, maxRedirects: 0 })
      assert.equal(response.status(), status, method + " " + path)
      if (location) assert.equal(response.headers().location, location)
    }
  }
  const list = (await (await page.request.get("/api/public/programmes")).json()).data
  assert.ok(!list.some(item => item.slug === "xyz" || item.category === "zzz"))
  assert.doesNotMatch(await (await page.request.get("/sitemap.xml")).text(), /programmes\/xyz/)
  console.log("HTML, API, sitemap, redirect and deep-link checks passed")
  const card = slug => page.locator("#offer-" + slug)
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.goto("/programmes")
    await card("product-management").getByRole("link", { name: "Enrol Now · Product Management · Self-Paced" }).waitFor()
    for (const slug of ["weekend-workshop", "builder-sprint"]) {
      await card(slug).getByText("Enrolment closed", { exact: true }).waitFor()
      await card(slug).getByRole("button", { name: /^Join Waitlist/ }).waitFor()
      assert.equal(await card(slug).locator('a[href^="/checkout"]').count(), 0)
    }
    const fees = await page.locator(".pc-fees").innerText()
    for (const fee of ["₹499", "₹4,999", "₹11,999"]) assert.ok(fees.includes(fee))
    assert.ok(!fees.includes("₹6,999"))
    assert.doesNotMatch(await page.locator("main").textContent(), /xyz|zzz/i)
    assert.equal(await page.locator('header a:is([href="/education"],[href="/certifications"])').count(), 0)
    for (const path of ["education", "certifications"]) await page.locator('footer a[href="/'+path+'"]').first().waitFor({state:"attached"})
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const search = page.getByRole("searchbox")
    await search.fill("Figma")
    await card("product-management-foundations").waitFor()
    await search.fill("Python")
    for (const slug of ["data-analytics", "analytics-sql", "analytics-generative-ai"]) await card(slug).waitFor()
    await search.fill("nonsense-9999")
    await page.getByText("No programmes match your filters").waitFor()
    assert.equal(await page.locator(".pc-waitlist").count(), 0)
    await page.getByRole("button", { name: "Reset filters" }).click()
    await card("weekend-workshop").waitFor()
    assert.equal(await search.inputValue(), "")
    if (width === 390) await page.getByRole("button", { name: "Filters", exact: true }).click()
    const audience = page.getByLabel("Audience", {exact:true})
    await audience.selectOption("Working Pro")
    for (const slug of ["full-career-track", "full-stack-engineering", "product-management-foundations"]) await card(slug).waitFor()
    await audience.selectOption("Graduate")
    await card("weekend-workshop").waitFor()
    await audience.selectOption("College Student")
    assert.equal(await card("xyz").count(), 0)
    console.log(width, "catalogue, recommendations, fees, availability, navigation and empty state passed")
  }
  await page.goto("/programmes/product-management-foundations")
  await page.getByText("PRD, wireframe & product case review", { exact:true }).first().waitFor()
  assert.doesNotMatch(await page.locator("main").innerText(), /senior (?:pull request|PR) review/i)
  await page.goto("/")
  const sql = await page.locator(".lab-preview code").textContent()
  const rows = table => table.locator("tbody tr").evaluateAll(trs => trs.map(tr => [...tr.cells].map(td => td.innerText)))
  const expected = await rows(page.locator(".lab-preview table"))
  assert.equal(expected.length, 3)
  await page.goto("/labs/sql-practice")
  await page.locator("#public-query").fill(sql)
  await page.getByRole("button", { name: "Run query" }).click()
  const result = page.getByRole("table", {name:"First query results"})
  await result.waitFor()
  assert.deepEqual(await rows(result), expected)
  console.log("PM rubric and live browser SQL output passed", expected)
} finally {
  await browser.close()
  if (dummy) {
    await db.publicProgramme.delete({where: {id: dummy.id}})
    for (const {id, ...data} of courses) await db.course.update({where: {id}, data})
  }
  await db.$disconnect()
}
