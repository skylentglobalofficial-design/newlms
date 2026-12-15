// Read-only after password login. Use an isolated QA student, never a learner's account.
// Set STUDENT_SMOKE_ORIGIN, STUDENT_SMOKE_EMAIL and STUDENT_SMOKE_PASSWORD.
// Like the homepage suite, accept a standalone Playwright installation.
import assert from "node:assert/strict"
import { pathToFileURL } from "node:url"

const { STUDENT_SMOKE_EMAIL: email, STUDENT_SMOKE_PASSWORD: password,
  STUDENT_SMOKE_ORIGIN: origin, HOMEPAGE_PLAYWRIGHT_MODULE: runner } = process.env
assert(email && password && origin, "Set the QA account and origin before running this test")
const base = new URL(origin)
assert(base.origin === origin && (origin === "https://skylent.live" ||
  ["localhost", "127.0.0.1"].includes(base.hostname)), "Use the live origin or a loopback server")
const { chromium } = await import(runner ? pathToFileURL(runner).href : "playwright")
const browser = await chromium.launch({ headless: true })
try {
  // Login revokes older sessions for this account. Run viewports in sequence.
  for (const width of [390, 1440]) {
    const mobile = width === 390
    const context = await browser.newContext({
      viewport: { width, height: mobile ? 844 : 900 }, isMobile: mobile, hasTouch: mobile,
    })
    const page = await context.newPage()
    page.setDefaultTimeout(45000)
    const errors = []
    let responses = 0
    page.on("console", msg => {
      if (msg.type() === "error") errors.push("console error on " + new URL(page.url()).pathname)
    })
    page.on("pageerror", error => errors.push("uncaught " + error.name))
    page.on("response", response => {
      const { pathname } = new URL(response.url())
      const api = pathname.startsWith("/api/")
      if (api) responses++
      const status = response.status()
      if (status >= 500 || (api && status >= 400)) errors.push(status + " " + pathname)
    })
    page.on("requestfailed", request => {
      const path = new URL(request.url()).pathname
      if (path.startsWith("/api/")) errors.push(request.failure()?.errorText + " " + path)
    })
    async function check(step) {
      await page.waitForLoadState("networkidle")
      await page.evaluate(() => document.fonts.ready)
      const overflow = await page.evaluate(() => {
        const nodes = [document.documentElement, document.body, ...document.querySelectorAll(
          ".auth-shell-content, dialog[open], .catalogue-detail-panel__content, #live-lab-workbench"
        )]
        return Math.max(...nodes.map(el => el.scrollWidth - el.clientWidth))
      })
      console.log(width, step, { overflow, responses, errors })
      assert.equal(overflow, 0, step + " overflows horizontally")
    }
    try {
      const login = await page.goto(origin + "/login", { waitUntil: "domcontentloaded" })
      assert.equal(login?.status(), 200)
      await page.locator("#si-email").waitFor()
      await check("login")
      assert.equal(new URL(page.url()).origin, origin)
      await page.locator("#si-email").fill(email)
      await page.locator("#si-password").fill(password)
      const reply = page.waitForResponse(r => r.url() === origin + "/api/v1/auth/login" && r.request().method() === "POST")
      await page.locator("form.entry-form .entry-submit").click()
      const response = await reply
      assert.equal(response.status(), 200)
      assert.equal((await response.json()).role, "student")
      await page.waitForURL(origin + "/dashboard/student")
      await page.locator(".student-heading-action").waitFor()
      await check("student dashboard")
      await page.locator(".student-heading-action").click()
      const cards = page.locator('#explore-programmes .sk-course-card__link[href^="/courses/"]')
      await cards.first().waitFor()
      // Client-side navigation does not reset the document load state. Wait for
      // the catalogue and panel to settle before closing either one.
      await page.locator(".course-catalogue__results").getByText(/\d+ open for enrolment/).waitFor()
      await check("catalogue")
      const card = cards.locator("h3").first()
      const title = await card.innerText()
      await card.click()
      const detail = page.locator("dialog.catalogue-detail-panel[open]")
      await detail.getByRole("heading", { name: title, exact: true }).first().waitFor()
      await detail.getByText("Checking the current enrolment offer", { exact: false }).first().waitFor({ state: "hidden" })
      await check("programme detail")
      await detail.getByRole("button", { name: "Close details" }).click()
      const nav = page.locator(mobile ? ".auth-shell-bottom-nav" : ".auth-shell-nav")
      await nav.getByRole("button", { name: "SkyLab", exact: true }).click()
      await page.waitForURL("**/dashboard/student#student-projects")
      const lab = page.locator("#live-lab-workbench")
      await lab.getByRole("heading", { name: "SkyLab SQL Practice" }).waitFor()
      await check("SkyLab")
      await lab.getByRole("link", { name: "Run real SQL" }).click()
      await page.getByRole("button", { name: "Run query", exact: true }).click()
      await page.locator(".public-sql__table-scroll tbody tr").first().waitFor()
      await check("SQL results")
      assert.deepEqual(errors, [], "Browser or API failures")
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
}
