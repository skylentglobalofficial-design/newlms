// Password login and logout with read-only navigation in between. Use an isolated QA student, never a learner's account.
// Set STUDENT_SMOKE_ORIGIN, STUDENT_SMOKE_EMAIL and STUDENT_SMOKE_PASSWORD.
// Like the homepage suite, accept a standalone Playwright installation.
import assert from "node:assert/strict"
import { pathToFileURL } from "node:url"
import { mkdir } from "node:fs/promises"
import { join } from "node:path"
const artifactDir=process.env.QA_SMOKE_ARTIFACT_DIR||"artifacts/qa-student-smoke"
await mkdir(artifactDir,{recursive:true})

const { STUDENT_SMOKE_EMAIL: email, STUDENT_SMOKE_PASSWORD: password,
  STUDENT_SMOKE_ORIGIN: origin, HOMEPAGE_PLAYWRIGHT_MODULE: runner } = process.env
assert(email && password && origin, "Set the QA account and origin before running this test")
const base = new URL(origin)
assert(base.origin === origin && (origin === "https://skylent.live" ||
  ["localhost", "127.0.0.1"].includes(base.hostname)), "Use the live origin or a loopback server")
const { chromium } = await import(runner ? pathToFileURL(runner).href : "playwright")
const browser = await chromium.launch({ headless: true })
const failedViewports = []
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
    const cancelled = new Map()
    const verified = new Set()
    const expectedAbortPaths = new Set([
      "/api/v1/lms/projects", "/api/v1/certificates/mine", "/api/v1/lms/ai/status",
      "/api/v1/payments/offer", "/api/v1/career-rise",
    ])
    let authenticated = false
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
      const url = new URL(request.url())
      const failure = request.failure()?.errorText
      if (!url.pathname.startsWith("/api/")) return
      // These exact read-only GETs are cancelled by AbortController on effect cleanup.
      // Do not ignore a failed write, another failure code, or an unrecognised endpoint.
      if (url.origin === origin && request.method() === "GET" &&
          failure === "net::ERR_ABORTED" && expectedAbortPaths.has(url.pathname)) {
        cancelled.set(url.href, url.pathname)
        return
      }
      errors.push(failure + " " + url.pathname)
    })
    async function check(step) {
      await page.waitForLoadState("networkidle")
      await page.evaluate(() => document.fonts.ready)
      // Replay each exact cancelled request in the authenticated browser context.
      // A cancellation only counts as expected once the real API returns usable JSON.
      if (authenticated) {
        for (const [url, path] of cancelled) {
          if (verified.has(url)) continue
          const probe = await context.request.get(url, { timeout: 15000, maxRedirects: 0 })
          try {
            const payload = await probe.json()
            const closedQuote = path === "/api/v1/payments/offer" &&
              probe.status() === 404 && payload?.error === "This offer is not open for purchase."
            assert(probe.status() === 200 || closedQuote, "Cancelled GET replay failed: " + path + " (" + probe.status() + ")")
            assert(payload && typeof payload === "object" && (closedQuote || !payload.error), "Cancelled GET did not return usable JSON: " + path)
            verified.add(url)
            console.log(width, "verified cancelled GET", path, probe.status())
          } finally { await probe.dispose() }
        }
      }
      const overflow = await page.evaluate(() => {
        const nodes = [document.documentElement, document.body, ...document.querySelectorAll(
          ".auth-shell-content, dialog[open], .catalogue-detail-panel__content, #live-lab-workbench"
        )]
        return Math.max(...nodes.map(el => el.scrollWidth - el.clientWidth))
      })
      console.log(width, step, { overflow, responses, errors, cancelledGetUrls: cancelled.size, verifiedGetUrls: verified.size })
      assert.equal(overflow, 0, step + " overflows horizontally")
      if (["student dashboard","My Courses","SkyLab","SQL results"].includes(step)) {
        await page.screenshot({path:join(artifactDir,width+"-"+step.toLowerCase().replaceAll(" ","-")+".png"),animations:"disabled",fullPage:true})
      }
    }
    const nav = page.locator(mobile ? ".auth-shell-bottom-nav" : ".auth-shell-rail--desktop .auth-shell-nav")
    const goToTab = async (name, path) => {
      const button = nav.getByRole("button", { name, exact: true })
      await button.click()
      await page.waitForURL(origin + path)
      await button.and(page.locator('[aria-current="page"]')).waitFor()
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
      authenticated = true
      await page.waitForURL(origin + "/dashboard/student")
      await page.locator(".student-heading-action").waitFor()
      await check("student dashboard")
      await page.locator(".student-heading-action").click()
      const cards = page.locator('#explore-programmes .sk-course-card__link[href^="/programmes/"]')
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
      await goToTab(mobile ? "Home" : "Dashboard", "/dashboard/student")
      await page.locator(".student-heading-action").waitFor()
      await check("return to dashboard")
      await goToTab(mobile ? "Courses" : "My Courses", "/dashboard/student#sh-my-learning")
      const courses = page.getByRole("region", { name: "My Courses", exact: true })
      await courses.getByRole("heading", { name: "My Courses", exact: true }).waitFor()
      await courses.locator('.student-enrolled-card a[href^="/learn/"]').first().waitFor()
      await check("My Courses")
      await goToTab("SkyLab", "/dashboard/student#student-projects")
      const lab = page.locator("#live-lab-workbench")
      await lab.getByRole("heading", { name: "SkyLab SQL Practice" }).waitFor()
      await check("SkyLab")
      await lab.getByRole("link", { name: "Run real SQL" }).click()
      await page.getByRole("button", { name: "Run query", exact: true }).click()
      await page.locator(".public-sql__table-scroll tbody tr").first().waitFor()
      await check("SQL results")

      await page.goBack()
      await page.waitForURL(origin + "/dashboard/student#student-projects")
      await lab.getByRole("heading", { name: "SkyLab SQL Practice" }).waitFor()
      await check("back to SkyLab")
      if (mobile) await page.getByRole("button", { name: "Open menu", exact: true }).click()
      const rail = page.locator(mobile ? ".auth-shell-rail--drawer.is-open" : ".auth-shell-rail--desktop")
      authenticated = false
      const logout = page.waitForResponse(r => r.url() === origin + "/api/v1/auth/logout" && r.request().method() === "POST")
      await rail.getByRole("button", { name: "Sign out", exact: true }).click()
      const signedOut = await logout
      assert.equal(signedOut.status(), 200)
      assert.equal((await signedOut.json()).ok, true)
      await page.waitForURL(origin + "/login")
      await page.locator("#si-email").waitFor()
      await check("signed out")

      // A hard navigation must see a signed-out server session even if React cleared its own state.
      const session = page.waitForResponse(r => r.url() === origin + "/api/v1/auth/session" && r.request().method() === "GET")
      await page.goto(origin + "/dashboard/student", { waitUntil: "domcontentloaded" })
      assert.equal((await session).status(), 204)
      await page.waitForURL(origin + "/login")
      await page.locator("#si-email").waitFor()
      assert.equal(await page.locator(".student-heading-action").count(), 0)
      await check("protected dashboard redirected to login")
      assert.deepEqual([...cancelled].filter(([url])=>!verified.has(url)).map(([,path])=>path), [], "Unverified cancelled GETs")
      assert.deepEqual(errors, [], "Browser or API failures")
      console.log("PASS", width, "authenticated student smoke; zero console, runtime or unverified API errors")
    } catch (error) {
      // A failing viewport must not prevent collecting evidence for the other.
      failedViewports.push(width)
      console.error("FAIL", width, error instanceof Error ? error.message : String(error))
      await page.screenshot({path:join(artifactDir,width+"-failure.png"),animations:"disabled"}).catch(()=>{})
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
}
assert.deepEqual(failedViewports, [], "Authenticated smoke failed on viewport(s)")
