/**
 * Read-only browser verification of the actual Vite homepage with intercepted public fixtures.
 * Run: node --import tsx scripts/test-homepage-browser.mjs
 * Set HOMEPAGE_PLAYWRIGHT_MODULE to an isolated playwright/index.mjs installation if needed.
 * No API server, database, authenticated account, real testimonial or production write is used.
 * Pin verified at https://registry.npmjs.org/playwright/1.58.2; Chromium setup follows
 * https://playwright.dev/docs/ci. Screenshots are review evidence, not pixel-golden assertions.
 */
import assert from "node:assert/strict"
import { foundingOfferForSlug } from "../server/src/lib/founding-offers.ts"
import { programmePublicSlugs } from "../server/src/lib/portal-info.ts"
import { programmeTitle } from "../server/src/lib/launch-programmes.ts"
import { initialProgrammes } from "./fixtures/homepage/programmes.ts"
import { spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { createWriteStream } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { createHomepageFixture, FIXTURE_NOTICE, OVERVIEW_LINK_LABEL } from "./fixtures/homepage/public-homepage.ts"

const PLAYWRIGHT_VERSION = "1.58.2"
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const out = resolve(root, process.env.HOMEPAGE_ARTIFACT_DIR || "artifacts/homepage-presentation")
const port = Number(process.env.HOMEPAGE_BROWSER_PORT || 4179)
assert(Number.isInteger(port) && port > 1024 && port < 65536, "Use a valid unprivileged loopback port")
const origin = `http://127.0.0.1:${port}`
const viewports = [
  { width: 1366, height: 900 }, { width: 1280, height: 720 },
  { width: 768, height: 1024 }, { width: 390, height: 844 }, { width: 320, height: 812 },
]
// After npm run build, --production runs the two storefront viewports against
// dist. The historical Vite-only homepage variants cannot run in production.
const production = process.argv.includes("--production")
const cardsOnly = process.argv.includes("--storefront-cards")
const detailOnly = process.argv.includes("--course-detail")
const polishOnly = process.argv.includes("--catalogue-polish")
const studioOnly = production || process.argv.includes("--course-studio")
const subjectsOnly = process.argv.includes("--subjects")
const portalViewports = [...(studioOnly && !subjectsOnly ? viewports.filter(v=>v.width===390) : viewports), {width:1440,height:900}]
const result = { notice: FIXTURE_NOTICE, startedAt: new Date().toISOString(), commit: process.env.GITHUB_SHA || null, playwright: PLAYWRIGHT_VERSION, origin, cases: [], fatalErrors: [] }
const sleep = ms => new Promise(resolveSleep => setTimeout(resolveSleep, ms))
const message = error => error instanceof Error ? error.message : String(error)
let browser
let server
let serverLog
let watchdog

// This mode validates synthetic data without starting a browser, server or network request.
if (process.argv.includes("--validate-fixtures")) {
  for (const options of [{}, { courseCount: 1, testimonialCount: 1 }, { testimonialCount: 0 }, { includeOverviewLink: true }]) {
    const fixture = createHomepageFixture(options)
    assert(fixture.site.data.content.hero.line1)
    assert.equal(fixture.degrees.data.length, 0)
    assert(fixture.courses.data.every(course => course.slug.startsWith("browser-example-")))
    assert(fixture.site.data.content.testimonials.entries.every(story => story.name.startsWith("Example learner")))
    assert.equal(fixture.appConfig.autoSyncUpdate, false)
    assert.equal(fixture.appConfig.announcement, null)
    if (options.includeOverviewLink) assert(fixture.site.data.content.footer.columns[0].links.some(link => link.label === OVERVIEW_LINK_LABEL && link.href === "#platform-overview"))
  }
  console.log("Synthetic homepage fixtures validate; no server, browser or API was used.")
  process.exit(0)
}

async function writeReport() {
  await mkdir(out, { recursive: true })
  result.finishedAt = new Date().toISOString()
  result.passed = !result.fatalErrors.length && result.cases.length === portalViewports.length + (studioOnly ? 0 : viewports.length * 4 + 5) && result.cases.every(item => item.checks.length > 0 && item.checks.every(check => check.passed))
  await writeFile(resolve(out, "metrics.json"), JSON.stringify(result, null, 2) + "\n")
  const lines = ["# Homepage presentation browser report", "", FIXTURE_NOTICE, "", `Playwright: ${PLAYWRIGHT_VERSION}. Origin: ${origin}.`, "", "Screenshots contain only the repository frontend and synthetic public fixtures.", "", "## Checks", ""]
  for (const item of result.cases) {
    lines.push(`### ${item.name}`, "")
    for (const check of item.checks) lines.push(`- ${check.passed ? "PASS" : "FAIL"}: ${check.name}${check.error ? " — " + check.error.replace(/\n/g, " ") : ""}`)
    lines.push("")
  }
  for (const error of result.fatalErrors) lines.push("- FATAL: " + error.replace(/\n/g, " "))
  lines.push("", "The metrics file includes geometry, before/after hash positions, intercepted API requests and blocked external resources.", "")
  await writeFile(resolve(out, "report.md"), lines.join("\n"))
}

async function startVite(legacy = false, teal = false) {
  serverLog = createWriteStream(resolve(out, legacy ? "vite-legacy.log" : teal ? "vite-teal.log" : "vite.log"))
  server = spawn(process.execPath, [resolve(root, "node_modules/vite/bin/vite.js"), ...(production ? ["preview"] : []), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
    cwd: root,
    env: { ...process.env, VITE_API_BASE: "/api/v1", VITE_API_BASE_URL: "/api/v1", VITE_DEMO_MODE: "false", VITE_SKYLENT_LEGACY_HOME_TEST: legacy ? "1" : "0", VITE_SKYLENT_TEAL_HOME_TEST: teal ? "1" : "0", BROWSER: "none" },
    stdio: ["ignore", "pipe", "pipe"],
  })
  let launchError
  server.on("error", error => { launchError = error })
  server.stdout.pipe(serverLog, { end: false })
  server.stderr.pipe(serverLog, { end: false })
  const deadline = Date.now() + 45_000
  while (Date.now() < deadline) {
    if (launchError) throw launchError
    if (server.exitCode !== null) throw new Error(`Vite exited with ${server.exitCode}; inspect vite.log`)
    try { if ((await fetch(origin, { signal: AbortSignal.timeout(1500) })).ok) return } catch { /* Wait for this local Vite process only. */ }
    await sleep(250)
  }
  throw new Error("Vite did not become ready within 45 seconds")
}

async function stopVite() {
  if (server && server.exitCode === null) {
    const child=server
    const exited=new Promise(done=>child.once("exit",done))
    child.kill("SIGTERM")
    await Promise.race([exited,sleep(3000)])
    if(child.exitCode===null){child.kill("SIGKILL");await exited}
  }
  server=null
  serverLog?.end();serverLog=null
}

function deferred() {
  let release
  const promise = new Promise(resolvePromise => { release = resolvePromise })
  return { promise, release }
}

const luminance = rgb => {
  const channels = rgb.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(v => Number(v) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
  return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2]
}
const contrast = (a,b) => (Math.max(luminance(a),luminance(b)) + .05) / (Math.min(luminance(a),luminance(b)) + .05)

async function checkPaperSurface(root, selector) {
  const surface = await root.evaluate(el => {
    const style = getComputedStyle(el)
    return [style.backgroundColor, style.backgroundImage]
  })
  assert.deepEqual(surface, ["rgb(255, 255, 255)", "none"], "Homepage content stays on white paper")
  const samples = await root.locator(selector).evaluateAll(elements => elements.map(el => {
    let parent = el
    while (parent.parentElement && getComputedStyle(parent).backgroundColor === "rgba(0, 0, 0, 0)") {
      parent = parent.parentElement
    }
    return [el.innerText, getComputedStyle(el).color, getComputedStyle(parent).backgroundColor]
  }))
  assert(samples.length > 0)
  for (const [text,color,background] of samples) {
    assert(contrast(color,background) >= 4.5, text + " needs contrast on " + background + " (got " + color + ")")
  }
}

async function checkProjectReview(page) {
  const review = page.locator("#skylab")
  assert.equal(await review.locator("h2").innerText(), "See how feedback shapes a project.")
  await checkPaperSurface(review, "h2, h3, p, [role=tab], .preview-link")
  await checkPaperSurface(review.locator(".portal-console"), "h3, p")
}

async function checkSkyLabContrast(page, headingText="Run a query. Review a change.") {
  const lab = page.locator("#skylab")
  const background = await lab.evaluate(el => getComputedStyle(el).backgroundColor)
  assert.equal(background, "rgb(10, 10, 13)", "The walkthrough owns its dark surface in every layout")
  const title = lab.locator(".portal-line h2")
  assert.equal(await title.innerText(), headingText)
  for (const { text, color, surface, heading } of await lab.locator("h2, h3, .portal-label, .portal-line a").evaluateAll(nodes =>
    nodes.map(el => ({ text: el.innerText, color: getComputedStyle(el).color, surface: getComputedStyle(el).backgroundColor, heading: el.matches("h2, h3") }))
  )) {
    if (heading) assert.equal(color, "rgb(255, 255, 255)", text)
    assert(contrast(color, surface==="rgba(0, 0, 0, 0)" ? background : surface) >= 4.5, text + " must remain legible on its surface")
  }
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    const portrait = document.querySelector(".se-hero-photo img")
    if (portrait instanceof HTMLImageElement) await portrait.decode().catch(() => {})
    await new Promise(resolveFrame => requestAnimationFrame(() => requestAnimationFrame(resolveFrame)))
  })
}

async function stableScroll(page) {
  let previous = NaN
  let stable = 0
  for (let count = 0; count < 30; count++) {
    const current = await page.evaluate(() => window.scrollY)
    stable = Math.abs(current - previous) < .5 ? stable + 1 : 0
    if (stable >= 3) return
    previous = current
    await page.waitForTimeout(80)
  }
}

async function geometry(page) {
  return page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth
    const rectData = rect => ({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height })
    const styleData = style => ({
      display: style.display, position: style.position, visibility: style.visibility, opacity: style.opacity,
      overflowX: style.overflowX, overflowY: style.overflowY, width: style.width, minWidth: style.minWidth,
      maxWidth: style.maxWidth, left: style.left, right: style.right, transform: style.transform,
      whiteSpace: style.whiteSpace, clip: style.clip, clipPath: style.clipPath, contain: style.contain,
    })
    const identify = element => {
      const classes = (element.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 5).join(".")
      return `${element.tagName.toLowerCase()}${element.id ? "#" + element.id : ""}${classes ? "." + classes : ""}`
    }
    const overflowDiagnostics = () => {
      const elements = []
      const pseudoElements = []
      for (const element of document.querySelectorAll("body, body *")) {
        const rect = element.getBoundingClientRect()
        const style = getComputedStyle(element)
        const clippedBy = []
        const hiddenBy = []
        for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
          const ancestorStyle = getComputedStyle(ancestor)
          if (["hidden", "clip", "auto", "scroll"].includes(ancestorStyle.overflowX) || /paint|strict|content/.test(ancestorStyle.contain)) {
            clippedBy.push({ element: identify(ancestor), rect: rectData(ancestor.getBoundingClientRect()), overflowX: ancestorStyle.overflowX, contain: ancestorStyle.contain })
          }
          if (ancestorStyle.display === "none" || ancestorStyle.visibility !== "visible" || Number(ancestorStyle.opacity) === 0) hiddenBy.push(identify(ancestor))
        }
        const outsideViewport = rect.right > viewportWidth + 1 || rect.left < -1
        const contentOverflow = element.scrollWidth > element.clientWidth + 1
        if (outsideViewport || contentOverflow) elements.push({
          element: identify(element), parent: element.parentElement ? identify(element.parentElement) : null,
          offsetParent: element instanceof HTMLElement && element.offsetParent ? identify(element.offsetParent) : null,
          rect: rectData(rect), clientWidth: element.clientWidth, scrollWidth: element.scrollWidth,
          outsideViewport, contentOverflow, style: styleData(style), clippedBy, hiddenBy,
          hasLayoutBox: element.getClientRects().length > 0, hiddenAttribute: element.hasAttribute("hidden"),
          ariaHidden: element.getAttribute("aria-hidden"), role: element.getAttribute("role"),
        })
        for (const pseudo of ["::before", "::after"]) {
          const pseudoStyle = getComputedStyle(element, pseudo)
          if (!["none", "normal"].includes(pseudoStyle.content) && pseudoStyle.display !== "none") pseudoElements.push({
            element: identify(element) + pseudo, ownerRect: rectData(rect), content: pseudoStyle.content.slice(0, 160),
            style: styleData(pseudoStyle), clippedBy, hiddenBy,
          })
        }
      }
      elements.sort((a, b) => b.rect.right - a.rect.right || b.scrollWidth - a.scrollWidth)
      return { elements, pseudoElements }
    }
    const box = selector => {
      const element = document.querySelector(selector)
      if (!element) return null
      const rect = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height,
        contentLeft: rect.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth),
        contentRight: rect.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth) }
    }
    return {
      viewport: { width: innerWidth, height: innerHeight, scrollY },
      clientWidth: viewportWidth,
      scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      htmlWidth: { client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, style: styleData(getComputedStyle(document.documentElement)) },
      bodyWidth: { client: document.body.clientWidth, scroll: document.body.scrollWidth, style: styleData(getComputedStyle(document.body)) },
      nav: box(".skn"), navContent: box(".skn__bar"), hero: box("#hero"), heroContent: box(".se-hero-grid"),
      heroCopy: box(".se-hero-copy"), heroPortrait: box(".se-portrait-stage"), footerContent: box(".skf__top"),
      skyai: box("#skyai"), skyaiHeading: box("#skyai .se-heading h2"),
      images: [...document.querySelectorAll("#hero img")].map(image => ({ source: image.getAttribute("src"), loaded: image.complete && image.naturalWidth > 0 })),
      ...(Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > viewportWidth + 1 ? { overflowDiagnostics: overflowDiagnostics() } : {}),
    }
  })
}

async function checkArrows(page, selector, controls, expectedNoOverflow = false) {
  const track = page.locator(selector)
  const metrics = await track.evaluate(element => ({ clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }))
  const overflow = metrics.scrollWidth > metrics.clientWidth + 2
  const buttons = page.locator(controls)
  await page.waitForFunction(({ selector, controls }) => {
    const element = document.querySelector(selector)
    if (!element) return false
    const overflow = element.scrollWidth > element.clientWidth + 2
    return document.querySelectorAll(controls).length === (overflow ? 2 : 0)
  }, { selector, controls })
  assert.equal(await buttons.count(), overflow ? 2 : 0, "Arrows must follow actual track overflow")
  if (expectedNoOverflow) assert.equal(overflow, false, "One example card must fit without carousel arrows")
  return { ...metrics, overflow, arrowCount: await buttons.count() }
}

async function scenario(viewport, name, fixture, callback, gate) {
  const item = { name: `${viewport.width}x${viewport.height}-${name}`, viewport, checks: [], apiRequests: [], unexpectedApiRequests: [], blockedExternalResources: [], pageErrors: [] }
  result.cases.push(item)
  const context = await browser.newContext({ viewport, locale: "en-IN", timezoneId: "Asia/Kolkata", reducedMotion: "no-preference", serviceWorkers: "block" })
  const page = await context.newPage()
  page.setDefaultTimeout(7000)
  page.setDefaultNavigationTimeout(15000)
  page.on("pageerror", error => item.pageErrors.push(message(error)))
  await context.route("**/*", async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin) {
      item.blockedExternalResources.push({ url: url.href, type: request.resourceType(), method: request.method() })
      if (url.pathname.startsWith("/api/") || request.method() !== "GET") item.unexpectedApiRequests.push({ path: url.origin + url.pathname, method: request.method() })
      await route.abort("blockedbyclient")
      return
    }
    if (!url.pathname.startsWith("/api/")) return route.continue()
    item.apiRequests.push({ path: url.pathname + url.search, method: request.method() })
    const respond = (body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body), headers: { "Cache-Control": "no-store" } })
    if (url.pathname.startsWith("/api/public/programmes") && request.method()==="GET" && fixture.programmesV2) {
      if(fixture.catalogueUnavailable)return respond({error:"Offline"},503)
      const published=fixture.programmesV2.filter(p=>p.status==="published")
      if(url.pathname==="/api/public/programmes") {
        const slug=url.searchParams.get("resolve")
        if (!slug) return respond({data:published})
        const data=published.filter(row=>row.slug===slug)
        const alias=slug==="data-analytics"?"analytics-sql":programmePublicSlugs.get(slug)
        const fallback=!fixture.programmesV2.some(row=>row.slug===slug) &&
          (published.some(row=>row.slug===alias)?alias:fixture.courses.data.some(row=>row.slug===slug))
        return respond({data,fallback})
      }
      const data=published.find(item=>url.pathname==="/api/public/programmes/"+item.slug)
      return data?respond({data}):respond({error:"Not found"},404)
    }
    if (url.pathname === "/api/v1/enquiries" && request.method() === "POST" && fixture.foundingLeadResponse) {
      item.foundingLeadBodies ??= []
      item.foundingLeadBodies.push(request.postDataJSON())
      return respond(fixture.foundingLeadResponse.body, fixture.foundingLeadResponse.status)
    }
    if (url.pathname === "/api/v1/payments/payu/guest-initiate" && request.method()==="POST" && fixture.guestOrders) {fixture.guestOrders.push(request.postDataJSON());return respond({error:"Synthetic payment unavailable"},503)}
    if (request.method() !== "GET") {
      item.unexpectedApiRequests.push({ path: url.pathname, method: request.method() })
      return respond({ error: "This read-only browser test blocks API mutations" }, 405)
    }
    if (url.pathname === "/api/v1/site-content") return respond(fixture.site)
    if (url.pathname === "/api/v1/catalog/courses") return respond(fixture.courses)
    if (url.pathname === "/api/v1/catalog/programs") return respond(fixture.programs)
    // Isolated read-only detail fixtures. These never call the actual API.
    if (url.pathname.startsWith("/api/v1/catalog/courses/")) {
      const slug = decodeURIComponent(url.pathname.split("/").pop())
      if (fixture.analytics && slug==="data-analytics") return respond({data:fixture.analytics})
      const course = fixture.courses.data.find(item => item.slug === slug)
      return course ? respond({ data: { ...course, desc: course.description, longDesc: "Synthetic course detail for browser verification.",
        outcomes: ["Explain an example concept"], forWhom: ["Example learners"],
        curriculum: [{ title: "Example module", order: 0, nodes: [
          { title: "Example lesson", nodeType: "LESSON", order: 0 },
          { title: "Example project", nodeType: "PROJECT", order: 1 }
        ] }] } }) : respond({ error: "Not found" }, 404)
    }
    if (url.pathname.startsWith("/api/v1/degrees/")) {
      const slug = decodeURIComponent(url.pathname.split("/").pop())
      const degree = fixture.degrees.data.find(item => item.slug === slug && item.status === "PUBLISHED")
      return degree ? respond({ data: degree }) : respond({ error: "Not found" }, 404)
    }
    if (url.pathname === "/api/v1/degrees") { if (gate) await gate.promise; return respond(fixture.degrees) }
    if (url.pathname === "/api/v1/health/app-config") return respond(fixture.appConfig)
    if (url.pathname === "/api/v1/auth/session") return route.fulfill({ status: 204 })
    // The shared portal reads workshop availability even where no lead form is enabled.
    if (url.pathname === "/api/v1/payments/offer" && url.searchParams.get("targetKind") === "workshop" && foundingOfferForSlug(url.searchParams.get("targetSlug")) && (fixture.foundingLeadResponse || url.searchParams.get("availability") === "1")) {
      const quote = fixture.foundingQuote
      return quote && quote.slug === url.searchParams.get("targetSlug") ? respond({data:{title:quote.title,price:quote.price,tier:"certificate"}}) : url.searchParams.get("availability")==="1" ? respond({data:null}) : respond({error:"Not open"},404)
    }
    if (url.pathname === "/api/v1/events" && fixture.foundingLeadResponse) return respond({data:fixture.careerBatches??[]})
    if (url.pathname.startsWith("/api/v1/events/founding-") && fixture.foundingLeadResponse) return fixture.foundingEvent ? respond({data:fixture.foundingEvent}) : respond({error:"Not found"},404)
    if (url.pathname === "/api/v1/auth/csrf" && fixture.guestOrders) return respond({csrfToken:"fixture-csrf-token-for-browser-tests-only"})
    if (url.pathname === "/api/v1/payments/offer" && fixture.careerQuotes && url.searchParams.get("targetKind")==="course" && fixture.careerQuotes[url.searchParams.get("targetSlug")]) return respond({data:fixture.careerQuotes[url.searchParams.get("targetSlug")]})
    if (url.pathname === "/api/v1/payments/catalog-config") return respond({ data: { publicCoupons: [] } })
    if (url.pathname === "/api/v1/payments/offer" && fixture.offerResponse && url.searchParams.get("targetKind") === "course" && url.searchParams.get("targetSlug") === fixture.offerResponse.slug) return respond(fixture.offerResponse.body, fixture.offerResponse.status)
    if (url.pathname === "/api/v1/payments/offer" && fixture.foundingLeadResponse && ["course","program"].includes(url.searchParams.get("targetKind"))) return respond({error:"No confirmed synthetic quote"},404)
    if (["/api/v1/auth/google/status", "/api/v1/reva/status"].includes(url.pathname)) return respond({ data: { available: false } })
    item.unexpectedApiRequests.push({ path: url.pathname, method: request.method() })
    return respond({ error: "No synthetic fixture exists for this API request" }, 404)
  })
  const step = async (label, operation) => {
    try { const details = await operation(); item.checks.push({ name: label, passed: true, ...(details === undefined ? {} : { details }) }); return true }
    catch (error) {
      item.checks.push({ name: label, passed: false, error: message(error) });
      try { await page.screenshot({ path: resolve(out, `${item.name}-failure-${item.checks.length}.png`), fullPage: false, animations: "disabled" }) } catch { /* The assertion remains a failure even if the page closed. */ }
      return false
    }
  }
  const screenshot = async label => { await page.screenshot({ path: resolve(out, `${item.name}-${label}.png`), fullPage: false, animations: "disabled" }) }
  const load = async (hash = "", waitForDegrees = true) => {
    await page.goto(origin + "/" + hash, { waitUntil: "domcontentloaded" })
    await page.locator("#hero h1").waitFor({ state: "visible" })
    await page.waitForFunction(({ courses, stories }) => document.querySelectorAll(".home-course-rail .sk-course-card").length === courses && document.querySelectorAll(".home-stories__card").length === stories, { courses: fixture.courses.data.length, stories: fixture.site.data.content.testimonials.entries.length })
    if (waitForDegrees) await page.locator(".hp-degrees--loading").waitFor({ state: "detached" })
    await settle(page)
  }
  try {
    await callback({ page, item, step, screenshot, load })
    await step("No uncaught page errors or unexpected API traffic", () => {
      assert.deepEqual(item.pageErrors, [])
      assert.deepEqual(item.unexpectedApiRequests, [])
      assert(item.apiRequests.every(request => request.method === "GET" || (fixture.foundingLeadResponse && request.method === "POST" && request.path === "/api/v1/enquiries") || (fixture.guestOrders && request.method === "POST" && request.path === "/api/v1/payments/payu/guest-initiate")))
    })
  } catch (error) { item.checks.push({ name: "Scenario completed", passed: false, error: message(error) }) }
  finally {
    gate?.release()
    try { item.finalGeometry = await geometry(page); await screenshot("last-state") } catch (error) { item.screenshotError = message(error) }
    await context.close()
    await writeReport()
  }
}

async function runViewport(viewport) {
  const fixture = createHomepageFixture()
  await scenario(viewport, "homepage", fixture, async ({ page, item, step, screenshot, load }) => {
    await load()
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
    await stableScroll(page)
    item.initialGeometry = await geometry(page)
    await step("No horizontal document overflow; shared header, hero and footer edges", () => {
      const g = item.initialGeometry
      assert(g.scrollWidth <= g.clientWidth + 1, `Document ${g.scrollWidth}px exceeds viewport content ${g.clientWidth}px`)
      const edges = [g.navContent, g.heroContent, g.footerContent]
      assert(edges.every(Boolean), "Shared content containers must render")
      for (const side of ["contentLeft", "contentRight"]) assert(Math.max(...edges.map(edge => edge[side])) - Math.min(...edges.map(edge => edge[side])) <= 3, `${side} must align within 3px: ${edges.map(edge => edge[side]).join(", ")}`)
      assert(g.images.length > 0 && g.images.every(image => image.loaded), "Hero image must load from the repository")
      if (viewport.width >= 961) {
        assert(g.hero.top >= g.nav.bottom - 2, "Hero must begin below the fixed header")
        assert(g.hero.bottom <= viewport.height + 2, `Default desktop hero ends at ${g.hero.bottom}px, below ${viewport.height}px viewport`)
        assert(g.heroCopy.bottom <= viewport.height + 2 && g.heroPortrait.bottom <= viewport.height + 2, "Copy, logos and portrait must fit the first desktop screen")
      }
      return g
    })
    await step("Editorial portrait keeps every feature link clear of the photograph", async () => {
      const layout = await page.evaluate(() => {
        const photo = document.querySelector("#hero .se-hero-photo--photo .se-portrait-art")
        if (!photo) return null
        const image = photo.getBoundingClientRect()
        const rects = [...document.querySelectorAll("#hero .se-hero-photo--photo .se-portrait-card")].map(card => {
          const r = card.getBoundingClientRect()
          return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, label: card.textContent.trim() }
        })
        const courses = document.querySelector(".home-course-rail__heading")
        return { photoBottom: image.bottom, rects, courseHeadingTop: courses?.getBoundingClientRect().top ?? null, heroBottom: document.querySelector("#hero").getBoundingClientRect().bottom, viewport: innerHeight }
      })
      assert(layout, "Default photo treatment must render")
      assert.equal(layout.rects.length, fixture.site.data.content.hero.featureCards.length)
      assert(layout.rects.every(rect => rect.top >= layout.photoBottom - 1), "Feature links must not cover the portrait")
      assert.equal(await page.locator("#hero .se-company-logos").count(), fixture.site.data.content.companyLogos.entries.length > 0 ? 1 : 0, "Empty company logos must not appear as skeletons")
      const photo = await page.locator("#hero .se-portrait-art img").evaluate(el => ({ src: el.getAttribute("src"), naturalWidth: el.naturalWidth, naturalHeight: el.naturalHeight, transform: getComputedStyle(el).transform, objectPosition: getComputedStyle(el).objectPosition }))
      assert.equal(photo.src, fixture.site.data.content.hero.image.src, "Retain the authored original photo")
      assert(photo.naturalWidth > 0 && photo.naturalHeight > 0, "Original photo loads")
      assert.equal(photo.transform, photo.src === "/images/skylent-learner-stock.jpg" ? "matrix(-1, 0, 0, 1, 0, 0)" : "none", "Only the original stock photo may be reflected toward the headline")
      const editorialPanel = await page.locator("#hero .se-portrait-editorial-panel").evaluate(el => ({ display: getComputedStyle(el).display, backing: getComputedStyle(el,"::before").backgroundColor, arch: getComputedStyle(el,"::before").borderTopLeftRadius, inset: parseFloat(getComputedStyle(el).paddingLeft) }))
      assert.equal(editorialPanel.display,"grid","Real photo has its own editorial architectural panel")
      assert.equal(editorialPanel.backing,"rgb(221, 214, 254)","Use the shared portrait backing")
      assert.equal(editorialPanel.arch,"85% 62%","Backdrop must read as a curved architectural arch, not a rectangular card")
      assert(editorialPanel.inset >= 28,"Leave visible arch alongside the genuine photograph")
      assert.equal(photo.objectPosition, `50% ${fixture.site.data.content.hero.imagePosition}%`, "Respect authored vertical focus")
      const marks = await page.locator(".skn__mark img, .skf__mark img").evaluateAll(elements => elements.map(el => ({ src:el.getAttribute("src"), filter:getComputedStyle(el).filter })))
      assert.equal(marks.length,2)
      assert(marks.every(mark => mark.src === "/skylent-purple-mark.svg" && mark.filter === "none"), "Keep the original ribbon asset with the same restrained rendering in header and footer")
      if (viewport.width >= 961) {
        assert(layout.heroBottom <= viewport.height - 35, "The compact hero should leave a visible continuation below")
        if (layout.courseHeadingTop !== null) assert(layout.courseHeadingTop < viewport.height, "Published courses should start to enter the first desktop screen")
      }
      return layout
    })
    await screenshot("hero")
    await step("Visual comfort is default even without OS reduced motion", async () => {
      const sample = await page.evaluate(() => {
        const root = document.querySelector(".skylent-public-canvas")
        const hero = document.querySelector("#hero")
        const headline = hero?.querySelector("h1")
        if (!root || !hero || !headline) throw new Error("Missing public comfort surfaces")
        const visible = [...root.querySelectorAll("*")].filter(el => {
          const box = el.getBoundingClientRect()
          return box.height > 0 && box.width > 0 && box.top < innerHeight && box.bottom > 0 && getComputedStyle(el).visibility === "visible"
        })
        return { animated: visible.filter(el => getComputedStyle(el).animationName !== "none").map(el => String(el.className)), scroll: getComputedStyle(document.documentElement).scrollBehavior, background: getComputedStyle(hero).backgroundColor, headlineOpacity: getComputedStyle(headline).opacity, headlineWeight: getComputedStyle(headline).fontWeight, headlineColor: getComputedStyle(headline).color, leadColor: getComputedStyle(hero.querySelector(".se-hero-message > p")).color, markerColor: getComputedStyle(headline.querySelector("span")).color }
      })
      assert.equal(sample.scroll, "auto")
      assert.deepEqual(sample.animated, [], "No visible decorative CSS animation by default")
      assert.equal(sample.headlineOpacity, "1")
      assert.equal(sample.background, "rgb(247, 248, 252)", "Use cool off-white behind the headline")
      assert.equal(sample.headlineWeight, "650", "Legacy bold headline styles must not override comfort typography")
      assert(contrast(sample.headlineColor,sample.background) >= 4.5, "Headline stays readable on the tinted surface")
      assert(contrast(sample.leadColor,sample.background) >= 4.5, "Body text retains readable contrast")
      assert.equal(sample.markerColor,"rgb(76, 29, 149)","Use royal purple on the Skylent headline accent")
      assert(contrast(sample.markerColor,sample.background) >= 4.5, "Royal purple remains readable on the tinted surface")
      assert(contrast(sample.markerColor,"rgb(221, 214, 254)") >= 4.5, "Brand text stays readable on the muted marker")
      return sample
    })
    await page.screenshot({ path: resolve(out, `${item.name}-full-page.png`), fullPage: true, animations: "disabled" })
    await step("Overview hero link opens, closes, reopens, and follows browser Back", async () => {
      const overview = page.locator("#platform-overview")
      const opener = page.locator("#hero .se-actions").getByRole("link", { name: fixture.site.data.content.hero.secondaryAction.label, exact: true })
      const opened = async () => {
        await page.waitForURL(url => url.pathname === "/" && url.hash === "#platform-overview")
        await page.waitForFunction(() => document.querySelector("#platform-overview")?.open === true)
        assert.equal(await overview.evaluate(dialog => dialog.matches(":modal")), true, "Overview must use the native modal dialog")
      }
      const closed = async () => {
        await page.waitForURL(url => url.pathname === "/" && !url.hash)
        await page.waitForFunction(() => !document.querySelector("#platform-overview")?.open)
      }
      await opener.click(); await opened()
      await screenshot("overview-open")
      await overview.getByRole("button", { name: "Close platform overview", exact: true }).click()
      await closed()
      await opener.click(); await opened()
      await page.keyboard.press("Escape"); await closed()
      await opener.click(); await opened()
      await page.goBack(); await closed()
      await opener.click(); await opened()
      await overview.getByRole("button", { name: "Close platform overview", exact: true }).click()
      await closed()
    })
    await step("Direct overview URL preserves the public-preview query when closed", async () => {
      await page.goto(origin + "/?public=1#platform-overview", { waitUntil: "domcontentloaded" })
      await page.waitForFunction(() => document.querySelector("#platform-overview")?.open === true)
      await page.keyboard.press("Escape")
      await page.waitForURL(url => url.pathname === "/" && url.search === "?public=1" && !url.hash)
      await page.waitForFunction(() => !document.querySelector("#platform-overview")?.open)
      const opener = page.locator("#hero .se-actions").getByRole("link", { name: fixture.site.data.content.hero.secondaryAction.label, exact: true })
      await opener.click()
      await page.waitForURL(url => url.pathname === "/" && url.search === "?public=1" && url.hash === "#platform-overview")
      await page.waitForFunction(() => document.querySelector("#platform-overview")?.open === true)
      await page.locator("#platform-overview").getByRole("button", { name: "Close platform overview", exact: true }).click()
      await page.waitForURL(url => url.pathname === "/" && url.search === "?public=1" && !url.hash)
    })
    const originalSiteFixture = fixture.site
    try {
      // Only this test page receives the extra example link. No public CMS is written.
      fixture.site = createHomepageFixture({ includeOverviewLink: true }).site
      await step("An overview link from the course page opens the canonical home dialog", async () => {
        await page.goto(origin + "/courses", { waitUntil: "domcontentloaded" })
        const crossPageLink = page.locator(".skf__nav").getByRole("link", { name: OVERVIEW_LINK_LABEL, exact: true })
        await crossPageLink.waitFor({ state: "visible" })
        assert.equal(await crossPageLink.getAttribute("href"), "/#platform-overview", "A local overview hash must resolve to the homepage from other public routes")
        await crossPageLink.click()
        await page.waitForURL(url => url.pathname === "/" && url.hash === "#platform-overview")
        await page.waitForFunction(() => document.querySelector("#platform-overview")?.open === true)
        await screenshot("overview-from-courses")
        await page.goBack()
        await page.waitForURL(url => url.pathname === "/courses" && !url.hash)
        await page.waitForFunction(() => !document.querySelector("#platform-overview")?.open)
      })
    } finally {
      fixture.site = originalSiteFixture
      // Keep the pre-existing layout, carousel and SkyAI checks on the default fixture.
      await load()
    }
    await step("Course and testimonial controls match overflow", async () => ({
      courses: await checkArrows(page, ".home-course-rail__track", ".home-course-rail__controls button"),
      stories: await checkArrows(page, ".home-stories__track", ".home-stories__controls button"),
    }))
    await step("Native image drag is prevented without disabling notes", async () => {
      const check = await page.evaluate(() => {
        const images = [document.querySelector(".se-hero-photo img"), document.querySelector(".skn__mark img")]
        return images.map(image => {
          if (!image) return { exists: false, prevented: false }
          const event = new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() })
          image.dispatchEvent(event)
          return { exists: true, prevented: event.defaultPrevented, draggable: image.getAttribute("draggable") }
        })
      })
      assert(check.every(image => image.exists && image.prevented), "The document guard must cancel image dragstart")
      assert.equal(check[0].draggable,"false","The actual hero image must remain natively non-draggable")
      return { method: "Cancelable native DragEvent through the production document guard", images: check }
    })
    await step("Lab prepared output and literal starter files", async () => {
      const lab = page.locator("#skylab")
      await lab.locator(".home-labs__output").waitFor({ state: "visible" })
      assert.equal(await lab.locator(".home-labs__code-screen").count(), 0)
      await lab.getByRole("button", { name: "Starter code", exact: true }).click()
      assert((await lab.locator("pre code").textContent()).length > 0)
      await lab.getByRole("button", { name: "Output", exact: true }).click()
      const planned = fixture.site.data.content.labCatalogue.entries.find(entry => entry.status === "planned")
      await lab.getByRole("tab").filter({ hasText: planned.name }).click()
      assert.match(await lab.locator(".home-labs__status").textContent(), /planned/i)
      assert.equal(await lab.getByRole("link", { name: "Open this lab", exact: true }).count(), 0)
    })
    const ai = page.locator("#skyai")
    const content = fixture.site.data.content
    await step("SkyAI primary action retains the same button treatment as the hero", async () => {
      // Keep the section heading and fixed site header in review evidence, not just the inner sample.
      await page.evaluate(() => {
        const section = document.querySelector("#skyai")
        const header = document.querySelector(".skn")
        if (section) window.scrollTo({ top: section.getBoundingClientRect().top + scrollY - (header?.getBoundingClientRect().height || 0) - 12, behavior: "instant" })
      })
      await page.mouse.move(0, 0)
      await stableScroll(page)
      await screenshot("skyai-section")
      const treatment = await page.evaluate(() => {
        const read = selector => {
          const button = document.querySelector(selector)
          if (!button) return null
          const style = getComputedStyle(button)
          return { background: style.backgroundColor, radius: style.borderRadius }
        }
        return { hero: read("#hero .se-actions .se-primary"), skyai: read("#skyai .se-heading .se-primary") }
      })
      assert(treatment.hero && treatment.skyai, "Both primary actions must render")
      assert.notEqual(treatment.hero.background, "rgba(0, 0, 0, 0)", "The reference primary action must have a filled background")
      assert(parseFloat(treatment.hero.radius) > 0, "The reference primary action must have rounded corners")
      assert.equal(treatment.skyai.background, treatment.hero.background, "A login destination must not remove the shared primary fill")
      assert.equal(treatment.hero.background, "rgb(76, 29, 149)", "The homepage primary action must use royal purple")
      // The hero intentionally uses a slightly larger radius than section actions.
      assert(parseFloat(treatment.skyai.radius) > 0, "A login destination must not reset the section action to square corners")
      const accents = await page.evaluate(() => {
        const marker = document.querySelector("#hero h1 span")
        const icon = document.querySelector("#skyai .sai-demo__tabs button .sai-demo__icon")
        return { marker: marker ? getComputedStyle(marker).backgroundImage : null, icon: icon ? getComputedStyle(icon).color : null }
      })
      assert(accents.marker?.includes("rgb(221, 214, 254)"), "Use the shared highlight behind the headline")
      assert.equal(accents.icon, "rgb(76, 29, 149)", "Use the shared royal accent for SkyAI")
      return { ...treatment, accents }
    })
    const clickTab = async key => { await ai.getByRole("tab", { name: content.aiFeatures[key].label, exact: true }).click(); await settle(page) }
    for (const key of ["chat", "workspace", "insights", "prompts", "notes"]) await step(`SkyAI ${key} panel has its own purpose`, async () => {
      await clickTab(key)
      assert.equal(await ai.getByRole("tab", { name: content.aiFeatures[key].label, exact: true }).getAttribute("aria-selected"), "true")
      assert.equal(await ai.locator(".sai-demo__purpose h3").textContent(), content.aiFeatures[key].title)
      assert.equal(await ai.getByRole("tabpanel").count(), 1)
      const width = await page.evaluate(() => ({ actual: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), available: document.documentElement.clientWidth }))
      await ai.locator(".sai-demo__product").screenshot({ path: resolve(out, `${item.name}-skyai-${key}.png`), animations: "disabled" })
      assert(width.actual <= width.available + 1, `Changing tabs must not create document overflow: ${width.actual}px exceeds ${width.available}px`)
      return width
    })
    await step("SkyAI practice, checklist and notes survive an equivalent CMS refresh", async () => {
      await clickTab("chat")
      await ai.getByRole("button", { name: "Practise", exact: true }).click()
      const correct = content.aiPreview.choices.find(choice => choice.correct)
      await ai.getByRole("button", { name: correct.label, exact: true }).click()
      assert.match(await ai.locator(".sai-demo__feedback").textContent(), /That's right/)
      await clickTab("workspace")
      await ai.getByRole("checkbox").first().check()
      await clickTab("notes")
      const note = "Example browser-test note: explain the problem before proposing a solution."
      await ai.getByRole("textbox", { name: "Your example note" }).fill(note)
      // Simulates a fresh equivalent public snapshot in memory; never calls a publish/write API.
      await page.evaluate(snapshot => window.dispatchEvent(new CustomEvent("skylent:site-content-published", { detail: snapshot })), structuredClone(fixture.site.data))
      await settle(page)
      assert.equal(await ai.getByRole("textbox", { name: "Your example note" }).inputValue(), note)
      await clickTab("workspace")
      assert.equal(await ai.getByRole("checkbox").first().isChecked(), true)
      await clickTab("chat")
      assert.equal(await ai.getByRole("button", { name: correct.label, exact: true }).getAttribute("aria-pressed"), "true")
      await clickTab("insights")
      assert.equal(await ai.locator(".sai-demo__ring").count(), 0, "Anonymous examples must not invent a personal score")
      await clickTab("prompts")
      await ai.locator(".sai-demo__prompt-grid button").first().click()
      const promptTarget = { explain: "chat", practice: "chat", summary: "chat", plan: "workspace", notes: "notes" }[content.aiPromptCards[0].action]
      assert.equal(await ai.getByRole("tab", { name: content.aiFeatures[promptTarget].label, exact: true }).getAttribute("aria-selected"), "true")
      await clickTab("chat")
      const tab = ai.getByRole("tab", { name: content.aiFeatures.chat.label, exact: true })
      await tab.focus(); await tab.press("End")
      assert.equal(await ai.getByRole("tab", { name: content.aiFeatures.notes.label, exact: true }).getAttribute("aria-selected"), "true")
      await ai.getByRole("tab", { name: content.aiFeatures.notes.label, exact: true }).press("Home")
      assert.equal(await tab.getAttribute("aria-selected"), "true")
      assert.equal(await ai.getByRole("link", { name: "Sign in to learn" }).getAttribute("href"), "/login")
    })
  })
  await scenario(viewport, "single-card", createHomepageFixture({ courseCount: 1, testimonialCount: 1 }), async ({ page, step, screenshot, load }) => {
    await load()
    await step("Single course and story hide unnecessary arrows", async () => ({
      courses: await checkArrows(page, ".home-course-rail__track", ".home-course-rail__controls button", true),
      stories: await checkArrows(page, ".home-stories__track", ".home-stories__controls button", true),
    }))
    await page.locator(".home-stories").scrollIntoViewIfNeeded()
    await screenshot("story-controls")
  })
  const gate = deferred()
  await scenario(viewport, "delayed-empty-degrees-hash", createHomepageFixture(), async ({ page, item, step, screenshot, load }) => {
    try {
      await load("#skyai", false)
      await page.locator(".hp-degrees--loading").waitFor({ state: "visible" })
      await stableScroll(page)
      item.anchorBeforeDegreeSettlement = await geometry(page)
      await screenshot("before-degree-settlement")
    } finally { gate.release() }
    await page.locator(".hp-degrees--loading").waitFor({ state: "detached" })
    await settle(page); await stableScroll(page)
    item.anchorAfterDegreeSettlement = await geometry(page)
    await screenshot("after-degree-settlement")
    await step("Delayed empty degrees leave the SkyAI heading visible below the header", () => {
      const g = item.anchorAfterDegreeSettlement
      assert(g.skyaiHeading && g.nav)
      assert(g.skyaiHeading.top >= g.nav.bottom + 3, `SkyAI heading top ${g.skyaiHeading.top}px is obscured by header bottom ${g.nav.bottom}px`)
      assert(g.skyaiHeading.bottom <= viewport.height, "SkyAI heading must remain in the viewport after the empty degree section disappears")
      assert(g.scrollWidth <= g.clientWidth + 1)
      return { before: item.anchorBeforeDegreeSettlement, after: g }
    })
    await step("Unrelated focus refresh does not pull the visitor back to the hash", async () => {
      await page.evaluate(() => window.scrollBy({ top: 160, behavior: "instant" }))
      const before = await page.evaluate(() => window.scrollY)
      const response = page.waitForResponse(reply => new URL(reply.url()).pathname === "/api/v1/degrees")
      await page.evaluate(() => window.dispatchEvent(new Event("focus")))
      await response; await settle(page); await stableScroll(page)
      const after = await page.evaluate(() => window.scrollY)
      assert(Math.abs(before - after) < 3, `Focus refresh moved scroll from ${before}px to ${after}px`)
      return { before, after }
    })
  }, gate)
  // Desktop and narrow mobile exercise the public detail surfaces with the same read-only records.
  if ([1366, 390].includes(viewport.width)) await runPublicDetails(viewport)
}

async function runPublicDetails(viewport) {
  const fixture = createHomepageFixture({ testimonialCount: 0 })
  const degree = {
    slug: "browser-example-degree", title: "Example degree pathway", discipline: "Business",
    level: "UNDERGRADUATE", deliveryMode: "ONLINE", status: "PUBLISHED", sample: true,
    description: "Synthetic academic example for browser checks.", duration: "Example duration",
    institution: { name: "Example institution", verified: false },
    curriculum: { schemaVersion: 1, stages: [{ label: "Example term", subjects: ["Example subject"] }],
      content: { outcomes: ["Explain an example"], admissions: "Example admissions text." } },
    skills: ["Example skill"], careerRoles: []
  }
  // A focus-triggered catalogue reload can briefly replace a loaded detail
  // with its skeleton during navigation out of a native dialog. Sample a fresh
  // attached, visible control rather than an ElementHandle from a prior render.
  // A real, nonempty incorrect colour still fails immediately.
  const expectRoyal = async (locator, label) => {
    const expected = "rgb(76, 29, 149)"
    const deadline = Date.now() + 7000
    let consecutive = 0
    let last = null
    while (Date.now() < deadline) {
      try {
        last = await locator.evaluate(el => ({
          attached: el.isConnected,
          visible: el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible",
          background: getComputedStyle(el).backgroundColor,
          text: el.textContent?.trim(),
        }), undefined, { timeout: 1000 })
      } catch (error) {
        if (error?.name !== "TimeoutError" && !/not attached|detached/i.test(message(error))) throw error
        last = { transient: message(error) }
      }
      if (last?.attached && last?.visible && last?.background) {
        assert.equal(last.background, expected, label + ": primary fill")
        if (++consecutive === 2) return last
      } else consecutive = 0
      await sleep(100)
    }
    assert.fail(label + ": no stable visible purple control; last sample " + JSON.stringify(last))
  }
  const noOverflow = async page => {
    const sizes = await page.evaluate(() => [Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), document.documentElement.clientWidth])
    assert(sizes[0] <= sizes[1] + 1, "Public detail document overflows: " + sizes.join("/"))
  }
  await scenario(viewport, "public-detail-brand-and-degree-publication", fixture, async ({ page, step, screenshot, load }) => {
    const course = fixture.courses.data[0]
    await load()
    await step("A published degree appears on refocus and a withdrawn degree disappears", async () => {
      assert.equal(await page.locator("#degrees").count(), 0)
      assert.equal(await page.locator(".home-stories").count(), 0)
      fixture.degrees.data = [degree, { ...degree, slug: "browser-example-draft", title: "Unpublished example", status: "DRAFT" }]
      await page.evaluate(() => window.dispatchEvent(new Event("focus")))
      await page.locator("#degrees .hp-degree-card").first().waitFor({ state: "visible" })
      assert.equal(await page.locator("#degrees .hp-degree-card").count(), 1)
      await page.locator("#degrees").scrollIntoViewIfNeeded()
      assert.equal(await page.locator("#degrees .hp-degree-card").getAttribute("href"), "/education/online/" + degree.slug)
      await screenshot("published-degree-home")
      fixture.degrees.data = []
      await page.evaluate(() => window.dispatchEvent(new Event("focus")))
      await page.locator("#degrees").waitFor({ state: "detached" })
    })
    await step("Catalogue matches the home records, filters and opens the shared drawer", async () => {
      await page.goto(origin + "/courses", { waitUntil: "domcontentloaded" })
      const cards = page.locator(".course-catalogue .sk-course-card")
      await page.waitForFunction(n => document.querySelectorAll(".course-catalogue .sk-course-card").length === n, fixture.courses.data.length)
      const titles = await cards.locator("h3").allTextContents()
      assert(titles.includes(course.title))
      await expectRoyal(page.locator(".course-catalogue__types button[aria-pressed=true]"), "Catalogue active filter")
      await noOverflow(page)
      await screenshot("course-list")
      await page.getByRole("searchbox", { name: "Search courses" }).fill(course.title)
      await page.waitForFunction(() => document.querySelectorAll(".course-catalogue .sk-course-card").length === 1)
      await cards.first().locator(".sk-course-card__link").click()
      const drawer = page.locator(".catalogue-detail-panel")
      await drawer.locator(".pld h1").waitFor({ state: "visible" })
      assert.equal(await drawer.locator(".pld h1").textContent(), course.title)
      await expectRoyal(drawer.locator(".pld-hero .pld-button--primary"), "Course drawer")
      assert.match(await drawer.locator(".pld-projects").textContent(), /Example project/)
      await screenshot("course-drawer")
      await page.keyboard.press("Escape")
      await drawer.waitFor({ state: "detached" })
      await cards.first().locator(".sk-course-card__link").click()
      await drawer.locator(".pld h1").waitFor({ state: "visible" })
      await drawer.getByRole("link", { name: "Open full page" }).click()
      await page.waitForURL(url => url.pathname === "/course/" + course.slug)
      await drawer.waitFor({ state: "detached" })
      await page.waitForFunction(title => [...document.querySelectorAll(".pld h1")].some(el => el.isConnected && el.getClientRects().length && el.textContent === title), course.title)
      await expectRoyal(page.locator(".pld-hero .pld-button--primary"), "Full course page")
      assert.equal(await page.locator(".pld h1").textContent(), course.title)
      await noOverflow(page)
      await screenshot("course-detail")
    })
    await step("Degree pathways stay informational and the legacy detail names no unverified awarding body", async () => {
      fixture.degrees.data = [degree]
      await page.goto(origin + "/education", { waitUntil: "domcontentloaded" })
      const intro = page.locator(".degree-intro")
      await intro.locator("h1").waitFor({ state: "visible" })
      assert.match(await intro.innerText(), /Applications and payments are closed/i)
      assert.equal(await page.getByText(degree.title, { exact: true }).count(), 0)
      assert.equal(await page.locator('main form, main a[href^="/checkout"]').count(), 0)
      await expectRoyal(intro.getByRole("button", { name: /Register Enrolment Interest/ }), "Degree pathways")
      assert.match(await intro.getByRole("link",{name:/Ask on WhatsApp/}).getAttribute("href"),/^https:\/\/wa\.me\//)
      await noOverflow(page)
      await screenshot("degree-pathways")
      // Only the legacy shell still resolves individual published degree details.
      await page.goto(origin + "/education/online/" + degree.slug, { waitUntil: "domcontentloaded" })
      await page.locator(".dg-ref-hero h1").waitFor({ state: "visible" })
      assert.equal(await page.locator(".dg-ref-hero h1").textContent(), degree.title)
      await expectRoyal(page.locator(".dg-ref-hero .dg-ref-button--primary"), "Degree detail")
      assert.match(await page.locator("#admissions").textContent(), /degree-awarding body has not been published/i)
      assert.equal(await page.locator("#admissions dt").filter({ hasText: /^Awarding body$/ }).count(), 0)
      await noOverflow(page)
      await screenshot("degree-detail")
    })
  })
}

async function remainingPublicRoutes(viewport) {
  const fixture = createHomepageFixture()
  await scenario(viewport, "remaining-public-and-lab", fixture, async ({ page, step, screenshot }) => {
    if (viewport.width === 1366) await step("Catalogue counts and filters only current confirmed payment offers", async () => {
      const course = fixture.courses.data[0]
      course.enrollable = true
      fixture.offerResponse = { slug: course.slug, status: 503, body: { error: "Synthetic offer unavailable" } }
      await page.goto(origin + "/programmes", { waitUntil: "domcontentloaded" })
      const catalogue = page.locator(".course-catalogue")
      const cards = catalogue.locator(".sk-course-card")
      const results = catalogue.locator(".course-catalogue__results")
      const filter = catalogue.getByRole("combobox", { name: "Enrolment", exact: true })
      await catalogue.getByText("Fee unavailable", { exact: true }).waitFor()
      assert.equal(await cards.count(), fixture.courses.data.length)
      assert.match(await results.innerText(), /0 open for enrolment/)
      await filter.selectOption("open")
      await catalogue.getByRole("heading", { name: "Current availability could not be confirmed." }).waitFor()
      assert.equal(await cards.count(), 0)
      fixture.offerResponse = { slug: course.slug, status: 200, body: { data: { title: course.title, price: 1499, tier: "certificate" } } }
      await results.getByRole("button", { name: "Retry fees", exact: true }).click()
      await cards.getByText("Open for enrolment", { exact: true }).waitFor()
      assert.equal(await cards.count(), 1)
      assert.equal(await cards.locator("h3").textContent(), course.title)
      assert.match(await results.innerText(), /1 open for enrolment/)
      await filter.selectOption("not-open")
      await page.waitForFunction(n => document.querySelectorAll(".course-catalogue .sk-course-card").length === n, fixture.courses.data.length - 1)
      assert.equal(await cards.getByText("Open for enrolment", { exact: true }).count(), 0)
      await filter.selectOption("")
      await page.waitForFunction(n => document.querySelectorAll(".course-catalogue .sk-course-card").length === n, fixture.courses.data.length)
      await screenshot("catalogue-confirmed-availability")
      fixture.offerResponse = { slug: course.slug, status: 404, body: { error: "Synthetic offer closed" } }
      await page.reload({ waitUntil: "domcontentloaded" })
      await catalogue.getByText("Enrolment not open", { exact: true }).first().waitFor()
      await page.waitForFunction(() => document.querySelectorAll(".course-catalogue .sk-course-card__status").length > 0 && [...document.querySelectorAll(".course-catalogue .sk-course-card__status")].every(el => el.textContent === "Enrolment not open"))
      assert.match(await results.innerText(), /0 open for enrolment/)
      await filter.selectOption("open")
      await catalogue.getByRole("heading", { name: "No courses match these filters." }).waitFor()
      assert.equal(await cards.count(), 0)
    })
    for (const route of ["/labs", "/os", "/universities", "/institutions", "/employers", "/about", "/verify", "/career-os"]) {
      await step("Public route renders: " + route, async () => {
        await page.goto(origin + route, { waitUntil: "domcontentloaded" })
        await page.locator("h1").first().waitFor({ state: "visible" })
        assert((await page.locator("h1").first().innerText()).trim().length > 0)
        await settle(page)
        const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }))
        assert(width.scroll <= width.viewport + 3, "Public page must not overflow horizontally")
        if (route === "/universities") {
          const hero = await page.locator(".pe-hero-stage").evaluate(node => ({ display: getComputedStyle(node).display, columns: getComputedStyle(node).gridTemplateColumns, headingSize: parseFloat(getComputedStyle(node.querySelector("h1")).fontSize) }))
          assert.equal(hero.display, "grid", "University hero must retain its editorial layout")
          assert(hero.headingSize >= 32, "University page must retain readable editorial heading scale")
          assert.equal(hero.columns.trim().split(/\s+/).length, viewport.width > 850 ? 2 : 1, "University hero must adapt to the viewport")
        }
        await screenshot(route.slice(1).replace(/[^a-z0-9-]/g, "-") || "home")
      })
    }
    for (const route of ["/login", "/signup", "/reset-password"]) {
      await step("Account entry shares the approved brand: " + route, async () => {
        await page.goto(origin + route, { waitUntil: "domcontentloaded" })
        await page.locator(".entry h1").waitFor({ state: "visible" })
        const brand = await page.locator(".entry").evaluate(el => ({ background: getComputedStyle(el).backgroundColor, image: el.querySelector(".entry-mark img")?.getAttribute("src"), frame: getComputedStyle(el.querySelector(".entry-frame")).backgroundColor }))
        assert.equal(brand.background,"rgb(247, 248, 252)")
        assert.equal(brand.frame,"rgb(255, 255, 255)")
        assert.equal(brand.image,"/skylent-purple-mark.svg")
        if (route === "/signup") {
          const consent = await page.locator(".entry-form .tc__row").evaluate(row => {
            const box = row.querySelector("input").getBoundingClientRect()
            const text = row.querySelector(".tc__text").getBoundingClientRect()
            return box.right < text.left && text.right <= innerWidth && row.scrollWidth <= row.clientWidth
          })
          assert(consent, "Signup terms and checkbox must both fit the row")
        }
        await screenshot(route.slice(1))
      })
    }
    await step("Checkout empty state retains the shared canvas", async () => {
      await page.goto(origin + "/checkout", { waitUntil: "domcontentloaded" })
      await page.locator(".checkout-brand-status h1").waitFor({ state: "visible" })
      const wash = await page.locator(".checkout-brand-status").evaluate(el => getComputedStyle(el).getPropertyValue("--sk-public-wash").trim())
      assert.equal(wash.toUpperCase(),"#F7F8FC")
      await screenshot("checkout-empty")
    })
    await step("Course and checkout recover from an unavailable fee without payment writes", async () => {
      const course=fixture.courses.data[0]
      course.enrollable=true
      const unavailable={slug:course.slug,status:503,body:{error:"Synthetic offer service unavailable"}}
      const available={slug:course.slug,status:200,body:{data:{title:course.title,price:1499,tier:"certificate"}}}
      fixture.offerResponse=unavailable
      await page.goto(origin+"/course/"+course.slug,{waitUntil:"domcontentloaded"})
      const detail=page.locator(".pld-hero")
      const retry=detail.getByRole("button",{name:"Check fee again",exact:true})
      await retry.waitFor({state:"visible"})
      assert.equal(await detail.getByRole("link",{name:/Enrol Now · ₹1,499/}).count(),0)
      fixture.offerResponse=available
      await retry.click()
      const enrol=detail.getByRole("link",{name:/Enrol Now · ₹1,499/})
      await enrol.waitFor({state:"visible"})
      assert.match(await detail.locator(".pld-price").textContent(),/1,499/)
      fixture.offerResponse=unavailable
      await enrol.click()
      const checkout=page.locator(".checkout-brand-status")
      await checkout.getByRole("heading",{name:"Checkout unavailable",exact:true}).waitFor({state:"visible"})
      fixture.offerResponse=available
      await checkout.getByRole("button",{name:"Check fee again",exact:true}).click()
      await page.getByRole("button",{name:"Sign in to continue",exact:true}).waitFor({state:"visible"})
      assert.equal(await checkout.count(),0)
      await screenshot("checkout-recovered")
    })
    await step("Local checker is explicit and invalidates stale results", async () => {
      await page.goto(origin + "/labs", { waitUntil: "domcontentloaded" })
      const checker = page.locator(".track-interactive-sandbox").first()
      await checker.waitFor({ state: "visible" })
      const input = checker.locator("textarea")
      await checker.getByRole("button", { name: "Run Verification Check" }).click()
      await checker.getByText("Local checks passed", { exact: true }).waitFor({ state: "visible" })
      await input.fill("SELECT 1")
      assert.equal(await checker.getByText("Local checks passed", { exact: true }).count(), 0)
      await checker.getByRole("button", { name: "Run Verification Check" }).click()
      await checker.getByText("Needs attention", { exact: true }).waitFor({ state: "visible" })
      await checker.getByRole("link", { name: /Open real SQL runner/ }).waitFor({ state: "visible" })
      await screenshot("local-checker-invalid")
    })
    await step("SkyLab track is shareable and changing tracks clears stale checks", async () => {
      await page.goto(origin + "/labs?track=product-management", { waitUntil: "domcontentloaded" })
      const tracks = page.getByRole("group", { name: "Select track sandbox" })
      const product = tracks.getByRole("button", { name: "Operations Inbox PRD Studio", exact: true })
      await product.and(tracks.locator('[aria-pressed="true"]')).waitFor({ state: "visible" })
      assert.equal(await product.getAttribute("aria-pressed"), "true", "Deep link selects Product Management")
      const checker = page.locator(".track-interactive-sandbox")
      await checker.getByRole("button", { name: "Run Verification Check" }).click()
      await checker.getByText("Local checks passed", { exact: true }).waitFor({ state: "visible" })
      const python = tracks.getByRole("button", { name: "Python Pipeline Sandbox", exact: true })
      await python.click()
      await page.waitForURL(url => url.searchParams.get("track") === "python-programming")
      // Browser history can update before React commits the new route.
      // Wait for the actual selected control, not just its presence or URL.
      await python.and(tracks.locator('[aria-pressed="true"]')).waitFor({ state: "visible" })
      assert.equal(await python.getAttribute("aria-pressed"), "true", "Track switch selects Python")
      assert.equal(await product.getAttribute("aria-pressed"), "false", "Previous track is deselected")
      assert.equal(await checker.getByText("Local checks passed", { exact: true }).count(), 0, "Old result is cleared")
      await page.reload({ waitUntil: "domcontentloaded" })
      await python.and(tracks.locator('[aria-pressed="true"]')).waitFor({ state: "visible" })
      assert.equal(await python.getAttribute("aria-pressed"), "true", "Reload preserves Python selection")
      await page.goBack()
      await page.waitForURL(url => url.searchParams.get("track") === "product-management")
      await product.and(tracks.locator('[aria-pressed="true"]')).waitFor({ state: "visible" })
      assert.equal(await product.getAttribute("aria-pressed"), "true", "Back restores prior track")
      assert.equal(await checker.getByText("Local checks passed", { exact: true }).count(), 0, "Back does not resurrect stale results")
      await screenshot("skylab-track")
    })
    await step("Public Career Portfolio previews describe access honestly", async () => {
      await page.goto(origin + "/career-os/profile", { waitUntil: "domcontentloaded" })
      await page.getByText(/signed-in Career Portfolio requires a separate entitlement/).waitFor({ state: "visible" })
      assert.match(await page.locator(".cos-public-area").textContent(), /skill-gap analysis is in development/)
      await page.goto(origin + "/career-os/jobs", { waitUntil: "domcontentloaded" })
      await page.getByText(/Listings and placement are not guaranteed/).waitFor({ state: "visible" })
      await screenshot("career-preview")
    })
    await step("Stories use the same consent-gated published CMS content", async () => {
      const entries = fixture.site.data.content.testimonials.entries
      const approved = entries.filter(entry => entry.published && entry.consentConfirmed)
      await page.goto(origin + "/stories", { waitUntil: "domcontentloaded" })
      const stories = page.locator("#published-stories")
      await stories.waitFor({ state: "visible" })
      await page.waitForFunction(count => document.querySelectorAll("#published-stories article").length === count && !document.querySelector("#published-stories")?.textContent?.includes("Checking published stories"), approved.length)
      for (const entry of approved) assert((await stories.textContent()).includes(entry.name))
      fixture.site.data.content.testimonials.entries = []
      await page.reload({ waitUntil: "domcontentloaded" })
      await stories.getByText(/No approved learner stories have been published yet/).waitFor({ state: "visible" })
      assert.equal(await stories.locator("article").count(), 0)
      fixture.site.data.content.testimonials.entries = entries
      await screenshot("stories-empty")
    })
  })
}

async function runTealHomepage(viewport) {
  const fixture=createHomepageFixture()
  // All examples are synthetic read-only API responses, never production publications.
  const authoredExamples=[
    ["data-analytics","Data Analytics","Data","Inspect a teaching dataset with SQL and build a commercial recommendation.","data"],
    ["product-management","Product Management","Product","Frame a product problem, prioritise evidence and write a product case.","product"],
    ["python-programming","Python Programming","Programming","Explore Python validation, reliable ingestion and automation.","python"],
    ["data-science-ai","Data Science & AI","Data","Explore cohort validation and model evaluation.","science"],
    ["generative-ai","Generative AI & LLM Systems","AI","Explore retrieval, citations and model evaluation.","ai"],
    ["full-stack-web","Full Stack Web Engineering","Programming","Design a transactional web application and its interface.","web"],
  ]
  for(const [slug,title,category,description] of authoredExamples)fixture.courses.data.push({...fixture.courses.data[0],slug,title:"Example: "+title,category,description,authoredInApp:true,projectCount:1,enrollable:true})
  fixture.programs.data=[
    {slug:"data-analytics-pro",name:"Example: Data Analytics programme",category:"Data",desc:"An example of an authored programme with a linked public course.",enrollmentStatus:"OPEN",programType:"PROFESSIONAL",level:"Beginner",duration:"8 weeks",format:"Self-paced",moduleCount:4,projectCount:1,linkedCourseSlugs:["data-analytics"],pricing:[]},
    {slug:"browser-example-waitlist",name:"Example: Future certificate",category:"Finance",desc:"An example of a published listing that is not open.",enrollmentStatus:"WAITLIST",programType:"CERTIFICATE",level:"Beginner",duration:"4 weeks",format:"Self-paced",moduleCount:4,projectCount:0,linkedCourseSlugs:[],pricing:[]},
  ]
  const expectedTitles=[...fixture.courses.data.map(course=>course.title),...fixture.programs.data.map(programme=>programme.name)]
  await scenario(viewport,"teal-production-home",fixture,async ({page,step,screenshot})=>{
    await page.goto(origin+"/",{waitUntil:"domcontentloaded"})
    await page.locator(".slh-hero h1").waitFor({state:"visible"})
    await page.waitForFunction(n=>document.querySelectorAll("#programmes .slh-offer").length===n,expectedTitles.length)
    await page.locator("#degrees .slh-degree-feature").waitFor({state:"visible"})
    await page.waitForFunction(n=>document.querySelectorAll("#testimonials .slh-person").length===n,fixture.site.data.content.testimonials.entries.length)
    await step("Canonical root preserves founder-approved text-only hero and immediate film",async()=>{
      assert.equal(await page.locator(".slh-hero h1").textContent(),"Build skills.Put them to work.")
      assert.equal(await page.title(),"Skylent — Practical Tech, Data & AI Career Programmes")
      assert.equal(await page.locator(".slh").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(255, 255, 255)")
      assert.equal(await page.locator(".slh-hero .slh-btn").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(76, 29, 149)")
      assert.equal(await page.getByText("Homepage design preview · not the live website",{exact:true}).count(),0)
      assert.equal(await page.locator("#journey iframe").count(),0,"No unapproved YouTube source")
      assert.equal(await page.locator("#companies").count(),0,"No empty partnership claims")
      const ids=await page.locator(".slh main > section").evaluateAll(els=>els.map(el=>el.id))
      assert.deepEqual(ids.slice(0,9),["hero","journey","programmes","degrees","learning","skylab","skyai","mentors","career"])
      assert.equal(await page.locator("#hero img, #hero video, #hero iframe, #hero picture, #hero figure").count(),0,"Hero is text-only, with no photograph or video")
      assert.equal(await page.locator("#hero").evaluate(el=>getComputedStyle(el).textAlign),"center")
      assert.equal(await page.locator("#hero + #journey").count(),1,"Film must be immediately after the hero")
      assert.equal(await page.locator("#journey + #programmes").count(),1,"Programme discovery follows the film")
      assert.match(await page.locator("#hero .slh-secondary-link").getAttribute("href"),/#journey$/)
      const centered=await page.locator("#hero h1").evaluate(el=>{const rect=el.getBoundingClientRect();return Math.abs(rect.left+rect.width/2-document.documentElement.clientWidth/2)<2})
      assert(centered,"Headline must remain centred at every viewport")
      const headlineSize=await page.locator("#hero h1").evaluate(el=>parseFloat(getComputedStyle(el).fontSize))
      assert(headlineSize<=(viewport.width<=680?52:74)+0.1,"Headline stays within the compact typography scale")
      await screenshot("hero")
    })
    await step("Published catalogue facts and subject filtering",async()=>{
      const titles=await page.locator("#programmes .slh-offer h3").allTextContents()
      assert.deepEqual([...titles].sort(),[...expectedTitles].sort())
      assert.equal(titles[0],"Example: Data Analytics programme","An actually open flagship is presented first when there is no CMS order")
      const cards=page.locator("#programmes .slh-programme-card")
      assert.equal(await cards.count(),expectedTitles.length,"All published records remain browsable")
      assert.equal(await cards.locator("img").count(),0,"Decorative subject art replaces stock photography")
      assert.equal(await cards.locator(".slh-catalogue-art svg").count(),expectedTitles.length)
      for(const [slug,title,,,kind] of authoredExamples){const card=cards.filter({has:page.locator('a[href="/course/'+slug+'"]')});assert.equal(await card.locator("[data-artwork]").getAttribute("data-artwork"),kind,title+" artwork");assert.equal(await card.getByText("Example project",{exact:true}).count(),1)}
      const flagship=cards.filter({has:page.locator('a[href="/programmes/data-analytics-pro"]')})
      assert.equal(await flagship.getByText("Retail Sales Review",{exact:true}).count(),1)
      assert.equal(await flagship.getByText("Open for enrolment",{exact:true}).count(),1)
      assert.equal(await flagship.getAttribute("data-offering"),"programme")
      assert.equal(await flagship.locator("[data-art-variant]").getAttribute("data-art-variant"),"pathway")
      assert.match(await flagship.locator(".slh-compact-facts").textContent(),/4 modules/)
      const linkedCourse=cards.filter({has:page.locator('a[href="/course/data-analytics"]')})
      assert.equal(await linkedCourse.getAttribute("data-offering"),"course")
      assert.equal(await linkedCourse.locator("[data-art-variant]").getAttribute("data-art-variant"),"subject")
      assert.equal(await flagship.locator(".slh-catalogue-art").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(238, 230, 247)")
      assert.equal(await linkedCourse.locator(".slh-catalogue-art").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(243, 238, 249)")
      assert.equal(await flagship.locator(".slh-compact-action").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(247, 248, 252)","Use cool off-white for the catalogue action")
      const waitlist=cards.filter({has:page.locator('a[href="/programmes/browser-example-waitlist"]')})
      assert.equal(await waitlist.getByText("Admissions Open Soon",{exact:true}).count(),1)
      assert.equal(await waitlist.getByText("Open for enrolment",{exact:true}).count(),0)
      assert.equal(await cards.filter({has:page.locator('a[href="/course/data-analytics"]')}).getByText("Retail Sales Review",{exact:true}).count(),1)
      assert.equal(await cards.filter({hasText:"Example: Python Programming"}).getByText("Python Transaction Pipeline & Anomaly Audit",{exact:true}).count(),1)
      assert.equal(await cards.filter({hasText:fixture.courses.data[0].title}).getByText("Example project",{exact:true}).count(),0,"No authored project attached to unknown slug")
      assert.equal(await cards.filter({has:page.locator('a[href="/course/data-analytics"]')}).locator("[data-artwork]").getAttribute("data-artwork"),"data")
      assert.equal(await cards.filter({hasText:"Example: Python Programming"}).locator("[data-artwork]").getAttribute("data-artwork"),"python")
      assert.equal(await cards.filter({has:page.locator('a[href="/course/data-analytics"]')}).locator(".slh-compact-action").getAttribute("href"),"/course/data-analytics")
      assert.equal(await cards.filter({has:page.locator('a[href="/course/data-analytics"]')}).getByText("4 weeks · Self-paced · Beginner",{exact:true}).count(),1)
      const geometry=await cards.evaluateAll(elements=>elements.map(el=>({height:el.getBoundingClientRect().height,art:el.querySelector(".slh-catalogue-art").getBoundingClientRect().height})))
      const artLimit=viewport.width<=360?80:viewport.width<=680?88:96
      assert(geometry.every(item=>item.art<=artLimit+1),"Lavender artwork stays compact")
      if(viewport.width>=1280)assert(geometry.every(item=>item.height<=480),"Desktop cards must remain compact with published metadata")
      const filters=page.locator("#programmes .slh-filters")
      assert.equal(await filters.evaluate(el=>getComputedStyle(el).flexWrap),"nowrap","Filters stay on one horizontally scrollable row")
      assert.equal(await filters.locator('button[aria-pressed="true"]').evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(76, 29, 149)","Keep the purple filter button")
      await filters.getByRole("button",{name:fixture.courses.data[0].category,exact:true}).click()
      assert.equal(await page.locator("#programmes .slh-offer").count(),fixture.courses.data.filter(course=>course.category===fixture.courses.data[0].category).length)
      const single=filters.getByRole("button",{name:"Marketing",exact:true})
      await single.click()
      assert.equal(await page.locator("#programmes .slh-offer").count(),1)
      await page.waitForFunction(()=>!document.querySelector('#programmes .slh-rail-controls'))
      assert(await single.evaluate(el=>document.activeElement===el),"Filtering retains keyboard focus")
      await filters.getByRole("button",{name:"All programmes",exact:true}).click()
      assert.equal(await page.locator("#programmes .slh-offer").count(),expectedTitles.length)
      const rail=page.locator("#slh-programmes-track")
      const previous=page.getByRole("button",{name:"Previous programmes",exact:true})
      const next=page.getByRole("button",{name:"Next programmes",exact:true})
      await page.waitForFunction(()=>{const r=document.getElementById("slh-programmes-track");return !!r&&r.scrollWidth>r.clientWidth+2})
      await next.waitFor({state:"visible"})
      await next.scrollIntoViewIfNeeded()
      await page.waitForFunction(()=>document.querySelector('button[aria-label="Next programmes"]')?.disabled===false)
      assert(await previous.isDisabled(),"Previous is disabled at the first card")
      await next.click()
      await page.waitForFunction(()=>document.getElementById("slh-programmes-track")?.scrollLeft>2)
      await page.waitForFunction(()=>document.querySelector('button[aria-label="Previous programmes"]')?.disabled===false)
      await rail.focus()
      await page.keyboard.press("ArrowLeft")
      await page.waitForFunction(()=>document.getElementById("slh-programmes-track")?.scrollLeft<=2)
      await page.waitForFunction(()=>document.querySelector('button[aria-label="Previous programmes"]')?.disabled===true)
      assert.equal(await rail.evaluate(el=>getComputedStyle(el).scrollSnapType),"x mandatory")
      await page.emulateMedia({reducedMotion:"reduce"})
      await rail.focus()
      await page.keyboard.press("End")
      await page.waitForFunction(()=>{const el=document.querySelector("#slh-programmes-track");return el.scrollWidth-el.clientWidth-el.scrollLeft<=2})
      await page.waitForFunction(()=>document.querySelector('button[aria-label="Next programmes"]')?.disabled===true)
      assert.match(await page.locator("#programmes .slh-rail-count").textContent(),new RegExp("of "+expectedTitles.length+" programmes"))
      await page.keyboard.press("Home")
      await page.waitForFunction(()=>document.getElementById("slh-programmes-track")?.scrollLeft<=2)
      await page.waitForFunction(()=>document.querySelector('button[aria-label="Previous programmes"]')?.disabled===true)
      await page.emulateMedia({reducedMotion:"no-preference"})
      await rail.evaluate(el=>el.blur())
      const alignment=await page.evaluate(()=>["#programmes .slh-wrap","#degrees .slh-wrap","#hero .slh-wrap"].map(selector=>document.querySelector(selector).getBoundingClientRect().left))
      assert(alignment.every(left=>Math.abs(left-alignment[0])<2),"Both catalogue sections align to the locked homepage grid")
      if(viewport.width<=768){
        await page.evaluate(()=>{
          const rail=document.querySelector("#programmes .slh-catalogue-rail")
          const launcher=document.querySelector(".slh .sia-launcher")
          if(rail&&launcher)window.scrollBy({top:rail.getBoundingClientRect().top-launcher.getBoundingClientRect().top+24,behavior:"instant"})
        })
        await page.waitForFunction(()=>{
          const rail=document.querySelector("#programmes .slh-catalogue-rail")
          const launcher=document.querySelector(".slh .sia-launcher")
          if(!rail||!launcher)return false
          const r=rail.getBoundingClientRect(),a=launcher.getBoundingClientRect()
          return r.top<a.bottom&&r.bottom>a.top&&r.left<a.right&&r.right>a.left&&getComputedStyle(launcher).visibility==="hidden"
        })
      }
      await page.locator("#programmes").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}))
      await screenshot("programmes")
      await page.locator("#degrees").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}))
      await screenshot("degree-pathways")
    })
    await step("Degree pathways are honest and published degrees use the same rail",async()=>{
      const empty=page.locator("#degrees .slh-degree-empty")
      await empty.waitFor({state:"visible"})
      assert.equal(await empty.locator(".slh-offer").count(),2)
      assert.match(await empty.textContent(),/No individual degree listing is confirmed/)
      assert.equal(await empty.getByText("In development",{exact:true}).count(),2)
      assert.equal(await empty.locator(".slh-academic-pathway").count(),2)
      assert.equal(await empty.locator("img").count(),0)
      assert.equal(await empty.getByRole("link",{name:/Explore UG pathways/}).getAttribute("href"),"/education?level=ug")
      assert.equal(await empty.getByRole("link",{name:/Explore PG pathways/}).getAttribute("href"),"/education?level=pg")
      if(viewport.width>680){await page.waitForFunction(()=>!document.querySelector("#degrees .slh-rail-controls"));assert.equal(await empty.locator(".slh-rail-progress").count(),0,"No redundant controls when both pathways fit")}
      else {await page.waitForFunction(()=>document.querySelector('button[aria-label="Next degree pathways"]')?.disabled===false);assert.equal(await empty.locator(".slh-pathway-art:visible").count(),0,"Narrow cards give academic text the full width")}
      if(viewport.width<=768){const homeNav=page.locator('.skylent-mobile-tabbar[data-brand="homepage-preview"] .is-active');await homeNav.waitFor({state:"visible"});assert.equal(await homeNav.evaluate(el=>getComputedStyle(el).color),"rgb(76, 29, 149)");assert.equal(await homeNav.evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(247, 248, 252)")}
      assert(await page.locator("#degrees .slh-academic-pathway").evaluateAll(cards=>cards.every(card=>card.scrollWidth<=card.clientWidth+1)),"Degree discovery cards have no clipped text")
      assert(await empty.locator("h3").evaluateAll(headings=>headings.every(el=>{const node=el.firstChild;if(!node||!node.textContent)return false;const range=document.createRange();range.setStart(node,0);range.setEnd(node,node.textContent.split(" ")[0].length);return range.getClientRects().length===1})),"Undergraduate and postgraduate words must not break mid-word")
      if(viewport.width<=1000)assert.equal(await empty.locator(".slh-pathway-art:visible").count(),0,"Tablet and mobile prioritise academic text over decoration")
      if(viewport.width===1366||viewport.width===390){
        const rows=Array.from({length:4},(_,i)=>({
          slug:"browser-example-degree-"+i,title:"Example degree "+(i+1),discipline:"Business",
          level:i%2===0?"UNDERGRADUATE":"POSTGRADUATE",deliveryMode:"ONLINE",status:"PUBLISHED",sample:false,
          description:"Synthetic degree for browser verification.",duration:"Example duration",eligibility:i===0?"Example eligibility":undefined,intake:i===0?"Example intake":undefined,
          institution:i===0?{name:"Example confirmed institution",awardingBody:"Example awarding body",verified:true}:{name:"Unverified example institution",verified:false},curriculum:{schemaVersion:1,stages:[],content:{}}
        }))
        fixture.degrees.data=[...rows,{...rows[0],slug:"browser-example-sample",title:"Hidden sample degree",sample:true},{...rows[0],slug:"browser-example-draft",title:"Hidden draft degree",status:"DRAFT"}]
        await page.reload({waitUntil:"domcontentloaded"})
        const rail=page.locator("#slh-degrees-track")
        await rail.waitFor({state:"visible"})
        assert.equal(await rail.locator(".slh-offer").count(),4)
        assert.equal(await rail.locator(".slh-academic-card").count(),4)
        assert.equal(await rail.getByText("Example awarding body",{exact:true}).count(),1)
        assert.equal(await rail.locator(".slh-academic-identity").first().evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(242, 237, 248)")
        assert.equal(await rail.locator(".slh-compact-action").first().evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(247, 248, 252)")
        assert.equal(await rail.getByText("Example confirmed institution",{exact:true}).count(),1)
        assert.equal(await rail.getByText("Example eligibility",{exact:true}).count(),1)
        assert.equal(await rail.getByText("Example intake",{exact:true}).count(),1)
        assert.equal(await rail.getByText("Unverified example institution",{exact:true}).count(),0)
        assert.equal(await rail.getByText("Institution details unconfirmed",{exact:true}).count(),3)
        assert.equal(await rail.locator("img").count(),0,"No generic campus image presented as institution identity")
        assert.equal(await rail.locator(".slh-compact-action").first().getAttribute("href"),"/education/online/browser-example-degree-0")
        await page.locator("#degrees").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}))
        await screenshot("degree-rail-first")
        assert.equal(await page.getByText("Hidden sample degree",{exact:true}).count(),0)
        assert.equal(await page.getByText("Hidden draft degree",{exact:true}).count(),0)
        const next=page.getByRole("button",{name:"Next degree listings",exact:true})
        await page.waitForFunction(()=>document.querySelector('button[aria-label="Next degree listings"]')?.disabled===false)
        await next.click()
        await page.waitForFunction(()=>document.getElementById("slh-degrees-track")?.scrollLeft>2)
        await page.waitForFunction(()=>document.querySelector('button[aria-label="Previous degree listings"]')?.disabled===false)
        await screenshot("degree-rail")
        fixture.degrees.data=[]
        await page.reload({waitUntil:"domcontentloaded"})
        await empty.waitFor({state:"visible"})
      }
    })
    await step("Learning sample and SkyAI controls",async()=>{
      await page.locator(".slh-demo-tabs").getByRole("button",{name:/Build/}).click()
      assert.equal(await page.locator(".slh-demo-result .slh-chart").count(),1)
      await page.locator("#skyai").getByRole("button",{name:"Show a hint",exact:true}).click()
      assert.equal(await page.locator("#skyai").getByRole("button",{name:"Hide hint",exact:true}).getAttribute("aria-expanded"),"true")
      await page.locator("#faq details summary").first().click()
      assert.equal(await page.locator("#faq details").first().getAttribute("open"),"")
    })
    await step("Responsive navigation and no horizontal overflow",async()=>{
      if(viewport.width<=780){
        await page.locator(".slh-menu").click()
        assert.equal(await page.locator(".slh-menu").getAttribute("aria-expanded"),"true")
        const signIn=page.locator(".slh-links").getByRole("link",{name:"Sign in",exact:true});assert(await signIn.isVisible(),"Mobile menu must provide sign in");assert.equal(await signIn.getAttribute("href"),"/login")
        await page.keyboard.press("Escape")
        assert.equal(await page.locator(".slh-menu").getAttribute("aria-expanded"),"false")
        assert(await page.locator(".slh-menu").evaluate(el=>document.activeElement===el),"Escape restores menu focus")
      }
      const g=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}))
      assert(g.scroll<=g.width+1,"Teal homepage must not overflow: "+JSON.stringify(g))
    })
    await step("Legacy overview link reaches the new film",async()=>{
      await page.goto(origin+"/?public=1#platform-overview",{waitUntil:"domcontentloaded"})
      await page.locator(".slh-hero h1").waitFor({state:"visible"})
      await page.waitForFunction(()=>{const film=document.getElementById("journey"),header=document.querySelector(".slh-header");return !!film&&!!header&&Math.abs(film.getBoundingClientRect().top-header.getBoundingClientRect().bottom-10)<5})
      assert.equal(new URL(page.url()).searchParams.get("public"),"1")
      await screenshot("journey-anchor")
    })
  })
}
async function runTealVisibility(){
  const fixture=createHomepageFixture({testimonialCount:0})
  fixture.site.data.content.sections.skyai.visible=false
  fixture.site.data.content.sections.degrees.visible=false
  await scenario(viewports[0],"teal-visibility",fixture,async ({page,step,screenshot})=>{
    await page.goto(origin+"/",{waitUntil:"domcontentloaded"})
    await page.waitForFunction(n=>document.querySelectorAll("#programmes .slh-offer").length===n,fixture.courses.data.length)
    await step("Hidden CMS sections and empty trust data stay hidden",async()=>{
      for(const id of ["skyai","degrees","testimonials","companies"])assert.equal(await page.locator("#"+id).count(),0)
      assert.equal(await page.locator(".slh-links").getByRole("link",{name:"Degrees",exact:true,includeHidden:true}).count(),0)
      assert.equal(await page.locator('.slh-links a[href^="/education"]').count(),0)
      assert.equal(await page.locator(".slh-links").getByRole("link",{name:"SkyAI",exact:true}).count(),0)
      await screenshot("visibility")
    })
  })
}

async function checkEnrolmentRequest(page) {
  const trigger = page.locator("button[data-track-enrol]:visible").first()
  assert.match(await trigger.innerText(), /Enquire Now|Request a batch|Request access|Get access updates|Get batch updates/i)
  await trigger.click()
  const dialog = page.locator("dialog.portal-dialog[open]")
  const form = dialog.getByRole("form", { name: "Enrolment request" })
  const checkbox = form.getByRole("checkbox")
  const submit = form.getByRole("button", { name: "Send enrolment request" })
  await checkbox.waitFor()
  assert(await page.locator(".team-float").isHidden(), "Keep the helper out of the waitlist")
  assert.equal(await dialog.locator("form").count(),1)
  assert.equal(await dialog.locator(".visitor-callback").count(),0)
  assert.equal(await dialog.locator('a[href*="wa.me"]').count(),1)
  assert.match(await dialog.innerText(),/₹[0-9]/)
  const reply=form.getByLabel("Preferred reply")
  await reply.selectOption("call")
  assert(await form.locator('input[type=tel]').evaluate(el=>el.required&&!el.checkValidity()))
  await reply.selectOption("email")
  assert.equal(await form.locator('input[type=tel]').count(),0)
  assert.match(await form.innerText(),/This request is free. We’ll contact you about batch availability.|Access request only. No payment or reservation./)
  assert.doesNotMatch(await dialog.innerText(),/waitlist/i)
  const frame = await dialog.boundingBox()
  const close = await dialog.locator('button[aria-label=Close]:has(svg)').boundingBox()
  const button = await submit.boundingBox()
  assert(close.y >= frame.y && close.y-frame.y <= 34 && Math.abs(frame.x+frame.width-close.x-close.width)<=34)
  assert(button.y>=frame.y && button.y+button.height<=Math.min(frame.y+frame.height,page.viewportSize().height))
  const sizes = await dialog.evaluate(el => {
    const row = el.querySelector(".tc__row")
    const box = row.querySelector(".tc__box").getBoundingClientRect()
    const text = row.querySelector(".tc__text")
    const label = text.getBoundingClientRect()
    return {
      dialogWidth: el.clientWidth, scrollWidth: el.scrollWidth, scrollTop: el.scrollTop,
      boxWidth: box.width, boxHeight: box.height, labelWidth: label.width,
      lines: Math.round(label.height / parseFloat(getComputedStyle(text).lineHeight)),
      fits: row.scrollWidth <= row.clientWidth && box.right < label.left &&
        label.right <= row.getBoundingClientRect().right + 1 && text.scrollWidth <= text.clientWidth,
    }
  })
  assert(sizes.scrollWidth <= sizes.dialogWidth, "Enquiry dialog must not scroll horizontally")
  assert.deepEqual([sizes.boxWidth, sizes.boxHeight], [18, 18])
  assert(sizes.fits && sizes.labelWidth >= 180 && sizes.lines <= 3, "Consent must remain readable: " + JSON.stringify(sizes))
  assert.equal(await form.locator(".tc__text").textContent(), "I agree to the Terms & Conditions and Privacy Policy before sending your request.")
  for (const [name, href] of [["Terms & Conditions", "/terms"], ["Privacy Policy", "/privacy"]]) {
    const link = form.getByRole("link", { name, exact: true })
    assert.equal(await link.getAttribute("href"), href)
    assert.equal(await link.getAttribute("target"), "_blank")
    await link.click({ trial: true })
  }
  assert(await submit.isDisabled())
  await checkbox.check()
  assert(await submit.isEnabled())
  await submit.click({ trial: true }) // Check reachability without submitting the form.
  await checkbox.uncheck()
  assert(await submit.isDisabled())
  await dialog.getByRole("button", { name: "Close", exact: true }).click()
  await dialog.waitFor({ state: "detached" })
  return sizes
}

async function runFoundingLaunch(viewport) {
  const fixture=createHomepageFixture({testimonialCount:0})
  fixture.foundingLeadResponse={status:200,body:{data:{id:"fixture-college-001"}}}
  fixture.guestOrders=[]
  fixture.programmesV2=initialProgrammes()
  await scenario(viewport,"founding-launch",fixture,async({page,item,step,screenshot})=>{
    const go=async(path)=>{await page.goto(origin+path,{waitUntil:"domcontentloaded"});await page.locator(".fl h1").waitFor();await settle(page)}
    const noOverflow=async()=>{const g=await geometry(page);assert(g.scrollWidth<=g.clientWidth+1,"Founding page horizontal overflow: "+g.scrollWidth+" / "+g.clientWidth)}
    if(subjectsOnly){
      const grid=page.getByRole("group",{name:"Choose a subject"})
      const select=async name=>{
        await grid.getByRole("button",{name}).click()
        await page.locator("#modules:focus").waitFor()
        await settle(page)
        const top=await page.locator("#modules").evaluate(el=>el.getBoundingClientRect().top)
        assert(top>=60 && top<150,"The selected subject should clear the header: "+top)
      }
      await step("A neutral accessible hero, published subjects, separate workshop and campus routes",async()=>{
        await go("/")
        await grid.waitFor()
        assert.equal(await page.locator("#hero h1").textContent(),"Let your work introduce you.")
        assert.equal(await page.locator("#hero .portal-actions a").getAttribute("href"),"/programmes")
        assert.doesNotMatch(await page.locator("#hero").innerText(),/workshop|SQL|management|₹|checkout/i)
        assert.equal(await page.locator("#hero img").evaluate(async img=>{await img.decode();return img.naturalWidth}),1024)
        await checkPaperSurface(page.locator("#hero"), "h1, h1 em, p, .portal-button, .hero-guide")
        assert.equal(await page.locator("#hero h1 em").evaluate(el=>getComputedStyle(el).color),"rgb(76, 29, 149)")
        assert.equal(await grid.locator("button").count(),4)
        assert.equal(await grid.locator('[aria-pressed="true"]').count(),0)
        assert.equal(await page.locator("#programmes .pc-card").count(),4)
        assert.equal(await page.locator('#programmes [href*="checkout"], #programmes #offer-weekend-workshop').count(),0)
        await noOverflow()
        await screenshot("hero")
        await grid.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}))
        await screenshot("subjects")
        await page.locator("#programmes").evaluate(el=>el.scrollIntoView({behavior:"instant"}))
        await screenshot("programmes")
      })
      await step("Guided matching survives unavailable AI, never invents an offer and returns focus",async()=>{
        await go("/")
        const trigger=page.getByRole("button",{name:/Help me choose/})
        await trigger.focus()
        await page.keyboard.press("Enter")
        const dialog=page.getByRole("dialog",{name:"Find your direction"})
        await dialog.getByText(/SkyAI chat is unavailable/).waitFor()
        await dialog.getByRole("button",{name:"Decide what to build"}).click()
        await dialog.getByRole("combobox").selectOption("Self-paced")
        assert.match(await dialog.innerText(),/No self-paced options listed for Product/)
        assert.equal(await dialog.locator(".finder-results a").count(),0)
        await dialog.getByRole("combobox").selectOption("Live online")
        assert.equal(await dialog.locator(".finder-results a").first().getAttribute("href"),"/programmes/product-management-foundations")
        await screenshot("finder")
        await page.keyboard.press("Escape")
        await dialog.waitFor({state:"detached"})
        assert(await trigger.evaluate(el=>el===document.activeElement))
        await page.getByRole("button",{name:/not sure yet/}).click()
        await dialog.getByRole("button",{name:"Build a working app"}).click()
        await dialog.getByRole("button",{name:/Preview Full Stack/}).click()
        await page.locator("#modules:focus").waitFor()
        await page.getByText("Inspect the API response").click()
        assert.match(await page.locator("#module-preview").innerText(),/TX-042/)
        assert.equal(await page.locator("#programmes .pc-card").count(),1)
        assert.equal(await page.locator(".all-programmes").getAttribute("href"),"/programmes?category=Full+Stack")
        await noOverflow()
        await screenshot("code")
      })
      await step("SkyAI respects user input, ignores generated destinations and recovers from an error",async()=>{
        const status="**/api/v1/reva/status", chat="**/api/v1/reva/chat"
        const messages=[]
        await page.route(status,route=>route.fulfill({json:{data:{available:true}}}))
        await page.route(chat,route=>{
          messages.push(route.request().postDataJSON().messages)
          return messages.length===2 ? route.fulfill({status:503,json:{error:"Offline"}})
            : route.fulfill({json:{data:{answer:"Compare the projects. [[go:/programmes/unpublished]]"}}})
        })
        try {
          await go("/")
          await page.locator(".hero-guide").click()
          const dialog=page.getByRole("dialog")
          const question=dialog.getByRole("textbox")
          await question.fill("What can I build?")
          await question.press("Enter")
          await dialog.getByRole("log").getByText(/Compare the projects/).waitFor()
          assert.equal(await dialog.locator('a[href*="unpublished"]').count(),0)
          assert.equal(messages.length,1)
          await question.fill("Can I study online?")
          await question.press("Enter")
          await dialog.getByRole("alert").waitFor()
          assert.equal(await question.inputValue(),"Can I study online?")
          assert.deepEqual(messages[1].map(m=>m.role),["user","assistant","user"])
          await question.press("Enter")
          await dialog.getByRole("log").getByText(/Compare the projects/).nth(1).waitFor()
          await noOverflow()
          await dialog.getByRole("button",{name:"Close"}).click()
        } finally {
          await page.unroute(status)
          await page.unroute(chat)
        }
      })
      await step("Each selection links its project, curriculum, examples, feedback and catalogue",async()=>{
        await go("/")
        await select(/Data & AI/)
        const checkExample = () => checkPaperSurface(page.locator("#modules .practice-case"),
          "h3, p, .case-kicker, th, td, button, figcaption span, summary, details[open] > div")
        const courses=page.locator("#modules select")
        await courses.selectOption("analytics-sql")
        await page.getByRole("button",{name:"Exclude returned units"}).click()
        assert.match(await page.locator("#modules").innerText(),/West leads with 78/)
        await checkExample()
        await screenshot("data")
        await courses.selectOption("analytics-generative-ai")
        await page.getByText("View source data",{exact:true}).click()
        assert.match(await page.locator("#modules").innerText(),/₹7,14,000/)
        await checkExample()
        await noOverflow()
        await select(/Product/)
        await page.getByText("View acceptance criteria",{exact:true}).click()
        assert.match(await page.locator("#modules").innerText(),/Block handover/)
        await checkExample()
        assert.equal(await page.locator("#programmes [data-programme]").getAttribute("data-programme"),"product-management-foundations")
        await noOverflow()
        await screenshot("product")
        await page.getByRole("tab",{name:"After feedback"}).click()
        assert.match(await page.locator("#skylab").innerText(),/missing owner/)
        await checkProjectReview(page)
        await page.locator(".all-programmes").click()
        await page.locator(".pc-filters").waitFor()
        assert.equal(await page.getByLabel("Category",{exact:true}).inputValue(),"Product")
        assert.equal(await page.locator(".pc-card").count(),1)
        await page.goBack()
        await page.locator("#modules .practice-case").waitFor()
        assert.match(await page.locator("#modules").innerText(),/Harbor Desk/)
      })
      await step("A newly published field works without new code. Empty and offline states recover",async()=>{
        const original=fixture.programmesV2
        const row={...original[1],id:"new-design",slug:"design-trial",category:"Design",title:"Interface design",status:"published",
          tools_stack:["Figma"],checkout_kind:null,checkout_slug:null,
          capstone_project:{...original[1].capstone_project,title:"Design a checkout"},
          curriculum_modules:[{...original[1].curriculum_modules[0],deliverable:"Export a wireframe"}]}
        fixture.programmesV2=[row,{...row,id:"draft",slug:"draft",category:"Hidden",status:"draft"},original.find(p=>p.type==="campus_bootcamp")]
        try{
          await go("/")
          await select(/Design/)
          assert.equal(await grid.locator("button").count(),1)
          await page.getByText("Explore the first task").click()
          assert.match(await page.locator("#modules").innerText(),/Export a wireframe/)
          assert.equal(await page.locator(".all-programmes").getAttribute("href"),"/programmes?category=Design")
          assert.equal(await page.locator("#programmes .pc-card").count(),1)
          await noOverflow()
          fixture.programmesV2=[]
          await go("/")
          await page.getByText(/No subjects are listed/).waitFor()
          assert.equal(await page.locator(".pc-card,.subject-grid,.skill-strip").count(),0)
          fixture.catalogueUnavailable=true
          await go("/")
          const retry=page.locator("#how-it-works").getByRole("button",{name:"Try again"})
          await retry.waitFor()
          fixture.catalogueUnavailable=false
          fixture.programmesV2=original
          await retry.click()
          await grid.waitFor()
          assert.equal(await grid.locator("button").count(),4)
        }finally{fixture.catalogueUnavailable=false;fixture.programmesV2=original}
      })
      await step("PM and APM find both formats, and an unrelated self-paced course can rank first",async()=>{
        const template=fixture.programmesV2[1]
        fixture.programmesV2.push(...["web-tools","product-management"].map(slug=>({
          ...template,id:slug,slug,category:slug==="web-tools"?"Full Stack":"Business",title:slug==="web-tools"?"Web tools":"Product Management",
          course:{mode:"Self-paced"},checkout_kind:"course",checkout_slug:slug,fee_inr:6999
        })))
        await go("/programmes")
        await page.locator("#offer-web-tools").waitFor()
        assert.equal(await page.locator(".pc-card").first().getAttribute("id"),"offer-web-tools")
        for(const search of ["PM","apm","Product Management"]){
          await page.getByRole("searchbox").fill(search)
          await page.getByText("2 published programmes",{exact:true}).waitFor()
          assert.deepEqual(await page.locator(".pc-card").evaluateAll(cards=>cards.map(c=>c.id)),["offer-product-management","offer-product-management-foundations"])
        }
        await noOverflow()
      })
      return
    }
    if(polishOnly){
      const FORBIDDEN=/coming soon|\bdraft\b|\bpartial\b|in development|no live openings|not available yet/i
      const consoleErrors=[]
      page.on("console",m=>{if(m.type()==="error"&&!/Failed to load resource/.test(m.text()))consoleErrors.push(m.text())})
      page.on("pageerror",e=>consoleErrors.push(e.message))
      const template=fixture.programmesV2.find(row=>row.slug==="analytics-sql")
      // Course Builder rows arrive with no image, FAQs, tools, roles, featured flag or order.
      const generated={...template,hero_image_url:"",faqs:[],tools_stack:[],target_roles:[],is_featured:false,display_order:1000,tuition_slot:null,revision:1}
      fixture.programmesV2.push(
        {...generated,id:"product-management",slug:"product-management",title:"Product Management",category:"Business",fee_inr:6999,course:{mode:"Self-paced",level:"Intermediate",hasLab:false,graded:false,forWhom:["Final-year students and graduates targeting APM or Product Analyst roles"]},checkout_kind:"course",checkout_slug:"product-management"},
        {...generated,id:"data-analytics",slug:"data-analytics",title:"Data Analytics",category:"Data",fee_inr:4999,course:{mode:"Self-paced",level:"Beginner",hasLab:false,graded:false},checkout_kind:null,checkout_slug:null},
      )
      fixture.careerQuotes={"product-management":{title:"Product Management",price:6999,tier:"certificate"}}
      const imagesLoaded=async selector=>{
        const result=await page.locator(selector).evaluateAll(async images=>Promise.all(images.map(async img=>{img.loading="eager";try{await img.decode()}catch{}return {src:img.getAttribute("src")||"",ok:img.complete&&img.naturalWidth>0}})))
        assert(result.length>0,selector+" has no images")
        for(const image of result)assert(image.src.trim()&&image.ok,selector+" empty or broken image: "+JSON.stringify(image))
        return result.length
      }
      await step("/programmes: every card has a loaded cover, including generated courses",async()=>{
        await go("/programmes")
        await page.locator("#offer-product-management").waitFor()
        await settle(page)
        assert.equal(await page.locator(".pc-card").first().getAttribute("id"),"offer-product-management")
        await imagesLoaded(".pc-card img.site-photo")
        for(const slug of ["product-management","data-analytics"])assert.equal(await page.locator("#offer-"+slug+" img.site-photo").count(),1)
        assert(await page.locator(".pc-card").evaluateAll(cards=>cards.every(card=>
          card.querySelectorAll(".pc-skills li").length<=2 && card.querySelectorAll("footer :is(a,button)").length===1
          && card.querySelector("h3 a")?.getAttribute("href")==="/programmes/"+card.querySelector("[data-programme]").dataset.programme)))
        const reservation=page.locator("#offer-analytics-sql").getByRole("button",{name:/^Get batch updates/})
        await reservation.click()
        const form=page.getByRole("dialog").getByRole("form",{name:"Enrolment request"})
        assert.equal(await form.locator('[name="interest"]').inputValue(),programmeTitle(template))
        assert.equal(await form.locator('[name="programmeSlug"]').inputValue(),template.slug)
        await page.keyboard.press("Escape")
        await page.locator("#offer-analytics-sql .pc-primary:focus").waitFor()
        await noOverflow()
        await screenshot("programmes")
      })
      await step("/programmes/product-management: cover, grounded metadata, four FAQs and the sign-in gate",async()=>{
        await page.goto(origin+"/programmes/product-management",{waitUntil:"domcontentloaded"})
        await page.locator(".cd-subnav").waitFor()
        await settle(page)
        await imagesLoaded(".course-overview .portal-split img.site-photo")
        assert.equal(await page.locator(".pc-detail .practice-case h2").innerText(),"Harbor Desk")
        assert.equal((await page.locator("h1").innerText()).replace(/\s+/g," "),"Product Management · Self-Paced")
        assert.match(await page.locator("#overview").innerText(),/Roles to explore · Associate Product Manager · Product Analyst/)
        assert.deepEqual(await page.locator(".pc-detail .studio-tools span").allTextContents(),["Research note","Priority memo","Product specification"])
        const faqs=page.locator(".pc-faq details")
        assert.deepEqual(await faqs.locator("summary").allTextContents(),["How does this course work?","How do I get access after paying?","What is the refund policy?","Is the certificate a job guarantee?"])
        const faqCopy=await page.locator(".pc-faq").textContent()
        assert.match(faqCopy,/within 7 calendar days of purchase/)
        assert.match(faqCopy,/not project evidence, and not a job guarantee/)
        assert.doesNotMatch(faqCopy+await page.locator("main").innerText(),FORBIDDEN)
        assert.doesNotMatch(faqCopy,/placement|guaranteed job|100%/i)
        const pay=page.locator(".pc-detail a[data-track-enrol]").first()
        assert.equal(await pay.getAttribute("href"),"/checkout?kind=course&slug=product-management")
        assert.match(await page.locator(".cd-badges").innerText(),/Open for enrolment[\s\S]*₹6,999/)
        await noOverflow()
        await screenshot("product-management")
        await pay.click()
        await page.getByRole("button",{name:"Sign in to continue"}).waitFor()
        assert.equal(await page.locator(".order-main .programme-fee").innerText(),"₹6,999")
      })
      await step("Cross-sell puts the featured paid course first",async()=>{
        await page.goto(origin+"/programmes/analytics-sql",{waitUntil:"domcontentloaded"})
        await page.locator("#more").waitFor()
        assert.match(await page.locator("#more .cd-more-feature h3").innerText(),/Product Management/)
      })
      await step("Homepage: loads cleanly and stays discipline-neutral",async()=>{
        await go("/")
        assert.equal(await page.locator("#hero h1").textContent(),"Let your work introduce you.")
        await noOverflow()
        await go("/?pathway=2")
        await page.locator("#programmes .pathway-outcomes").waitFor()
        // The CMS tools chips may still name GitHub as a real tool; the outcome copy must not.
        const outcomes=await page.locator("#programmes .programme-outcomes").innerText()
        assert.match(outcomes,/Present your capstone and explain key decisions/i)
        assert.doesNotMatch(outcomes,/GitHub|senior engineer|pull request/i)
        await screenshot("homepage")
      })
      await step("Public copy on programme and campus pages is discipline-neutral",async()=>{
        await page.goto(origin+"/programmes/builder-sprint",{waitUntil:"domcontentloaded"})
        await page.locator("main h1").first().waitFor()
        await settle(page)
        for (const tag of ["meta[name=description]", 'meta[property="og:description"]']) {
          const copy = await page.locator(tag).getAttribute("content")
          assert.doesNotMatch(copy, /senior engineer|pull request/i)
        }
        assert.match(await page.locator("main").innerText(),/Shareable project portfolio/)
        assert.doesNotMatch(await page.locator("main").innerText(),/GitHub PR portfolio|Code review/)
        for(const path of ["/colleges","/colleges/bootcamps","/colleges/tpo-report","/colleges/rollout"]){
          await page.goto(origin+path,{waitUntil:"domcontentloaded"})
          await page.locator("main h1").first().waitFor()
          await settle(page)
          assert.doesNotMatch(await page.locator("main").innerText(),/Repository URL|Reviewed pull request|GitHub portfolio links per student|Live GitHub repository/i,path)
        }
      })
      await step("Oversized JPEGs are optimised: under 150 KB, progressive, still 16:9",async()=>{
        for(const file of ["campus-innovation-hall","hero-studio"]){
          const response=await page.request.get(origin+"/images/"+file+".jpg")
          assert.equal(response.status(),200)
          const body=await response.body()
          assert(body.length<150000,file+" is "+body.length+" bytes")
          // A progressive JPEG contains an SOF2 marker (0xFFC2).
          assert(body.includes(Buffer.from([0xff,0xc2])),file+" is not progressive")
          const size=await page.evaluate(async url=>{const img=new Image();img.src=url;await img.decode();return [img.naturalWidth,img.naturalHeight]},"/images/"+file+".jpg")
          assert.deepEqual(size,file==="hero-studio"?[1088,612]:[960,540])
          const webp="/images/"+file+".webp"
          const variant=await page.request.get(origin+webp)
          assert.equal(variant.status(),200)
          assert((await variant.body()).length<130000,file+" WebP budget")
          assert.deepEqual(await page.evaluate(async url=>{const img=new Image();img.src=url;await img.decode();return [img.naturalWidth,img.naturalHeight]},webp),[1600,900])
        }
      })
      await step("No console or page errors across the checked pages",async()=>{assert.deepEqual(consoleErrors,[])})
      return
    }
    if(detailOnly){
      const FORBIDDEN=/coming soon|\bdraft\b|\bpartial\b|in development|no live openings|not available yet/i
      const consoleErrors=[]
      page.on("console",m=>{if(m.type()==="error"&&!/Failed to load resource/.test(m.text()))consoleErrors.push(m.text())})
      page.on("pageerror",e=>consoleErrors.push(e.message))
      const template=fixture.programmesV2.find(row=>row.slug==="analytics-sql")
      const selfModules=template.curriculum_modules
      fixture.programmesV2.push(
        {...template,id:"data-analytics",slug:"data-analytics",title:"Data Analytics",fee_inr:4999,course:{mode:"Self-paced",level:"Beginner",hasLab:false,graded:true,forWhom:["Analysts starting out"]},checkout_kind:null,checkout_slug:null,key_outcomes:["Write SQL","write  sql","WRITE SQL","Build a dashboard"]},
        {...template,id:"qa-demo",slug:"xyz",title:"xyz",category:"zzz",fee_inr:1,checkout_kind:null,checkout_slug:null},
      )
      fixture.analytics={slug:"data-analytics",title:"Data Analytics",mode:"Self-paced",enrollable:true,desc:"Real course payload",outcomes:["x"],forWhom:[],
        curriculum:[{title:selfModules[0].title,order:0,nodes:[
          {title:"Intro video",order:0,nodeType:"VIDEO"},{title:"Reading",order:1,nodeType:"NOTES"},{title:"Check",order:2,nodeType:"QUIZ"},{title:"Submit analysis",order:3,nodeType:"ASSIGNMENT"},{title:"Subtopic",order:4,nodeType:"TOPIC"}]}]}
      const header=viewport.width<=680?60:66
      async function inspectDetail(slug,{practice,counts}){
        await page.goto(origin+"/programmes/"+slug,{waitUntil:"domcontentloaded"})
        await page.locator(".cd-subnav").waitFor()
        await settle(page)
        await screenshot("detail-top-"+slug)
        const row=fixture.programmesV2.find(item=>item.slug===slug)
        const labels=await page.locator(".cd-subnav a").allTextContents()
        assert.deepEqual(labels,["Overview",...(row.key_outcomes.length?["Learn"]:[]),"Curriculum","Evidence",...(practice?["Practice"]:[])],slug+" sub-nav")
        assert.equal(await page.locator("#skylab").count(),practice?1:0,slug+" practice section")
        assert.equal(await page.locator(".cd-subnav").evaluate(el=>getComputedStyle(el).position),"sticky")
        // Sticky bar sits directly under the sticky site header after scrolling.
        await page.evaluate(()=>window.scrollTo({top:document.getElementById("curriculum").offsetTop-40,behavior:"instant"}))
        await settle(page)
        const top=await page.locator(".cd-subnav").evaluate(el=>el.getBoundingClientRect().top)
        assert(Math.abs(top-header)<=2,slug+" sub-nav top "+top)
        await page.locator('.cd-subnav a[href="#evidence"]').click()
        await page.locator('.cd-subnav a[href="#evidence"][aria-current]').waitFor()
        // Smooth scrolling is still moving: wait until the section is under the bars or the page ends.
        await page.waitForFunction(h=>{const t=document.getElementById("evidence").getBoundingClientRect().top;return t<=h+160||scrollY+innerHeight>=document.documentElement.scrollHeight-2},header,{timeout:6000})
        await settle(page)
        const evidenceTop=await page.locator("#evidence").evaluate(el=>el.getBoundingClientRect().top)
        assert(evidenceTop>=header&&evidenceTop<=header+160,slug+" evidence anchor "+evidenceTop)
        if(viewport.width===390)assert(await page.locator(".cd-subnav ul").evaluate(el=>getComputedStyle(el).overflowX==="auto"&&el.scrollWidth>=el.clientWidth))
        // Summary uses real counts only.
        const summary=Object.fromEntries(await page.locator(".cd-summary dl div").evaluateAll(rows=>rows.map(r=>[r.querySelector("dt").textContent,Number(r.querySelector("dd").textContent)])))
        assert.equal(summary.Modules,row.curriculum_modules.length,slug+" modules")
        assert(Object.values(summary).every(value=>value>0),slug+" zero metric shown")
        for(const [label,value] of Object.entries(counts))assert.equal(summary[label],value,slug+" "+label)
        for(const label of Object.keys(summary))assert(["Modules","Lessons","Quizzes","Tasks / Assignments"].includes(label))
        assert.equal(await page.locator(".cd-capstone strong").innerText(),await page.locator(".course-project-title").innerText().catch(()=>row.capstone_project.title))
        // Learning items are unique, numbered and complete.
        const learn=await page.locator(".cd-learn li p").allTextContents()
        assert.equal(new Set(learn.map(t=>t.toLowerCase().replace(/\s+/g," ").trim())).size,learn.length,slug+" duplicate outcomes")
        assert.deepEqual(await page.locator(".cd-learn li > span").allTextContents(),learn.map((_,i)=>String(i+1).padStart(2,"0")))
        if(viewport.width>760)assert.equal(await page.locator(".cd-learn").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length),2)
        // Timeline: Module 01 open with Preview, the rest collapsed and togglable.
        const modules=page.locator(".cd-timeline > li")
        assert.equal(await modules.count(),row.curriculum_modules.length)
        assert.deepEqual(await page.locator(".cd-timeline > li .cd-step").allTextContents(),row.curriculum_modules.map((_,i)=>String(i+1).padStart(2,"0")))
        assert.equal(await modules.first().locator("details").getAttribute("open")!==null,true)
        assert.equal(await modules.first().locator(".cd-pill").innerText(),"Preview")
        for(let i=1;i<await modules.count();i++){
          assert.equal(await modules.nth(i).locator("details").getAttribute("open"),null,slug+" module "+(i+1)+" should start collapsed")
          assert.equal(await modules.nth(i).locator(".cd-pill").innerText(),"Enrolled learners")
        }
        const second=modules.nth(1).locator("details")
        await modules.nth(1).locator("summary").click()
        assert.notEqual(await second.getAttribute("open"),null)
        await modules.nth(1).locator("summary").click()
        assert.equal(await second.getAttribute("open"),null)
        // Evidence honesty, verify widget and clean copy.
        assert.equal(await page.locator(".cd-statement").innerText(),"A certificate is a verifiable record of completion — not project evidence, and not a job guarantee.")
        const input=page.getByLabel("Certificate ID")
        await input.fill("not-a-code")
        await page.getByRole("button",{name:"Verify",exact:true}).click()
        await page.getByText("Certificate IDs look like SKL-2026-DA-1A2B3C.").waitFor()
        assert.doesNotMatch(await page.locator("main").innerText(),FORBIDDEN,slug+" forbidden badge copy")
        // Cross-sell: at most four, never this course, never placeholders.
        const more=await page.locator("#more a").evaluateAll(links=>links.map(a=>a.getAttribute("href")))
        assert(more.length>=1&&more.length<=4,slug+" cross-sell count "+more.length)
        assert(!more.includes("/programmes/"+slug)&&!more.some(href=>/xyz|zzz|qa/i.test(href)),slug+" cross-sell leak "+more)
        assert.doesNotMatch(await page.locator("#more").innerText(),/xyz|zzz|qa demo/i)
        await noOverflow()
      }
      await step("Inspect sample projects without a quiz and open the matching practice lab",async()=>{
        for(const [slug,track,title] of [
          ["product-management-foundations","product-management","Operations Inbox PRD Studio"],
          ["full-stack-engineering","full-stack-web","Full-Stack Ledger Sandbox"],
          ["analytics-generative-ai","generative-ai","GenAI RAG Evaluation Lab"],
        ]){
          await go("/courses/"+slug)
          const sample=page.locator(".pc-detail .practice-case")
          await sample.waitFor()
          assert.equal(await page.locator(".lab-preview,#skylab").count(),0)
          assert.equal(await sample.locator("fieldset,button,input").count(),0)
          assert.match(await sample.locator(".case-kicker").textContent(),/Sample project/)
          const disclosure=sample.locator("details")
          const content=disclosure.locator("div")
          assert(await content.isHidden())
          await disclosure.locator("summary").focus()
          await page.keyboard.press("Enter")
          assert(await content.isVisible())
          if(track==="generative-ai"){
            assert.equal(await sample.locator("circle").count(),7)
            assert.match(await content.innerText(),/₹7,14,000/)
          }else{
            assert(await sample.locator(".case-output tbody tr").count()>=2)
          }
          assert(await sample.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
          await disclosure.locator("summary").click()
          assert(await content.isHidden())
          await noOverflow()
          assert.equal(await sample.locator("a").getAttribute("href"),"/labs?track="+track+"&samples=1")
          await sample.locator("a").click()
          await page.locator("#live-lab-workbench").getByRole("heading",{name:title,exact:true}).waitFor()
        }
      })
      await step("Programme detail: analytics-sql sub-nav, counts, timeline, evidence and cross-sell",async()=>{
        await inspectDetail("analytics-sql",{practice:true,counts:{}})
        await screenshot("detail-analytics-sql")
      })
      await step("Programme detail: full-stack-engineering has no mismatched practice preview",async()=>{
        await inspectDetail("full-stack-engineering",{practice:false,counts:{}})
      })
      await step("Programme detail: self-paced course shows real lesson, quiz and assignment counts",async()=>{
        await inspectDetail("data-analytics",{practice:true,counts:{Lessons:2,Quizzes:1,"Tasks / Assignments":1}})
        const first=await page.locator(".cd-timeline > li").first().innerText()
        assert(/2 lessons · 1 quiz · 1 assignment/.test(first)&&first.includes("Intro video")&&first.includes("Submit analysis")&&!first.includes("Subtopic"))
        assert.equal((await page.locator(".cd-learn li p").allTextContents()).length,2)
        // View module outline and the callback trigger.
        await page.locator('.cd-hero-actions a[href="#module-1"]').click()
        assert.notEqual(await page.locator("#module-1").getAttribute("open"),null)
        const trigger=page.getByRole("button",{name:"Request a callback",exact:true}).first()
        await trigger.click()
        await page.getByRole("dialog",{name:"Request a callback"}).getByLabel("Full name").waitFor()
        await page.keyboard.press("Escape")
        await page.locator(".cd-hero-actions button:focus").waitFor()
      })
      await step("Hero keeps fee, availability and one primary action; closed offers stay closed",async()=>{
        await page.goto(origin+"/programmes/weekend-workshop",{waitUntil:"domcontentloaded"})
        await page.locator(".cd-badges").waitFor()
        await settle(page)
        assert.match(await page.locator(".cd-badges").innerText(),/Enrolment closed[\s\S]*₹499/)
        assert.equal(await page.locator('a[href^="/checkout"]').count(),0)
        assert.equal(await page.locator(".pc-detail .portal-actions > :is(a,button)[data-track-enrol]").count(),1)
        assert((await page.locator(".cd-subtitle").innerText()).length<=152)
      })
      await step("/sprint copy, closed state, titles and canonicals",async()=>{
        const read=async path=>{
          await page.goto(origin+path,{waitUntil:"domcontentloaded"})
          await page.locator("main h1").first().waitFor()
          await settle(page)
          return {title:await page.title(),canonical:await page.locator('link[rel="canonical"]').getAttribute("href"),text:await page.locator("main").innerText(),checkout:await page.locator('a[href^="/checkout"]').count()}
        }
        const sprint=await read("/sprint")
        const workshop=await read("/programmes/weekend-workshop")
        assert.equal(sprint.canonical,"https://skylent.live/sprint")
        assert.equal(workshop.canonical,"https://skylent.live/programmes/weekend-workshop")
        assert(sprint.title&&workshop.title&&sprint.title!==workshop.title,"titles must differ: "+sprint.title+" | "+workshop.title)
        for(const page_ of [sprint,workshop])assert.equal(page_.checkout,0)
        assert.doesNotMatch(sprint.text,/GitHub Portfolio|senior engineer|senior pull request|Senior Engineer PR/i)
        assert.doesNotMatch(sprint.text,FORBIDDEN)
        await page.goto(origin+"/skylab",{waitUntil:"domcontentloaded"})
        await page.locator("main h1").first().waitFor()
        assert.doesNotMatch(await page.locator("main").innerText(),/senior engineer|pull request/i)
      })
      await step("Career record preview on /career-os",async()=>{
        await page.goto(origin+"/career-os",{waitUntil:"domcontentloaded"})
        await page.locator(".cpx-record").waitFor()
        await settle(page)
        assert.deepEqual(await page.locator(".cpx-record__flow b").allTextContents(),["Lessons","Quizzes","Tasks","Projects","Certificates"])
        assert.doesNotMatch(await page.locator("main").innerText(),FORBIDDEN)
        await noOverflow()
        await screenshot("career-record")
      })
      await step("Homepage regression: hero and footer callback dialog",async()=>{
        await go("/")
        assert.equal(await page.locator("#hero h1").textContent(),"Let your work introduce you.")
        await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:"instant"}))
        await page.locator(".career-footer").getByRole("button",{name:"Request a callback",exact:true}).click()
        await page.getByRole("dialog",{name:"Request a callback"}).getByRole("combobox",{name:"Interest",exact:true}).waitFor()
        await page.keyboard.press("Escape")
      })
      await step("No console or page errors across the checked pages",async()=>{assert.deepEqual(consoleErrors,[])})
      return
    }
    if(cardsOnly){
      await step("Homepage spacing, contrast, audience copy and legal links",async()=>{
        await go("/")
        const strip=page.locator(".portal-strip")
        assert.equal(await strip.evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(247, 248, 252)")
        assert(await strip.locator("a").evaluateAll(links=>links.every(link=>getComputedStyle(link).color!=="rgb(255, 255, 255)"&&link.getBoundingClientRect().height>=44)))
        const hero=await page.locator(".portal-copy").first().boundingBox()
        const portrait=await page.locator("#hero .brand-portrait").boundingBox()
        if(viewport.width===390) {
          assert(portrait.y >= hero.y+hero.height+14)
          const cdp=await page.context().newCDPSession(page)
          try {
            await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:{bottom:34}})
            const cta=await page.locator("#hero .portal-actions a").boundingBox()
            const bar=await page.locator(".skylent-mobile-tabbar").boundingBox()
            assert(bar.y-cta.y-cta.height>=12,"Keep programme discovery above the mobile safe area")
          }finally{
            await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:{}})
            await cdp.detach()
          }
        } else assert(portrait.x>=hero.x+hero.width+6 && portrait.width>=hero.width)
        const audience=await page.locator("#what-you-get").innerText()
        for(const copy of ["What goes in your portfolio?", "Who will review your work?", "Verify a certificate"])assert(audience.includes(copy))
        assert.doesNotMatch(audience,/GitHub|pull request|senior engineer|commit history/i)
        for(const href of ["/terms","/privacy","/terms#enrolment"])assert(await page.locator(`.career-footer a[href="${href}"]`).count())
        await noOverflow()
        await screenshot("homepage")
      })
      await step("Verified offers, outcome and fee hierarchy, waitlist keyboard flow and sign-in",async()=>{
        const template=fixture.programmesV2.find(row=>row.slug==="product-management-foundations")
        fixture.programmesV2.push({...template,id:"product-management",slug:"product-management",title:"Product Management",fee_inr:6999,course:{mode:"Self-paced"},checkout_kind:"course",checkout_slug:"product-management"})
        fixture.careerQuotes={"product-management":{title:"Product Management",price:6999,tier:"certificate"}}
        await go("/programmes")
        for(const [slug,fee] of [["weekend-workshop","₹499"],["builder-sprint","₹4,999"]]){
          const card=page.locator("#offer-"+slug)
          await card.getByText("Enrolment closed",{exact:true}).waitFor()
          assert.equal(await card.locator(".pc-card-price strong").innerText(),fee)
          assert(await card.locator(".pc-outcome").innerText())
          assert.equal(await card.locator("footer :is(a,button)").count(),1)
          assert(await card.locator(".programme-facts").innerText())
          assert.equal(await card.locator('a[href^="/checkout"]').count(),0)
          const button=card.getByRole("button",{name:/Join Waitlist/})
          await button.focus()
          await button.press("Enter")
          await page.getByRole("dialog",{name:/Join Waitlist/}).getByRole("form",{name:"Enrolment request"}).waitFor()
          await page.keyboard.press("Escape")
          await page.locator(".pc-primary:focus").waitFor()
          assert(await button.evaluate(el=>document.activeElement===el))
        }
        await noOverflow()
        await screenshot("programme-cards")
        const open=page.locator("#offer-product-management")
        await open.getByText("Open for enrolment",{exact:true}).waitFor()
        await open.getByRole("link",{name:"Enrol Now · Product Management · Self-Paced",exact:true}).click()
        await page.getByRole("button",{name:"Sign in to continue"}).waitFor()
        assert.equal(await page.locator(".order-main .programme-fee").innerText(),"₹6,999")
      })
      return
    }
    async function printed(selector) {
      const [download] = await Promise.all([page.waitForEvent("download"),page.locator(selector).first().click()])
      assert.match(download.suggestedFilename(), /^Skylent-.+\.html$/)
      const text = await readFile(await download.path(),"utf8")
      assert.match(text, /@page\{size:A4/)
      assert.match(text,/Print \/ Save as PDF/)
      return page.evaluate(html=>new DOMParser().parseFromString(html,"text/html").body.textContent,text)
    }
    async function inspect(selector,label) {
      await page.locator(selector).first().evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}))
      await settle(page)
      await screenshot(label)
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
    }
    if([390,1440].includes(viewport.width)){
      await step("Expired profile stays public, route scroll resets and global links persist while scrolling",async()=>{
        await go("/")
        await page.evaluate(()=>localStorage.setItem("skylent:cached-auth-user:v1",JSON.stringify({
          user:{id:"expired",email:"expired@example.test",role:"student"},roles:["student"]
        })))
        const session="**/api/v1/auth/session"
        let release
        const gate=new Promise(resolve=>{release=resolve})
        const hold=async route=>{await gate;await route.fulfill({status:204})}
        await page.route(session,hold)
        const response=page.waitForResponse(r=>r.url().endsWith("/auth/session")&&r.status()===204)
        try {
          await go("/")
          assert.equal(page.url(),origin+"/")
          assert.equal(await page.locator('.portal-contact-actions a[href^="/login"]').count(),1)
        } finally {
          release()
          await response
          await page.unroute(session,hold)
        }
        await settle(page)
        assert.equal(page.url(),origin+"/")
        const follow=async href=>{
          const menu = page.locator(".portal-menu")
          if (await menu.isVisible()) {
            const top = await page.evaluate(() => scrollY)
            await menu.click()
            if (top > 0) {
              await settle(page)
              assert.equal(await page.evaluate(() => scrollY), top, "Opening the sticky menu moved the page")
              assert.equal(await menu.getAttribute("aria-expanded"), "true")
            }
          }
          await page.locator('#portal-links a[href="'+href+'"]').click()
          await page.waitForURL(origin+href)
          await settle(page)
        }
        await page.locator('.career-footer a[href="/education"]').click()
        await page.locator(".degree-intro").waitFor()
        assert.equal(await page.locator('main a[href="/skylab"]').count(),1)
        assert.deepEqual(await page.evaluate(()=>[scrollX,scrollY]),[0,0])
        await follow("/programmes")
        await page.locator(".pc-filters").waitFor()
        assert.equal(await page.title(),"Programmes · Skylent")
        await go("/")
        await page.locator("#module-preview").waitFor()
        // The catalogue and fonts can still resize the hero after the module preview mounts.
        await page.locator("#programmes article .pc-action").first().waitFor()
        await settle(page)
        await stableScroll(page)
        await page.locator("#how-it-works").evaluate(el=>el.scrollIntoView({behavior:"instant"}))
        for(const id of ["programmes","modules","skylab","what-you-get","faqs","how-it-works"]){
          await page.locator("#"+id).evaluate(el=>el.scrollIntoView({behavior:"instant"}))
          await stableScroll(page)
          const top=await page.locator("#"+id).evaluate(el=>el.getBoundingClientRect().top)
          assert(top>=66&&top<150,id+" section at "+top)
          assert.deepEqual(await page.locator("#portal-links a").evaluateAll(links=>links.map(a=>a.getAttribute("href"))),
            ["/programmes","/sprint","/about"])
          await noOverflow()
        }
        await follow("/programmes")
        await go("/#modules")
        await page.locator("#module-preview").waitFor()
        await stableScroll(page)
        assert(await page.locator("#modules").evaluate(el=>el.getBoundingClientRect().top<150))
        await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:"instant"}))
        await settle(page)
        const footer=page.locator(".career-footer")
        assert.match(await footer.innerText(),/© 2026 Skylent Global Private Limited. All rights reserved\./)
        const height=(await footer.boundingBox()).height
        const callback=footer.getByRole("button",{name:"Request a callback",exact:true})
        await callback.click()
        const dialog=page.getByRole("dialog",{name:"Request a callback"})
        const interest=dialog.getByRole("combobox",{name:"Interest",exact:true})
        await interest.waitFor()
        assert.equal(await interest.inputValue(),"Programme information")
        assert(await interest.evaluate(el=>{
          const style=getComputedStyle(el)
          return style.backgroundImage!=="none"&&parseFloat(style.paddingRight)>=32
        }))
        await interest.selectOption({label:"Other"})
        await dialog.getByLabel("Your interest").fill("Custom topic")
        const topics=()=>interest.evaluate(el=>new FormData(el.form).getAll("interest"))
        assert.deepEqual(await topics(),["Custom topic"])
        await interest.selectOption({label:"Builder Sprint"})
        assert.deepEqual(await topics(),["Builder Sprint"])
        assert(await dialog.locator("button[type=submit]").isDisabled())
        assert.equal((await footer.boundingBox()).height,height)
        await page.keyboard.press("Escape")
        await page.locator(".footer-dialog").waitFor({state:"detached"})
        assert(await callback.evaluate(el=>el===document.activeElement))
        const privacy=page.locator('.career-footer-bottom a[href="/privacy"]')
        await privacy.click({trial:true})
        assert(await privacy.evaluate(el=>{
          const helper=document.querySelector(".team-float"),a=el.getBoundingClientRect(),b=helper.getBoundingClientRect()
          return helper.hasAttribute("data-covered")||a.right<=b.left||a.bottom<=b.top||a.top>=b.bottom
        }))
      })
      await step("Published live prices and names stay consistent on stale catalogue responses",async()=>{
        const original=fixture.programmesV2
        const cases=[["analytics-sql","Data Analytics & SQL · Live Cohort",5999],["full-stack-engineering","Full Stack Engineering (React & Node)",6999]]
        try {
          fixture.programmesV2=original.map(item=>{
            const stale=cases.find(([slug])=>slug===item.slug)
            return stale?{...item,fee_inr:stale[2],title:item.slug==="full-stack-engineering"?"Full Stack Web Development":item.title}:item
          })
          for(const path of ["/?pathway=1","/programmes","/courses"]){
            await go(path)
            if(path==="/courses")assert.equal(new URL(page.url()).pathname,"/programmes")
            for(const [slug,title] of cases){
              const card=page.locator("article").filter({has:page.locator('[data-programme="'+slug+'"]')}).first()
              await card.waitFor()
              assert.equal(await card.locator("h3").innerText(),title)
              assert.match(await card.innerText(),/₹4,999/)
              assert.doesNotMatch(await card.innerText(),/₹5,999|₹6,999|Enrol Now/)
            }
          }
          for(const [slug,title] of cases){
            await go("/courses/"+slug)
            assert.equal((await page.locator("h1").innerText()).replace(/\s+/g," "),title)
            assert.match(await page.locator(".course-pricing").innerText(),/₹4,999/)
          }
          await go("/courses?q=SQL#offer-analytics-sql")
          await page.waitForURL(origin+"/programmes?q=SQL#offer-analytics-sql")
          await page.locator("#offer-analytics-sql").waitFor()
        }finally{fixture.programmesV2=original}
      })
      await step("Individual cards separate self-paced courses from live tracks and keep one destination",async()=>{
        const original=fixture.programmesV2
        const pairs=[["analytics-sql","data-analytics","Data Analytics",4999],
          ["product-management-foundations","product-management","Product Management",6999]]
        try {
          fixture.programmesV2=[...original,...pairs.map(([track,slug,title,fee])=>({
            ...original.find(row=>row.slug===track),id:slug,slug,title,fee_inr:fee,course:{mode:"Self-paced"},
            hero_image_url:"", tools_stack:[],
            key_outcomes:["Prioritize opportunities and synthesize research"],
            checkout_kind:slug==="product-management"?"course":null,checkout_slug:slug==="product-management"?slug:null,
          }))]
          fixture.careerQuotes={"product-management":{title:"Product Management",price:6999,tier:"certificate"}}
          await go("/")
          await page.locator("#module-preview").waitFor()
          assert.equal(await page.locator(".new-courses").count(),0)
          assert.equal(await page.locator(".all-programmes").getAttribute("href"),"/programmes")
          assert.equal(await page.locator(".subject-grid [aria-pressed]").count(),4)
          for(const path of ["/programmes","/courses"]){
            await go(path)
            for(const [track,slug] of pairs){
              const card=id=>page.locator(".pc-card").filter({has:page.locator('[data-programme="'+id+'"]')})
              const live=card(track),self=card(slug)
              assert.equal(await live.locator(".programme-mode").innerText(),"Live online")
              const titles=(await Promise.all([live,self].map(c=>c.locator("h3").innerText())))
              assert.match(titles[0],/ · Live Cohort$/)
              assert.match(titles[1],/ · Self-Paced$/)
              assert.notEqual(titles[0].split(" · ")[0],titles[1].split(" · ")[0])
              assert.equal(await self.locator(".programme-mode").innerText(),"Self-paced")
              assert.match(await live.locator(".pc-outcome").innerText(),/Live sprint/)
              assert.match(await self.locator(".pc-outcome").innerText(),/Full track/)
              for(const c of [live,self])assert(await c.locator(".pc-outcome").evaluate(el=>el.offsetHeight<=2*parseFloat(getComputedStyle(el).lineHeight)+1))
              assert.notEqual(await self.locator("img").getAttribute("src"),await live.locator("img").getAttribute("src"))
              assert((await self.locator("img").getAttribute("alt")).trim())
              assert.equal(await self.locator(".pc-skills li").count(),2)
              assert.equal(await self.locator(".pc-action").getAttribute("href"),"/programmes/"+slug)
              assert.equal(await self.locator(".pc-action").innerText(),titles[1])
              if(slug==="product-management"){
                assert.equal(await self.locator("footer strong").innerText(),"₹6,999")
                assert.equal(await page.locator(".pc-card").first().getAttribute("id"),"offer-product-management")
                const cardEnrol=self.getByRole("link",{name:"Enrol Now · Product Management · Self-Paced"})
                await cardEnrol.click()
                await page.getByRole("button",{name:"Sign in to continue"}).waitFor()
                assert.equal(await page.locator(".order-main .programme-fee").innerText(),"₹6,999")
                await page.goBack()
                await self.locator(".pc-action").click()
                await page.waitForURL(origin+"/programmes/"+slug)
                const pay=page.locator(".pc-detail a[data-track-enrol]").first()
                assert.equal(await pay.getAttribute("href"),"/checkout?kind=course&slug=product-management")
                assert.equal(await pay.innerText(),"Enrol Now →")
                assert.match(await page.locator("#learn").innerText(),/Prioritise opportunities and synthesise research/)
                await pay.click()
                await page.getByRole("button",{name:"Sign in to continue"}).waitFor()
                assert.equal(await page.locator(".order-main .programme-fee").innerText(),"₹6,999")
                await page.goBack()
                await pay.waitFor()
              }else{
                const waitlist=self.getByRole("button",{name:/Get access updates/})
                await waitlist.focus()
                await waitlist.press("Enter")
                await page.getByRole("dialog",{name:/Get access updates/}).getByRole("form",{name:"Enrolment request"}).waitFor()
                await page.keyboard.press("Escape")
                await page.getByRole("dialog",{name:/Get access updates/}).waitFor({state:"hidden"})
                await page.locator(".pc-primary:focus").waitFor()
                assert(await waitlist.evaluate(el=>document.activeElement===el))
                await self.locator(".pc-action").click()
                await page.locator(".pc-detail button[data-track-enrol]").first().click()
                await page.getByRole("form",{name:"Enrolment request"}).waitFor()
                await page.keyboard.press("Escape")
              }
              await page.goBack()
              await self.waitFor()
            }
            await noOverflow()
          }
          await go("/programmes")
          if(await page.locator(".pc-filter-toggle[aria-expanded=false]").isVisible())await page.locator(".pc-filter-toggle").click()
          const audience=page.getByLabel("Audience",{exact:true})
          const recommendations=[
            ["College Student","College Students",["weekend-workshop","analytics-sql","full-stack-engineering","product-management-foundations","builder-sprint"]],
            ["Graduate","Graduates",["product-management","weekend-workshop","analytics-sql","analytics-generative-ai","full-stack-engineering","product-management-foundations","builder-sprint","full-career-track"]],
            ["Working Pro","Working Professionals",["product-management","weekend-workshop","analytics-generative-ai","full-stack-engineering","product-management-foundations","builder-sprint","full-career-track","data-analytics"]],
          ]
          await page.locator('.pc-workspace[href="/skylab"]').waitFor()
          for(const [filter,label,slugs] of recommendations){
            await audience.selectOption(filter)
            await page.waitForURL(url=>url.searchParams.get("audience")===filter)
            await page.getByText(`Showing ${slugs.length} recommended programmes for ${label}`,{exact:true}).waitFor()
            assert.deepEqual(await page.locator(".pc-card [data-programme]").evaluateAll(nodes=>nodes.map(n=>n.dataset.programme)),slugs)
            await noOverflow()
          }
          const mode=page.getByLabel("Delivery Mode",{exact:true})
          await mode.selectOption("Self-paced")
          await page.getByText("Showing 2 recommended programmes for Working Professionals",{exact:true}).waitFor()
          await page.getByRole("button",{name:"Show all 9 programmes"}).click()
          await page.getByText("9 published programmes",{exact:true}).waitFor()
          assert.equal(await page.locator(".pc-card").count(),9)
          assert.equal(await audience.inputValue(),"")
          assert.equal(await mode.inputValue(),"")
          await mode.selectOption("Self-paced")
          await page.locator('.pc-card .programme-mode').filter({hasText:"Live online"}).first().waitFor({state:"detached"})
          assert.equal(await page.locator(".pc-card").count(),2)
          await page.locator('a[href="/programmes/data-analytics"]').click()
          await page.locator(".pc-detail h1").waitFor()
          assert.equal(await page.locator("main h1").textContent(),"Data Analytics · Self-Paced")
          const pricing = page.locator(".course-pricing")
          assert.doesNotMatch(await pricing.innerText(), /Ask about dates|Confirm your schedule/i)
          assert.equal(await pricing.locator("[data-track-enrol]").innerText(), "Get access updates")
          await page.locator(".pc-detail .pc-link").first().click()
          await page.locator("#offer-data-analytics").waitFor()
          assert.equal(new URL(page.url()).searchParams.get("mode"),"Self-paced")
          assert.equal(new URL(page.url()).hash,"#offer-data-analytics")
          await page.goto(origin+"/verify")
          await page.locator(".vfy-form input").waitFor()
          assert.doesNotMatch(await page.locator(".vfy").innerText(),/coming soon/i)
          await noOverflow()
        }finally{
          fixture.programmesV2=original
          delete fixture.careerQuotes
        }
      })
      await step("Public storefront uses enrolment language and gates course effort on published content",async()=>{
        const cms=fixture.site.data.content
        const catalogue=cms.cataloguePresentation
        try {
          for(const path of ["/","/programmes","/sprint","/sprint?track=deployment","/education","/about","/courses","/certifications","/tracks","/skylab","/diagnostic","/colleges",
            ...fixture.programmesV2.filter(row=>row.type!=="campus_bootcamp").map(row=>"/programmes/"+row.slug)]){
            await go(path)
            await page.locator(".pc-state").waitFor({state:"detached"})
            await settle(page)
            const copy=await page.locator("body").innerText()
            assert.doesNotMatch(copy.replaceAll("Join Waitlist",""),/waitlist|ask for hours|preparing practice data|Enrol Now/i,path)
            assert.equal(await page.locator(".decision-strip dt").filter({hasText:"Weekly effort"}).count(),0)
            if(viewport.width===390){
              assert(await page.locator(".team-float").isHidden(),path)
              assert.equal(await page.locator('.career-header a[href*="wa.me"]:visible').count(),1,path)
              assert.equal(await page.locator('a[href*="wa.me"]:visible svg:visible').count(),1,path)
              assert.equal(await page.locator(':is(.sprint-options,.degree-actions,.course-pricing,.career-footer) a[href*="wa.me"]:visible').count(),0,path)
            }
            await noOverflow()
          }
          cms.cataloguePresentation={...catalogue,courseEfforts:[{slug:"analytics-sql",weekly_effort:"4–6 hrs/week"}]}
          await go("/programmes/analytics-sql")
          await page.locator(".decision-strip dd").filter({hasText:"4–6 hrs/week"}).waitFor()
          await go("/programmes/full-stack-engineering")
          assert.doesNotMatch(await page.locator(".decision-strip").innerText(),/Weekly effort/)
          await go("/about")
          assert.equal(await page.locator(".leadership .team-avatar").first().innerText(),"TPT")
          cms.mentors.founderPhoto={src:"/skylent-purple-mark.svg",alt:"Fixture only"}
          await go("/about")
          await page.locator(".leadership img[alt='Fixture only']").waitFor()
        } finally {
          cms.cataloguePresentation=catalogue
          delete cms.mentors.founderPhoto
        }
      })
      await step("Storefront tools, current syllabus, floating contact and verified CMS proof",async()=>{
        const cms=fixture.site.data.content
        const original=structuredClone(cms)
        const errors=[]
        const log=msg=>{if(msg.type()==="error")errors.push(msg.text())}
        page.on("console",log)
        try {
          await go("/")
          const helper=page.locator(".team-float")
          assert.equal(await helper.getAttribute("href"),"https://wa.me/916370044001")
          assert.equal(await page.locator(".proof-wall,.sample-class").count(),0)
          const review=page.locator("#skylab")
          assert.equal(await review.locator("textarea,code,.preview-source").count(),0)
          assert.equal(await review.locator(".preview-link").getAttribute("href"),"#how-it-works")
          await review.getByRole("tab",{name:"After feedback"}).click()
          assert.match(await review.getByRole("tabpanel").innerText(),/original announcement/)
          await checkProjectReview(page)
          assert.equal(await page.locator(".skill-strip").count(),0)
          await page.locator(".subject-grid").getByRole("button",{name:/Full Stack/}).click()
          await page.locator(".skill-strip").waitFor()
          assert.match(await page.locator(".skill-strip").innerText(),/React/)
          assert.doesNotMatch(await page.locator(".skill-strip").innerText(),/Power BI/)
          await inspect(".skill-strip","tools")
          await page.locator("#programmes").getByRole("tab",{name:"Workshop"}).click()
          const sheet=await printed("#programmes .sheet-download")
          for(const module of fixture.programmesV2.find(p=>p.tuition_slot==="workshop").curriculum_modules)
            assert(sheet.includes(module.title)&&sheet.includes(module.deliverable))
          cms.testimonials.entries=[
            {id:"fixture",name:"QA Learner",role:"",course:"Fixture only",outcome:"Sample project",quote:"",image:null,published:true,consentConfirmed:true},
            {id:"draft",name:"Hidden entry",role:"",course:"",quote:"",image:null,published:false,consentConfirmed:false}
          ]
          cms.companyLogos.entries=["community","hiring","campus"].map(category=>({
            id:category,name:"QA · "+category,category,src:category==="hiring"?"/skylent-purple-mark.svg":"",verified:true,published:true,
          }))
          cms.companyLogos.entries.push({id:"private",name:"Unverified",category:"campus",src:"",verified:false,published:false})
          await go("/")
          await page.locator("#learner-stories").waitFor()
          assert.equal(await page.locator(".learner-monogram").innerText(),"QL")
          assert.equal(await page.locator("#learner-stories article").count(),1)
          assert.equal(await page.locator(".network").count(),2)
          assert.equal(await page.locator(".network li").count(),3)
          assert.equal(await page.locator(".network").filter({hasText:"Unverified"}).count(),0)
          await noOverflow()
          cms.sampleClassUrl="/walkthrough.mp4"
          await go("/programmes/full-career-track")
          assert.equal(await page.locator(".learner-monogram").innerText(),"QL")
          assert.equal(await page.locator("#learner-stories article").count(),1)
          assert.equal(await page.locator(".network li").count(),2)
          assert.equal(await page.locator(".sample-class video").getAttribute("src"),cms.sampleClassUrl)
          await inspect(".proof-wall","proof-fixture")
          assert(await page.locator(".network img").evaluate(async img=>{await img.decode();return img.naturalWidth>0}))
          await inspect(".build-examples","career-capstone")
          assert.equal(await page.locator(".pc-detail .practice-case h2").innerText(),"Campus event guide")
          assert.equal(await page.locator("#skylab .skylab-editor,.lab-preview").count(),0)
          const career=await printed(".sheet-download")
          assert(fixture.programmesV2.find(p=>p.tuition_slot==="full").curriculum_modules.every(m=>career.includes(m.title)))
          await go("/colleges")
          assert.equal(await page.locator(".network li").count(),1)
          assert.match(await page.locator(".network").innerText(),/QA · campus/)
          assert.equal(await page.locator("#learner-stories").count(),0)
          await inspect(".network","college-rail-fixture")
          assert.deepEqual(errors,[])
        }finally{
          page.off("console",log)
          fixture.site.data.content=original
        }
      })
      await step("Campus demo, placement dashboard and proposal work without an enquiry",async()=>{
        const offset=item.apiRequests.length
        await go("/colleges")
        const form=page.locator("#hero form")
        assert.deepEqual(await form.locator("option").allTextContents(),["Choose role","TPO","Dean","HOD","Principal"])
        assert.equal(await form.locator("input[type=number]").count(),1)
        assert((await form.boundingBox()).y < viewport.height)
        assert(await form.locator("[type=submit]").isDisabled())
        await form.locator("input[type=checkbox]").check()
        assert(await form.locator("[type=submit]").isEnabled())
        await form.locator("input[type=checkbox]").uncheck()
        assert(await form.evaluate(el=>!el.checkValidity()))
        assert.equal(await page.locator("#campus-preview progress").count(),3)
        assert.match(await page.locator(".campus-report").innerText(),/Sample dashboard layout/)
        assert.equal(await page.locator(".campus-options article").count(),3)
        assert.equal(await page.locator(".campus-options li").count(),3)
        const rollout = page.locator("#campus-programmes")
        const steps = await rollout.locator("ol").boundingBox()
        const action = await rollout.getByRole("link", { name: /Plan the rollout/ }).boundingBox()
        assert(action.y >= steps.y + steps.height)
        assert(Math.abs(action.x + action.width / 2 - steps.x - steps.width / 2) < 1)
        await inspect(".campus-report","campus-report")
        await inspect(".campus-options","campus-options")
        assert.equal(await page.locator(".campus-hero h1 em").evaluate(el=>getComputedStyle(el).textDecorationLine),"none")
        const dayThree=page.locator("ol.campus-options li").last()
        await dayThree.evaluate(el=>{
          const button=document.querySelector(".team-float").getBoundingClientRect()
          scrollBy({top:el.getBoundingClientRect().top-button.top+48,behavior:"instant"})
        })
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
        assert(await dayThree.evaluate(el=>{
          const button=document.querySelector(".team-float")
          const card=el.getBoundingClientRect(),icon=button.getBoundingClientRect()
          return getComputedStyle(button).visibility==="hidden" || card.right<=icon.left || card.bottom<=icon.top ||
            card.left>=icon.right || card.top>=icon.bottom
        }),"WhatsApp must leave the Day 3 card readable")
        assert.match(await printed("#campus-preview button"),/Sample NAAC \/ IQAC & TPO report/)
        assert(item.apiRequests.slice(offset).every(r=>r.method==="GET"))
      })
      await step("Signup requires explicit consent and reset help stays on Sign In", async () => {
        const checkAuthHeader = async () => {
          assert.deepEqual(await page.locator(".entry-top a").evaluateAll(nodes=>nodes.map(a=>[a.textContent,a.getAttribute("href")])),
            [["SKYLENT","/"],["← Back to Skylent","/"]])
          assert.equal(await page.locator('.portal-strip,.portal-nav,.team-float,a[href*="wa.me"]').count(),0)
          await page.getByRole("button",{name:"Continue with Google"}).waitFor()
          assert(await page.locator('.entry a[href="/terms"]').first().isVisible())
          assert(await page.locator('.entry a[href="/privacy"]').first().isVisible())
          await noOverflow()
        }
        await page.route("**/api/v1/auth/google/status",route=>route.fulfill({json:{data:{available:true}}}))
        await page.goto(origin + "/signup")
        const consent = page.getByRole("checkbox", { name: /I agree to the Terms/ })
        const send = page.getByRole("button", { name: /Send Verification OTP to Email/ })
        const tabs = page.getByRole("tablist", { name: "Account access mode" })
        const reset = page.getByRole("link", { name: "Reset password", exact: true })
        assert.equal(await consent.isChecked(), false)
        assert(await send.isDisabled())
        assert.equal(await reset.count(), 0)
        const active = tabs.getByRole("tab", { selected: true })
        assert.equal(await active.innerText(), "Create Account")
        await checkAuthHeader()
        assert(await active.evaluate(el => getComputedStyle(el).backgroundColor !== getComputedStyle(el.parentElement).backgroundColor))
        await consent.check()
        assert(await send.isEnabled())
        await consent.uncheck()
        assert(await send.isDisabled())
        await tabs.getByRole("tab", { name: "Sign In" }).click()
        await page.waitForURL(origin + "/login")
        assert.equal(await active.innerText(), "Sign In")
        await checkAuthHeader()
        await page.getByText("Instant Email OTP",{exact:true}).waitFor()
        await page.getByText("Email & Password",{exact:true}).waitFor()
        assert.equal(await reset.getAttribute("href"), "/reset-password")
        assert.equal(await page.locator('a[href="/reset-password"]').count(), 1)
        await page.unroute("**/api/v1/auth/google/status")
      })
      await step("The complete SQL starter fits both editor layers", async () => {
        for(const path of ["/labs","/skylab"]){
          await page.goto(origin+path)
          const editor=page.locator(".skylab-editor").first()
          await editor.waitFor()
          await settle(page)
          assert.equal(await editor.locator("textarea").evaluate(el=>getComputedStyle(el).resize),"none")
          assert(await editor.locator("textarea,pre").evaluateAll(nodes=>nodes.length===2&&nodes.every(el=>el.scrollHeight<=el.clientHeight)))
          if(path==="/labs"){
            assert.match(await editor.locator("textarea").inputValue(),/WHERE units > 0 AND unit_price > 0 AND returned = 'no'/)
            assert.match(await editor.locator("textarea").inputValue(),/ORDER BY net_revenue_inr DESC;$/)
            assert.match(await page.locator("#live-lab-workbench").textContent(),/Retail Sales Query & Valid-Row Auditor/)
          }
        }
        await page.goto(origin + "/labs/sql-practice")
        const input = page.locator("#public-query")
        await input.waitFor()
        await settle(page)
        assert.match(await input.inputValue(), /AND unit_price > 0/)
        for (const layer of [input, page.locator(".public-sql__panel .skylab-editor pre")]) {
          assert(await layer.evaluate(el => el.scrollHeight <= el.clientHeight && el.scrollTop === 0))
        }
      })
    }
    const verifySurfaceTokens=async()=>{
      assert.deepEqual(await page.evaluate(()=>{
        const root=getComputedStyle(document.documentElement)
        return ["surface-paper","surface-soft","color-accent","color-accent-hover","ink","muted","rule"].map(token=>{
          const value=root.getPropertyValue("--skylent-"+token).trim().toUpperCase()
          // Production CSS can shorten a six-digit hex colour without changing it.
          return value.replace(/^#([A-F0-9])([A-F0-9])([A-F0-9])$/, "#$1$1$2$2$3$3")
        })
      }),["#FFFFFF","#F7F8FC","#4C1D95","#6D28D9","#0A0A0D","#52525B","#E3E6EF"])
      assert((await page.locator('header a[href="/education"],footer a[href="/education"]').count())>0)
    }
    const verifyPortalMeta=async campus=>{
      const title=campus?"AI & Data Bootcamps for Colleges and Universities | Skylent":"Skylent — Practical Tech, Data & AI Career Programmes"
      const desc=campus?"Host a two-day AI and data bootcamp at ₹0 cost to your college. Students build and deploy a project. TPOs receive a department-wise skill report and evidence for NAAC documentation.":"Practical tech, data and AI career programmes for grad students and working professionals, plus campus workshops for colleges and TPOs. Explore published curricula, projects and confirmed batches."
      assert.equal(await page.title(),title)
      for(const name of ["og:title","twitter:title","description","og:description","twitter:description","og:url","og:image","twitter:image"]){
        const value=await page.locator('meta['+(name.startsWith("og:")?"property":"name")+'="'+name+'"]').getAttribute("content")
        const expected=name.endsWith("title")?title:name.endsWith("description")?desc:name==="og:url"?"https://skylent.live/"+(campus?"colleges":""):"https://skylent.live/images/"+(campus?"campus-innovation-hall":"skylent-skylab")+".jpg"
        assert.equal(value,expected,name)
      }
    }
    const verifyTabs=async controls=>{
      const styles=await controls.evaluateAll(nodes=>nodes.map(node=>{
        const style=getComputedStyle(node)
        return {
          sprint:!!node.closest(".fl-track-tabs"),
          active:node.getAttribute("aria-selected")==="true" || node.getAttribute("aria-current")==="page",
          fill:style.backgroundColor, text:style.color, border:style.borderTopColor,
          price:getComputedStyle(node.querySelector("span")??node).color,
        }
      }))
      assert.equal(styles.filter(s=>s.active).length,1)
      for(const style of styles){
        const purple="rgb(76, 29, 149)",white="rgb(255, 255, 255)"
        if (style.sprint) {
          assert.equal(style.fill,style.active?white:"rgb(247, 248, 252)")
          assert.equal(style.text,style.active?purple:"rgb(10, 10, 13)")
          continue
        }
        assert.equal(style.fill,style.active?purple:white)
        assert.equal(style.text,style.active?white:"rgb(17, 19, 24)")
        assert.equal(style.price,style.text)
        if(!style.active)assert.equal(style.border,"rgb(209, 213, 219)")
      }
    }
    const verifyWhatsApp=async scope=>{
      const urls=await scope.locator('a[href*="wa.me"],a[href*="whatsapp.com"]').evaluateAll(es=>es.map(e=>e.href))
      assert(urls.length>0)
      for(const url of urls)assert.equal(url.split("?")[0],"https://wa.me/916370044001")
    }
    const portalNav=async campus=>{
      const strip=page.locator(".portal-strip")
      assert.deepEqual(await strip.locator("nav a").allTextContents(),["For Individuals","For Colleges & Universities"])
      assert.deepEqual(await strip.locator("nav a").evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href"))),["/","/colleges"])
      assert.equal(await strip.locator("[aria-current=page]").getAttribute("href"),campus?"/colleges":"/")
      const phone=strip.locator(".portal-contact a")
      assert.equal(await phone.getAttribute("href"),viewport.width<=800?"tel:+916370044001":"https://wa.me/916370044001")
      assert(await phone.isVisible())
      assert.equal(await phone.innerText(),"+91 6370044001")
      assert.equal(await strip.locator(".portal-contact span").first().isVisible(),viewport.width>=640)
      await verifyWhatsApp(page)
      await verifyPortalMeta(campus)
      const footer=await page.locator(".career-footer").innerText()
      assert.equal(await page.locator(".career-footer").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(10, 10, 13)")
      const footerCopy=await page.locator(".career-footer-grid p").evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).color))
      assert(footerCopy.length && footerCopy.every(color=>color==="rgb(214, 216, 226)"),"Company and address must stay legible on the dark footer")
      for(const text of ["Skylent Global Private Limited","Patia, Bhubaneswar, Odisha 751024","ceo@skylent.in","support@skylent.live","+91 6370044001"])assert(footer.includes(text),text)
      assert.equal(await page.locator('.career-footer a[href="tel:+916370044001"]').count(),1)
      assert.doesNotMatch(await page.locator(".portal").innerText(),/For Businesses|For Enterprise|Career\s+OS|Verified Work Dossier|Applied\s+Work\s+Sprint|Synergistic|AI-Powered Future/i)
      assert.equal(await strip.locator(".portal-contact").textContent(),campus
        ?"ON-CAMPUS ACROSS INDIA · BHUBANESWAR HQ · +91 6370044001":"LIVE ONLINE ACROSS INDIA · +91 6370044001")
      if(campus)assert.equal(await page.locator(".portal-proof").textContent(),"₹0 cost to college · 72-hour campus rollout · Department-wise TPO & NAAC Skill Report")
      else assert.deepEqual(await page.locator(".learner-proof li").allTextContents(),[
        "Explore subjects","Inside SkyLab","Project feedback","Refund policy",
      ])
      assert.equal(await strip.evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(247, 248, 252)")
      assert.equal(await page.locator(".portal-nav .portal-brand img").getAttribute("src"),"/skylent-purple-mark.svg")
      const footerHeadings=page.locator(".portal .career-footer h2")
      assert.deepEqual(await footerHeadings.allTextContents(),["Company","Learn & work","Who we serve","Contact"])
      assert(await footerHeadings.evaluateAll(nodes=>nodes.every(node=>parseFloat(getComputedStyle(node).fontSize)===14)),"Footer labels must not inherit the section display size")
      const nav=page.locator(".portal-nav")
      assert.equal(await nav.evaluate(el=>getComputedStyle(el).position),"sticky")
      const menu=nav.getByRole("button",{name:"Menu",exact:true})
      if(viewport.width<=1060)await menu.click()
      const links=nav.locator("nav a")
      await links.first().waitFor({state:"visible"})
      if(campus)assert.deepEqual(await page.locator(".campus-subnav a").evaluateAll(nodes=>nodes.map(a=>[a.textContent,a.getAttribute("href")])),[
        ["Overview","/colleges"],["Bootcamps","/colleges/bootcamps"],["TPO & NAAC Report","/colleges/tpo-report"],
        ["Rollout","/colleges/rollout"],["Contact","/colleges/contact"],
      ])
      const expected=[
        ["Programmes","/programmes"],["Workshop","/sprint"],["About","/about"],
      ]
      assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(a=>[a.textContent,a.getAttribute("href")])),expected)
      assert(await links.evaluateAll(nodes=>new Set(nodes.filter(a=>!a.hasAttribute("aria-current")).map(a=>{
        const style=getComputedStyle(a)
        return [style.fontWeight,style.color].join(":")
      })).size===1),"Inactive links share weight and colour")
      assert(await page.locator(".team-float").evaluate(el=>{
        const style=getComputedStyle(el)
        return style.borderRadius==="50%" && style.width===style.height && !el.textContent.trim() &&
          el.href==="https://wa.me/916370044001" && el.hasAttribute("aria-label")
      }),"A single circular WhatsApp helper with an accessible name")
      assert.equal(await nav.locator(".portal-contact-actions a:last-child").getAttribute("href"),"https://wa.me/916370044001")
      assert.match(await nav.locator(".portal-contact-actions a:last-child").textContent(),/Talk to Team/)
      assert.equal(await nav.locator('a[href*="#"]').count(),0)
      assert.equal(await nav.locator(".portal-contact-actions a:first-child").getAttribute("href"),campus?"/login?returnTo=%2Fcolleges":"/login")
      assert(footer.includes("No job guarantee — outcomes depend on shipped work and interview readiness"))
      if(viewport.width<=1060){
        await page.keyboard.press("Escape")
        await links.first().waitFor({state:"hidden"})
        assert.equal(await menu.getAttribute("aria-expanded"),"false")
      }
      if(campus){
        await page.locator(".portal-frame img").evaluate(img=>img.decode())
        assert.match(await page.locator(".portal-frame img").getAttribute("src"),/campus-innovation-hall(?:-[\w-]+)?\.jpg/)
        assert(await page.locator(".portal-frame img").evaluate(img=>img.naturalWidth>0))
        assert.match(await page.locator(".campus-dock").innerText(),/₹499 per student/)
      }else{
        const portrait=page.locator("#hero .brand-portrait img")
        await portrait.evaluate(img=>img.decode())
        assert(await portrait.evaluate(img=>img.naturalWidth>0 && img.getBoundingClientRect().height>0))
        assert.equal(await page.locator("#hero :is(.lab-preview,.portal-dock,.practice-case,code,textarea)").count(),0)
        assert.doesNotMatch(await page.locator("#hero").innerText(),/SQL|product management|full stack|generative ai/i)
        const accent=await page.locator("#hero em").evaluate(el=>{
          const style=getComputedStyle(el)
          return [style.fontStyle, Number(style.fontWeight), style.color]
        })
        assert.deepEqual(accent, ["normal",800,"rgb(76, 29, 149)"])
      }
      if(campus)assert.equal(await page.locator(".portal-dock").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(255, 255, 255)")
      for(const [selector,font] of [["#hero h1","Plus Jakarta Sans"],["#hero em","Plus Jakarta Sans"],["#hero .portal-label","JetBrains Mono"],[".portal-copy h1+p","Inter"]]){
        assert((await page.locator(selector).first().evaluate(el=>getComputedStyle(el).fontFamily)).includes(font),font)
      }
      await noOverflow()
    }
    const tab=(name)=>page.getByRole("tab",{name,exact:true})
    async function visit(path) {
      const catalogue=["/education","/courses","/tracks","/certifications","/skylab"].includes(path)
      const group=catalogue?".career-footer-grid":path.startsWith("/colleges/")?".campus-subnav":"#portal-links"
      if(group==="#portal-links"&&viewport.width<=1060)await page.locator(".portal-menu").click()
      await page.locator(group+' a[href="'+path+'"]').click()
      await page.waitForURL(origin+path)
      await page.locator(group+' [aria-current=page][href="'+path+'"]').waitFor({state:"attached"})
      await page.locator("main h1").waitFor()
      await settle(page)
      assert.equal(new URL(page.url()).hash,"")
      assert.equal(await page.evaluate(()=>window.scrollY),0)
      assert.equal(await page.locator(group+' [aria-current=page]').getAttribute("href"),path)
      await noOverflow()
    }
    const checkFaq=async (id,n)=>{
      const rows=page.locator(id+" .fl-faq > details")
      assert.equal(await rows.count(),n)
      for(const row of await rows.all()){
        await row.locator(":scope > summary").click()
        assert(await row.locator("p").isVisible())
        await row.locator(":scope > summary").click()
        assert(await row.locator("p").isHidden())
      }
    }
    await step("Two-portal header, brand portrait, course lab link, learner journey and FAQs",async()=>{
      await go("/")
      await page.locator("#programmes article").first().waitFor()
      await portalNav(false)
      for(const tag of ['meta[property="og:title"]','meta[name="twitter:title"]'])assert.equal(await page.locator(tag).getAttribute("content"),await page.title())
      assert.equal(await page.locator('link[rel="icon"]').getAttribute("href"),"/favicon.svg?v=royal-purple-20261214")
      for(const tag of ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]'])assert.match(await page.locator(tag).getAttribute("content"),/grad students and working professionals, plus campus workshops for colleges/)
      assert.equal(await page.locator("#hero h1").textContent(),"Let your work introduce you.")
      assert.equal(await page.locator("#hero h1 em").evaluate(el=>getComputedStyle(el).color),"rgb(76, 29, 149)")
      assert.equal(await page.locator("#hero .identity").textContent(),"Applied learning by Skylent")
      assert.deepEqual(await page.locator(".portal main > section").evaluateAll(es=>es.map(e=>e.id)),
        ["hero","how-it-works","modules","programmes","skylab","what-you-get","about-skylent","faqs"])
      const white="rgb(255, 255, 255)",stone="rgb(247, 248, 252)"
      assert.deepEqual(await page.locator(".portal main > section").evaluateAll(es=>es.map(e=>getComputedStyle(e).backgroundColor)),[white,stone,white,stone,white,white,white,stone])
      const actions=page.locator("#hero .portal-actions > *")
      assert.equal(await actions.first().evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(76, 29, 149)")
      assert.deepEqual(await actions.evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href"))),["/programmes",null])
      assert.equal(await page.locator('#hero a[href^="/labs"]').count(),0)
      assert.equal(await page.locator("#hero .workshop-pill").count(),0)
      assert.equal(await actions.first().locator("span").first().innerText(),"Explore Programmes →")
      if(viewport.width===390){
        const lines=await actions.evaluateAll(nodes=>nodes.map(node=>{
          const range=document.createRange()
          range.selectNodeContents(node.querySelector("span")??node)
          return {height:node.getBoundingClientRect().height, clipped:node.scrollWidth>node.clientWidth, top:node.getBoundingClientRect().top,lines:new Set([...range.getClientRects()].filter(r=>r.width>0).map(r=>Math.round(r.top))).size}
        }))
        assert(lines.every(row=>!row.clipped))
        assert(await page.locator(".fl.portal").evaluate(el=>parseFloat(getComputedStyle(el).paddingBottom)>=96))
        assert.deepEqual(lines.map(row=>row.lines),[1,1])
      }
      assert.equal(await page.locator('a[href^="/diagnostic"]').count(),0)
      assert.doesNotMatch(await page.locator("#hero").innerText(),/skill check/i)
      assert.equal(await page.locator(".fl-dossier,#video-testimonials,.portal a[href='/business']").count(),0)
      assert.deepEqual(await page.locator("#modules li h3").allTextContents(),["Start with a brief","Make a first version","Review your choices","Show what changed"])
      assert.deepEqual(await page.locator("#what-you-get h3").allTextContents(),["What goes in your portfolio?","Who will review your work?"])
      assert.equal(await page.locator('#what-you-get a[href="/verify"]').count(),1)
      assert.match(await page.locator("#about-skylent").innerText(),/Skylent Global Private Limited/)
      assert.doesNotMatch(await page.locator("#hero").innerText(),/Patia|751024|Founder’s note|Tarini Prasad/)
      assert.equal(await page.locator(".career-footer a[href='/about'],#faqs a[href='/about']").count(),2)
      const cta=await actions.first().boundingBox()
      let bottom=viewport.height
      if(viewport.width<=768){
        const nav=page.locator('.skylent-mobile-tabbar[data-brand="career-purple"] .is-active')
        await nav.waitFor({state:"visible"})
        const programmes=page.getByRole("navigation",{name:"Mobile quick navigation"}).getByRole("link").nth(1)
        assert.equal(await programmes.innerText(),"Programmes")
        assert.equal(await programmes.getAttribute("href"),"/programmes")
        assert(await programmes.evaluate(el=>el.scrollWidth<=el.clientWidth))
        assert.equal(await nav.evaluate(el=>getComputedStyle(el).color),"rgb(76, 29, 149)")
        bottom=(await page.locator(".skylent-mobile-tabbar").boundingBox()).y
      }
      assert(cta.height>=44,"Programme link must retain a usable tap target")
      if(viewport.width>820)assert(cta.y+cta.height<=bottom,"Desktop programme link fits above the fold")
      if(viewport.width===390){
        assert.equal(await page.evaluate(()=>window.scrollY),0,"Check the first viewport before scrolling")
        assert(cta.y>=0 && cta.y+cta.height+6<=bottom,"Programme link overlaps the bottom bar: "+JSON.stringify({cta,bottom}))
        const cdp=await page.context().newCDPSession(page)
        try {
          await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:{bottom:34}})
          const clearance=await page.evaluate(()=>{
            const nav=document.querySelector(".skylent-mobile-tabbar")
            const gap=el=>nav.getBoundingClientRect().top-el.getBoundingClientRect().bottom
            const skills=document.querySelector("#hero .portal-actions a")
            const initialGap=gap(skills)
            const rect=skills.getBoundingClientRect()
            const clickable=skills.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))
            skills.scrollIntoView({block:"end",behavior:"instant"})
            const skillsGap=gap(skills)
            const proof=document.querySelector(".learner-proof")
            proof.scrollIntoView({block:"end",behavior:"instant"})
            const proofGap=gap(proof.lastElementChild)
            const card=document.querySelector("#programmes article .pc-action")
            card.scrollIntoView({block:"end",behavior:"instant"})
            return {initialGap,clickable,skillsGap,proofGap,cardGap:gap(card),padding:parseFloat(getComputedStyle(document.querySelector(".fl.portal")).paddingBottom)}
          })
          assert(clearance.padding>=96+34 && clearance.initialGap>=12 && clearance.clickable && clearance.skillsGap>=6 && clearance.proofGap>=24 && clearance.cardGap>=6,
            "Keep links clear of the mobile bar with a bottom inset: "+JSON.stringify(clearance))
        } finally {
          await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:{}})
          await cdp.detach()
          await page.evaluate(()=>scrollTo({top:0,behavior:"instant"}))
        }
      }
      await noOverflow()
      const photos=page.locator("#programmes .site-photo,#modules .site-photo,#how-it-works .site-photo,#what-you-get .site-photo,#faqs .site-photo")
      assert.equal(await photos.count(),9)
      for(const image of await photos.all())assert(await image.evaluate(async img=>{img.loading="eager";await img.decode();return img.naturalWidth*9===img.naturalHeight*16}))
      await screenshot("homepage")
      await go("/programmes/analytics-sql")
      const preview=page.locator(".pc-detail .portal-frame--studio")
      assert.match(await preview.locator("code").textContent(),/FROM retail_sales/)
      assert.equal(await preview.locator("tbody tr").count(),3)
      assert.match(await preview.locator("figcaption").textContent(),/Sample project review/)
      assert(await preview.evaluate(node=>[...node.querySelectorAll("*")].every(el=>!el.clientWidth||el.scrollWidth<=el.clientWidth+1)))
      await preview.locator(".portal-dock a").click()
      await page.waitForURL(origin+"/labs/sql-practice")
      await page.locator("#public-query").waitFor()
      assert.equal(await page.getByRole("dialog").count(),0)
      await go("/")
      for(const id of ["how-it-works","programmes","what-you-get","faqs"]){
        await page.locator("#"+id).evaluate(e=>e.scrollIntoView({behavior:"instant"}))
        assert.equal((await page.locator(".portal-nav").boundingBox()).y,0)
        await screenshot(id)
      }
      await checkFaq("#faqs",5)
      await noOverflow()
    })
    await step("Programme tabs, course destinations, team and campus paths",async()=>{
      await go("/")
      await verifySurfaceTokens()
      await page.locator('#hero a[href="/programmes"]').click()
      await page.locator(".pc-filters").waitFor()
      assert.equal(new URL(page.url()).pathname,"/programmes")
      await go("/#programmes")
      await settle(page)
      const section=page.locator("#programmes")
      await section.locator(".pc-action").first().waitFor()
      async function verifyPathwayJump(){
        await settle(page)
        assert(await section.evaluate(el=>{
          const header=document.querySelector(".portal-nav").getBoundingClientRect()
          const title=el.querySelector("h2").getBoundingClientRect()
          const tabs=el.querySelector('[role="tablist"]').getBoundingClientRect()
          return title.top>=header.bottom+20 && tabs.top>=title.bottom && tabs.bottom<innerHeight
        }),"The title and tabs must clear the sticky navigation")
      }
      await verifyPathwayJump()
      for(const path of ["/?pathway=1","/#courses","/#programmes"]){
        await go(path)
        await section.locator(".pc-action").first().waitFor()
        await verifyPathwayJump()
        if(path==="/?pathway=1"){
          assert.deepEqual(await section.getByRole("tab").evaluateAll(els=>els.map(el=>el.getAttribute("aria-selected"))),["true","false","false","false"])
          assert.deepEqual(await page.getByText("Skip to content",{exact:true}).evaluateAll(els=>els.map(el=>el.getAttribute("href"))),["#main-content"])
        }
      }
      const tabs=section.getByRole("tab")
      const offer=section.locator("article")
      await offer.first().waitFor()
      assert.deepEqual(await tabs.allTextContents(),["By subject","Workshop","Career track","Degree pathways"])
      async function selectPathway(index){
        await tabs.nth(index).click()
        await tabs.nth(index).and(section.getByRole("tab",{selected:true})).waitFor()
        assert.equal(await tabs.nth(index).getAttribute("aria-selected"),"true")
        assert.equal(await section.getByRole("tab",{selected:true}).count(),1)
        assert.equal(await section.getByRole("tabpanel").getAttribute("aria-labelledby"),await tabs.nth(index).getAttribute("id"))
      }
      await selectPathway(3)
      assert.equal(await offer.locator("a").getAttribute("href"),"/education")
      assert.match(await offer.innerText(),/Planned · Admissions closed/i)
      await selectPathway(1)
      assert.equal(await offer.count(),1)
      for(const text of ["₹499","26–27 Dec 2026","Refund eligibility for live seats"])assert((await section.innerText()).includes(text),text)
      assert.equal(await offer.locator("a").getAttribute("href"),"/programmes/weekend-workshop")
      assert.equal(await offer.locator(".pc-action").innerText(),"2-Day Live Weekend Workshop")
      await selectPathway(0)
      await verifyTabs(tabs)
      assert.equal(await offer.count(),4)
      await go("/?pathway=1")
      for(const image of await offer.locator("img.site-photo").all()){
        assert(await image.evaluate(async img=>{
          const before=img.getBoundingClientRect()
          await img.decode()
          return img.loading==="eager" && before.width>0 && img.naturalWidth*9===img.naturalHeight*16 &&
            Math.abs(before.width*9/16-before.height)<1 && before.height===img.getBoundingClientRect().height
        }))
      }
      const sprints=await offer.allInnerTexts()
      assert.equal(sprints.length,5)
      assert(!sprints.some(copy=>copy.includes("Ask about dates ·")))
      assert(sprints.every(t=>/View details/.test(t)&&t.includes("₹4,999")&&!t.includes("Enrol Now")))
      await verifyPathwayJump()
      assert(sprints.some(text=>/Builder Sprint[\s\S]*₹4,999/.test(text)))
      assert.equal(await offer.locator("img.site-photo").count(),5)
      assert.equal(new Set(await offer.locator("a").evaluateAll(links=>links.map(a=>a.href))).size,5)
      await noOverflow()
      await selectPathway(2)
      assert.match(await section.innerText(),/(3|three) mock interviews/)
      assert.equal(await offer.count(),1)
      assert.match(await offer.innerText(),/₹11,999/)
      await offer.locator("a").click()
      await page.locator(".decision-strip").filter({hasText:"₹11,999"}).waitFor()
      await noOverflow()
      await go("/")
      const campusLink=section.locator(".programme-campus")
      await campusLink.evaluate(el=>el.scrollIntoView({block:"end",behavior:"instant"}))
      await settle(page)
      assert(await campusLink.evaluate(el=>{
        const helper=document.querySelector(".team-float"), a=el.getBoundingClientRect(), b=helper.getBoundingClientRect()
        return !helper.checkVisibility({visibilityProperty:true}) || a.right+6<=b.left || a.bottom+6<=b.top
      }),"Keep the campus link clear of WhatsApp")
      await campusLink.click()
      await page.locator(".campus-dock").filter({hasText:"₹499"}).waitFor()
      await go("/")
      await page.locator("#faqs a[href='/about']").click()
      await page.locator(".team-profiles").waitFor()
      assert.match(await page.locator("main").innerText(),/Tarini Prasad Tripathy/)
      assert.deepEqual(await page.locator(".leadership h3").allTextContents(),["Tarini Prasad Tripathy","Durga Prasad Tripathy"])
      assert.deepEqual(await page.locator(".leadership p").allTextContents(),["Founder & Managing Director","Co-Founder & Director"])
      assert.match(await page.locator(".about-company address").innerText(),/Patia, Bhubaneswar, Odisha 751024/)
      assert.equal(await page.locator('.about-company address a[href="mailto:support@skylent.live"]').count(),1)
      assert.equal(await page.locator('.about-company address a[href="tel:+916370044001"]').count(),1)
      assert.deepEqual(await page.locator(".about-company .portal-actions a").evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href"))),["/programmes","/colleges"])
      assert.equal(await page.locator("h1").innerText(),"About Skylent")
      assert.equal(await page.locator(".rubric-panel dt").count(),5)
      await go("/team?from=qa")
      await page.waitForURL(origin+"/about?from=qa")
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),"https://skylent.live/about")
      await noOverflow()
      await go("/")
      for(const path of ["/programmes","/tracks","/certifications"]){
        await page.locator('.career-footer a[href="'+path+'"]').click()
        await page.waitForURL(origin+path)
        await page.locator(path==="/certifications"?".pc-cert-empty":".pc-list .pc-card:visible").first().waitFor()
        await settle(page)
        await noOverflow()
        if(path==="/certifications"){
          assert.equal(await page.locator(".pc-filters,.pc-request").count(),0)
          assert.doesNotMatch(await page.locator("main").innerText(),/internship project|B.Tech/)
          assert.equal(await page.locator('.pc-cert-empty a[href="/programmes"]').count(),1)
          await verifyWhatsApp(page.locator(".pc-cert-empty"))
          assert(await page.locator(".pc-cert-empty").evaluate(el=>el.offsetWidth===el.parentElement.clientWidth))
          await go("/sprint?track=deployment#internship-sprint")
          await page.waitForURL(origin+"/sprint?track=deployment#internship-sprint")
          const section=page.locator("#internship-sprint")
          await page.getByText("Sales not open yet — no seat reserved",{exact:true}).waitFor()
          await settle(page)
          assert.match(await section.innerText(),/does not award degrees or academic credit/)
          assert(await section.evaluate(el=>el.getBoundingClientRect().top>=95&&el.getBoundingClientRect().top<innerHeight))
          await verifyWhatsApp(section)
          assert.equal(await page.locator('#sprint-payment,a[href^="/checkout"]').count(),0)
          await noOverflow()
          await screenshot("internship-enquiry")
        }else{
          const expected=fixture.programmesV2.filter(p=>path==="/programmes"?p.type!=="campus_bootcamp":p.type==="career_track")
          assert.deepEqual(await page.locator(".pc-card h3").allTextContents(),expected.map(programmeTitle))
          if(path==="/tracks"){
            assert.equal(await page.locator(".pc-filters").count(),0)
            if(viewport.width>680)assert(await page.locator(".pc-cards").evaluate(grid=>getComputedStyle(grid).gridTemplateColumns.split(" ").length===2))
          }
        }
        await go("/")
      }
    })
    await step("The studio follows the selected subject, programme and published curriculum",async()=>{
      await go("/")
      for(const row of fixture.programmesV2.filter(p=>p.type==="skill_course" && p.tuition_slot!=="workshop")){
        await page.locator(".subject-grid button").filter({hasText:row.category}).click()
        await page.getByRole("heading",{name:"Inside "+row.category+".",exact:true}).waitFor()
        const panel=page.locator("#module-preview")
        const select=panel.getByRole("combobox")
        if(await select.count())await select.selectOption(row.slug)
        await panel.getByRole("heading",{name:programmeTitle(row),exact:true}).waitFor()
        assert.equal(await panel.locator(".portal-button").first().getAttribute("href"),"/programmes/"+row.slug)
        await panel.getByText("View module outline",{exact:true}).click()
        assert.deepEqual(await panel.locator("ol li").allTextContents(),row.curriculum_modules.map(m=>m.title))
        assert((await panel.innerText()).includes(row.capstone_project.title))
        assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        await noOverflow()
      }
      await screenshot("module-studio")
    })
    await step("Filter published skills and inspect all five curriculum and project records",async()=>{
      await go("/")
      await visit("/programmes")
      const search=page.getByRole("searchbox")
      async function findSkill(term){
        await search.focus()
        await search.press("ControlOrMeta+a")
        await search.press("Backspace")
        await page.waitForURL(url=>!url.searchParams.has("q"))
        await settle(page)
        await search.fill(term)
        await page.waitForURL(url=>url.searchParams.get("q")===term)
        await settle(page)
      }
      for(const [term,slug] of [["fullstack","full-stack-engineering"],["FULL-stack","full-stack-engineering"],[" full   stack ","full-stack-engineering"],["gen ai","analytics-generative-ai"],["genai","analytics-generative-ai"],["sql","analytics-sql"],["figma","product-management-foundations"]]){
        await findSkill(term)
        await page.locator('.pc-card a[href="/programmes/'+slug+'"]').waitFor()
      }
      await findSkill("digital marketing")
      await page.getByText("No programmes match your filters").waitFor()
      assert.equal(await page.locator(".pc-waitlist").count(),0)
      const login=new URL(await page.locator(".portal-contact-actions a:first-child").getAttribute("href"),origin)
      assert.equal(login.searchParams.get("returnTo"),"/programmes?q=digital+marketing")
      await noOverflow()
      await page.getByRole("button",{name:"Reset filters"}).click()
      await page.getByText("7 published programmes",{exact:true}).waitFor()
      await search.fill("React")
      await page.getByText("1 published programme",{exact:true}).waitFor()
      await page.locator('.pc-card a[href="/programmes/full-stack-engineering"]').waitFor()
      assert.equal(await page.locator(".pc-card").count(),1)
      await search.fill("")
      await page.getByText("7 published programmes",{exact:true}).waitFor()
      if(await page.locator(".pc-filter-toggle[aria-expanded=false]").isVisible())await page.locator(".pc-filter-toggle").click()
      await page.getByLabel("Category",{exact:true}).selectOption("Full Stack")
      await page.getByText("1 published programme",{exact:true}).waitFor()
      assert.equal(await page.locator(".pc-card").count(),1)
      await page.getByLabel("Category",{exact:true}).selectOption("")
      await page.getByText("7 published programmes",{exact:true}).waitFor()
      for(const [audience,count] of [["College Student",5],["Graduate",7],["Working Pro",6]]){
        await page.getByLabel("Audience",{exact:true}).selectOption(audience)
        await page.waitForURL(url=>url.searchParams.get("audience")===audience)
        await page.locator(".pc-results [role=status]").filter({hasText:`Showing ${count} recommended`}).waitFor()
        assert.equal(await page.locator(".pc-card").count(),count)
        assert(await page.getByRole("button",{name:"Show all 7 programmes"}).isVisible())
      }
      await page.getByLabel("Audience",{exact:true}).selectOption("")
      await page.getByText("7 published programmes",{exact:true}).waitFor()
      await screenshot("skill-catalogue")
      for(const row of fixture.programmesV2.filter(p=>p.type==="skill_course")){
        // Workshops have the same canonical detail and discovery flow as all other cards.
        await page.locator('.pc-card a[href="/programmes/'+row.slug+'"]').click()
        await page.waitForURL(origin+"/programmes/"+row.slug)
        await page.locator(".pc-detail").waitFor()
        assert.equal(await page.locator("h1").textContent(),programmeTitle(row))
        assert.equal(await page.locator(".course-weeks summary").count(),row.curriculum_modules.length)
        assert.deepEqual(await page.locator(".pc-detail .studio-tools span").allTextContents(),[...new Set([...row.tools_stack,...(row.slug==="product-management-foundations"?["Figma"]:[])])])
        assert.equal(await page.locator(".course-project-title").innerText(),row.capstone_project.title)
        assert.match(await page.locator("main").innerText(),/Employment is not guaranteed/)
        for(const role of row.target_roles)assert((await page.locator("main").innerText()).includes(role))
        for(const img of await page.locator("main img").all())await img.evaluate(i=>{i.loading="eager";return i.decode()})
        const last=page.locator(".course-weeks details").last()
        await last.locator("summary").click()
        assert((await last.innerText()).includes(row.curriculum_modules.at(-1).deliverable))
        await page.locator(".pc-faq summary").first().click()
        assert(await page.locator(".pc-faq details p").first().isVisible())
        await verifyWhatsApp(page.locator(".course-pricing"))
        await noOverflow()
        assert.equal(await page.locator(".pc-detail a.pc-link").first().getAttribute("href"),"/programmes#offer-"+row.slug)
        await page.goBack()
        await page.locator(".pc-card").first().waitFor()
      }
      await visit("/tracks")
      assert.match(await page.locator("main").innerText(),/three mock interviews/)
      await visit("/certifications")
      await visit("/skylab")
    })
    await step("Decided specialization URLs show exactly one published curriculum and safe enrolment CTA",async()=>{
      for(const [track,slug] of Object.entries({"data-analytics":"analytics-sql","data-analytics-genai":"analytics-generative-ai","full-stack":"full-stack-engineering","product-management":"product-management-foundations"})){
        const row=fixture.programmesV2.find(p=>p.slug===slug)
        await go("/programmes?track="+track)
        await page.locator("[data-track-enrol]").first().waitFor()
        assert.equal(await page.locator("main h1").textContent(),programmeTitle(row))
        assert.equal(await page.locator("main .course-weeks summary").count(),row.curriculum_modules.length)
        assert.equal(await page.locator("main .course-project-title").textContent(),row.capstone_project.title)
        const labs={"data-analytics-genai":"generative-ai","full-stack":"full-stack-web","product-management":"product-management"}
        assert.equal(await page.locator(".course-workspace").getAttribute("href"),
          labs[track]?"/labs?track="+labs[track]+"&samples=1":"/labs/sql-practice")
        assert.equal(await page.locator("button[data-track-enrol]").count(),3)
        assert((await page.locator("button[data-track-enrol]").allTextContents()).every(t=>t==="Get batch updates"))
        assert.equal(await page.locator(".pc-card").count(),0)
        assert.equal(await page.locator(".portal-nav a[href='/sprint']").count(),1)
        // The "Other programmes" cross-sell names other courses on purpose; everything else must stay on this one.
        const ownCopy=await page.locator("main").evaluate(el=>{const clone=el.cloneNode(true);clone.querySelector("#more")?.remove();return clone.textContent})
        for(const other of fixture.programmesV2.filter(p=>p.slug!==slug&&p.type==="skill_course"))assert(!ownCopy.includes(other.title),"Leaked "+other.title)
        await verifyWhatsApp(page.locator(".pricing-card"))
        assert.equal(await page.locator('a[href^="/checkout"]').count(),0)
        await noOverflow()
        await screenshot("track-"+track)
      }
      await go("/programmes?track=unknown")
      await page.getByRole("heading",{name:"Specialization unavailable"}).waitFor()
      assert.equal(await page.locator("[data-track-enrol],.pc-card").count(),0)
      await go("/education")
      await page.locator(".degree-intro").getByText("Planned · Partner TBA",{exact:true}).waitFor()
      assert.equal(await page.locator('a[href^="/checkout"]').count(),0)
    })
    if (viewport.width === 390 || viewport.width === 1440) {
      const routes = [
        ...["data-analytics", "data-analytics-genai", "full-stack", "product-management"].map(track => "/programmes?track=" + track),
        "/programmes/full-career-track", "/programmes/weekend-workshop", "/programmes/builder-sprint",
        "/sprint", "/sprint?track=deployment",
      ]
      for (const path of routes) {
        await step("Closed enrolment consent fits and toggles without a submission on " + path, async () => {
          const requests = item.apiRequests.length
          await go(path)
          if(path.startsWith("/programmes/"))assert.equal(page.url(),origin+path)
          if(path.endsWith("/full-career-track"))assert.equal(await page.locator(".mentor-roster dt").count(),5)
          if(path.startsWith("/sprint")){
            assert.equal(await page.getByText(/Apply to Mentor/).count(),0)
            assert.equal(await page.locator(".sprint-questions details").count(),5)
            assert.equal(await page.locator(".sprint-sample").count(),1)
          }
          const sizes = await checkEnrolmentRequest(page)
          assert(item.apiRequests.slice(requests).every(request => request.method === "GET"))
          return sizes
        })
      }
    }
    await step("Read-only SQL worker returns practice data and PR review has annotated changes",async()=>{
      await go("/skylab")
      const lab=page.locator("#skylab")
      assert.doesNotMatch(await lab.innerText(),/04 \/ Inside SkyLab/i)
      await lab.scrollIntoViewIfNeeded()
      assert.equal(await lab.locator("textarea").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(10, 10, 13)")
      assert.equal(await lab.locator('[data-token="keyword"]').first().textContent(),"SELECT")
      assert.deepEqual(await lab.locator("a").evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href"))),["/labs/sql-practice","/labs"])
      await lab.locator("tbody tr").first().waitFor()
      assert.deepEqual(await lab.locator("tbody tr").first().locator("td").allTextContents(),["South","43","207"])
      await checkSkyLabContrast(page)
      const initialRows=await lab.locator("tbody td").allTextContents()
      assert.equal(initialRows.filter((_,i)=>i%3===1).reduce((sum,n)=>sum+Number(n),0),166)
      assert.match(await lab.innerText(),/RETAIL_SALES.SQL/)
      await lab.getByRole("button",{name:/Run query/}).click()
      // Surface a worker startup error immediately instead of timing out on a missing row.
      const result = lab.locator("tbody tr, [role=alert]").first()
      await result.waitFor()
      assert.equal(await result.getAttribute("role"), null, await result.innerText())
      assert.deepEqual(await lab.locator("tbody td").allTextContents(),initialRows)
      await screenshot("live-sql")
      await lab.locator("textarea").fill("SELECT COUNT(*) AS orders FROM retail_sales")
      await lab.getByRole("button",{name:/Run query/}).click()
      await lab.getByRole("cell",{name:"180"}).waitFor()
      await lab.locator("textarea").fill("SELECT 1; SELECT 2")
      await lab.getByRole("button",{name:/Run query/}).click()
      await lab.getByRole("alert").filter({hasText:"one query at a time"}).waitFor()
      await tab("Structured Mentor Review").click()
      assert.equal(await lab.locator("code[data-change='+']").count(),2)
      assert.equal(await lab.locator("code[data-change='-']").count(),1)
      assert.match(await lab.innerText(),/Line 2 · Count units/)
      assert.match(await lab.innerText(),/Line 4 · Exclude returns/)
      assert.match(await lab.innerText(),/RETAIL_SALES.SQL/)
      await noOverflow()
      await checkSkyLabContrast(page)
      await screenshot("senior-review")
      await tab("Live SQL Lab").click()
      await lab.locator("tbody tr").first().waitFor()
    })
    if(viewport.width===1366||viewport.width===390)await step("All three CMS prices require a matching PayU quote",async()=>{
      const rows=fixture.programmesV2
      const full=rows.find(p=>p.tuition_slot==="full")
      const originalDates=rows.map(row=>row.next_batch_date)
      try{
        full.checkout_kind="course"
        full.checkout_slug="full-stack-web"
        const target={...fixture.courses.data[0],slug:full.checkout_slug,enrollable:true,mode:"Live online",duration:"12 weeks"}
        fixture.courses.data.push(target)
        for(const row of rows.filter(p=>["workshop","builder","full"].includes(p.tuition_slot))){
          row.next_batch_date=new Date(Date.now()+7*86400000).toISOString().slice(0,10)
          const slug=row.checkout_slug
          const quote={slug,title:row.title,price:row.fee_inr-1,tier:row===full?"flagship":"certificate"}
          fixture.careerQuotes={[slug]:quote}
          fixture.foundingQuote=quote
          const pricing = page.locator(row===full?".course-pricing":"#updates")
          await go(row===full?"/programmes/"+row.slug:row.tuition_slot==="workshop"?"/sprint":"/sprint?track=deployment")
          await verifyWhatsApp(pricing)
          assert.equal(await page.locator('a[href^="/checkout"]').count(),0)
          quote.price=row.fee_inr
          const start=row.next_batch_date?Date.parse(row.next_batch_date+"T05:00:00Z"):Date.now()+86400000
          const batch={slug,description:"Browser test only",hostName:"Fixture host",eventType:"WORKSHOP",status:"PUBLISHED",isOnline:true,
            startTime:new Date(start).toISOString(),endTime:new Date(start+7200000).toISOString(),foundingFee:row.fee_inr,
            capacity:20,spotsRemaining:0,courseSlug:slug,foundingCheckoutOpen:false}
          fixture.foundingEvent=batch
          fixture.careerBatches=[batch]
          await Promise.all([page.waitForResponse(r=>r.url().includes("/api/v1/events")),page.reload({waitUntil:"domcontentloaded"})])
          await settle(page)
          await verifyWhatsApp(pricing)
          assert.equal(await page.locator('a[href^="/checkout"]').count(),0)
          batch.foundingCheckoutOpen=true
          batch.spotsRemaining=8
          if(row===full){
            target.duration="6 weeks"
            await Promise.all([page.waitForResponse(r=>r.url().includes("/catalog/courses/"+slug)),page.reload({waitUntil:"domcontentloaded"})])
            await settle(page)
            await verifyWhatsApp(pricing)
            assert.equal(await page.locator('a[href^="/checkout"]').count(),0)
            target.duration="12 weeks"
          }
          await page.reload({waitUntil:"domcontentloaded"})
          const link=page.locator(row===full?'.pc-detail a[href^="/checkout"]':'#sprint-payment a[href^="/checkout"]')
          await link.waitFor({timeout:20000})
          assert.equal(await link.getAttribute("href"),"/checkout?kind="+row.checkout_kind+"&slug="+slug)
          await link.click()
          await page.waitForURL("**/checkout?*")
          // The course title can still be visible while the checkout quote loads.
          const order=page.locator(".order-main")
          await order.getByRole("heading",{level:1,name:row.title,exact:true}).waitFor()
          assert.equal(await order.locator(".programme-fee").innerText(),"₹"+row.fee_inr.toLocaleString("en-IN"))
          await noOverflow()
        }
      }finally{
        rows.forEach((row,i)=>row.next_batch_date=originalDates[i])
        full.checkout_kind=null;full.checkout_slug=null
        fixture.courses.data.pop()
        delete fixture.careerQuotes;delete fixture.foundingQuote;delete fixture.careerBatches;delete fixture.foundingEvent
      }
    })
    await step("Empty programme and course results offer a reset without unrelated tracks",async()=>{
      for(const path of ["/programmes","/courses"]){
        await go(path)
        await page.locator(".pc-filters input").fill("Digital Marketing")
        await page.getByText("No programmes match your filters").waitFor()
        assert.equal(await page.locator(".pc-waitlist,.pc-request").count(),0)
        await page.getByRole("button",{name:"Reset filters"}).click()
        await page.locator(".pc-card").first().waitFor()
        await noOverflow()
      }
    })
    await step("A newly published listing updates without a deploy and failed reads never invent listings",async()=>{
      const custom={...fixture.programmesV2[0],id:"new-skill",slug:"digital-marketing-mastery",title:"Digital Marketing Mastery",category:"Digital Marketing",tuition_slot:null,checkout_kind:null,checkout_slug:null,status:"draft"}
      fixture.programmesV2.push(custom)
      try{
        await go("/courses")
        assert.equal(await page.locator('.pc-card a[href="/programmes/digital-marketing-mastery"]').count(),0)
        custom.status="published"
        await page.evaluate(()=>window.dispatchEvent(new Event("focus")))
        await page.getByRole("link",{name:custom.title,exact:true}).waitFor()
        if(await page.locator(".pc-filter-toggle[aria-expanded=false]").isVisible())await page.locator(".pc-filter-toggle").click()
        const categories=await page.getByLabel("Category",{exact:true}).locator("option").allTextContents()
        assert.deepEqual(categories,["All categories","Data & AI","Full Stack","Product","Career Tracks","Digital Marketing"])
        await page.getByRole("link",{name:custom.title,exact:true}).click()
        await page.locator(".pc-detail").waitFor()
        await page.reload({waitUntil:"domcontentloaded"})
        await page.locator(".pc-detail").waitFor()
        assert.equal(await page.locator("h1").innerText(),custom.title)
        fixture.catalogueUnavailable=true
        await go("/courses")
        await page.getByRole("button",{name:"Try again"}).waitFor()
        assert.equal(await page.locator(".pc-card").count(),0)
        fixture.catalogueUnavailable=false
        await page.getByRole("button",{name:"Try again"}).click()
        await page.locator(".pc-card").first().waitFor()
      }finally{fixture.programmesV2.pop();fixture.catalogueUnavailable=false}
    })
    if([390,1366,1440].includes(viewport.width)) await step("Approved CMS profiles reveal the founder portrait and industry mentor row",async()=>{
      const original=fixture.site.data.content.mentors.cards
      const makeProfile=(id,name)=>({id,name,role:"Fixture role",bio:"Synthetic verification fixture only.",image:{src:"/skylent-purple-mark.svg",alt:"Fixture image"},link:{label:"LinkedIn",href:"https://www.linkedin.com/in/"+id}})
      try{
        fixture.site.data.content.mentors.cards=[...original,makeProfile("founder-tarini","Tarini Prasad Tripathy"),makeProfile("industry-mentor-one","Fixture mentor one"),makeProfile("industry-mentor-two","Fixture mentor two")]
        await go("/")
        await page.locator("#industry-mentors").waitFor({state:"visible"})
        assert.equal(await page.locator("#industry-mentors article").count(),2)
        await go("/sprint")
        await page.locator(".sprint-mentors").waitFor()
        assert.equal(await page.locator(".sprint-mentors article").count(),3)
        await go("/programmes/analytics-sql")
        await page.locator(".mentor-roster").waitFor()
        assert.equal(await page.locator(".mentor-roster article").count(),2)
        assert.equal(await page.locator(".mentor-roster a[href*=linkedin]").count(),2)
        await go("/about")
        await page.locator(".leadership img").waitFor()
        assert.equal(await page.locator(".leadership img").count(),1)
        assert.equal(await page.locator(".leadership article").count(),2)
        assert.equal(await page.locator(".mentor-roster article").count(),2)
        await noOverflow()
      }finally{fixture.site.data.content.mentors.cards=original}
      await go("/")
      await page.locator("#industry-mentors").waitFor({state:"detached"})
    })
    await step("Free diagnostic captures consent and computes a twelve-question result",async()=>{
      await go("/diagnostic")
      await verifySurfaceTokens()
      await screenshot("diagnostic")
      await page.locator(".portal-check button").first().click()
      await page.getByRole("button",{name:"Back",exact:true}).click()
      assert.equal(await page.locator(".portal-check progress").getAttribute("value"),"0")
      for (const [answers,fee,path] of [
        [[1,0,1],"₹499","/programmes/weekend-workshop"], [[0,0,1],"₹499","/programmes/weekend-workshop"], [[0,2,1],"₹4,999","/programmes/builder-sprint"],
        [[0,2,0],"₹11,999","/programmes/full-career-track"]
      ]) {
        for(const answer of answers)await page.locator(".portal-check button").nth(answer).click()
        const tier=page.locator(".check-tier")
        await tier.waitFor()
        assert((await tier.innerText()).includes(fee))
        assert.equal(await page.locator(".challenge-link").getAttribute("href"),"/labs/sql-practice")
        assert.equal(await tier.locator("a").getAttribute("href"),path)
        // At 320px the CTA can replace the last answer directly under the pointer.
        await page.mouse.move(0,0)
        assert.equal(await tier.locator("a").evaluate(async el=>{
          await Promise.all(el.getAnimations().map(animation=>animation.finished))
          return getComputedStyle(el).backgroundColor
        }),"rgb(76, 29, 149)")
        assert.equal(await page.locator(".portal-check progress").getAttribute("value"),"3")
        await noOverflow()
        await page.getByRole("button",{name:"Try again",exact:true}).click()
      }
      for(const answer of [0,2,0])await page.locator(".portal-check button").nth(answer).click()
      await page.locator(".check-tier a").click()
      await page.locator(".pc-detail h1").filter({hasText:"12-Week Full Career Track"}).waitFor()
      await page.goBack()
      await page.locator(".check-tier a").waitFor()
      assert.match(await page.locator(".portal-check").innerText(),/3 of 3 correct/)
      assert.match(await page.locator(".check-tier").innerText(),/Request only/)
      await page.locator('a[href="/diagnostic?mode=full"]').click()
      await page.locator(".fl-lead").waitFor()
      await screenshot("diagnostic-full")
      await page.locator("main").getByLabel("Full name",{exact:true}).fill("Fixture learner")
      await page.locator("main").getByLabel("Email",{exact:true}).fill("fixture-learner@example.test")
      await page.getByLabel("Mobile number",{exact:true}).fill("5555550100")
      await page.getByLabel("College / role",{exact:true}).fill("Fixture college")
      await page.locator(".fl-lead input[type=checkbox]").check()
      await page.getByRole("button",{name:/Start 15-minute diagnostic/}).click()
      await page.locator(".fl-question-options button").first().waitFor()
      assert.equal(item.foundingLeadBodies.length,1)
      assert.equal(item.foundingLeadBodies[0].kind,"enquiry")
      assert.equal(item.foundingLeadBodies[0].consent?.accepted,true)
      const correct=[1,2,0,0,1,2,1,2,0,0,1,2]
      for(let i=0;i<correct.length;i++){
        await page.locator(".fl-question-options button").nth(correct[i]).click()
        await page.getByRole("button",{name:i===correct.length-1?/See my feedback/:/Next question/}).click()
      }
      assert.equal(await page.locator(".fl-panel h2").innerText(),"12 of 12 correct")
      assert.equal(await page.locator(".fl-review-list details").count(),12)
      await page.getByText("Practice result saved. Reference:",{exact:false}).waitFor()
      const completion=item.foundingLeadBodies.find(body=>body.diagnostic)
      assert.deepEqual(completion.diagnostic.answers,correct)
      assert.equal(completion.diagnostic.version,"founding-practice-v1")
      assert.equal(completion.consent?.policyVersion,"2026-12-18")
      await noOverflow()
      await screenshot("diagnostic-result")
    })
    await step("Refund terms cover every live tier and campus seats while retaining other rights",async()=>{
      for(const path of ["/refund","/refund-policy"]){
        const response=await page.request.get(origin+path,{maxRedirects:0})
        assert.equal(response.status(),301)
        assert.equal(response.headers().location,"/terms#enrolment")
      }
      await go("/")
      const refund=page.locator("footer").getByRole("link",{name:"Refund Policy"})
      assert.equal(await refund.getAttribute("href"),"/terms#enrolment")
      await refund.click()
      await page.waitForURL(origin+"/terms#enrolment")
      const section=page.locator(".lg-doc #enrolment")
      await section.waitFor()
      assert.equal(await page.locator(".lg-updated").innerText(),"Last updated 18 December 2026")
      async function verifyGrievance(){
        const grievance=await page.locator("#grievance").innerText()
        for(const text of ["Durga Prasad Tripathy","Co-Founder & Director (Grievance Officer)","support@skylent.live","ceo@skylent.in","48 hours","30 days","Skylent Global Private Limited","Patia, Bhubaneswar, Odisha 751024, India"])assert(grievance.includes(text),text)
      }
      await verifyGrievance()
      const terms=await section.innerText()
      assert(terms.includes("Admin authorisation"))
      for(const text of ["24-hour full refund guarantee","₹499 2-Day Live Weekend Workshop","₹4,999 6-Week Live Builder Sprint","₹11,999 12-Week Full Career Track","₹499 on-campus AI & Data Bootcamp","within 24 hours of Session 1","100% refund, no questions asked","If Skylent cancels the batch","does not limit your rights","within 7 calendar days","less than 20%","have not claimed a certificate","Self-paced Product Management (₹6,999)","5–7 business days"])assert(terms.includes(text),text)
      await noOverflow()
      await page.locator(".lg-switch a[href='/privacy']").click()
      await page.waitForURL("**/privacy")
      await verifyGrievance()
      await page.locator('.lg-switch a[href="/privacy"][aria-current="page"]').waitFor()
      assert.equal(await page.locator(".lg-updated").innerText(),"Last updated 18 December 2026")
    })
    await step("Closed direct checkout offers free updates without a missing quote",async()=>{
      for(const [slug,fee] of [["founding-applied-work-sprint","₹499"],["founding-live-business-deployment","₹4,999"]]){
        const response=await page.goto(origin+"/checkout?kind=workshop&slug="+slug)
        assert.equal(response.status(),200)
        await page.locator(".closed-batch").waitFor()
        assert.match(await page.locator("main").innerText(),/Registrations are currently closed/i)
        assert((await page.locator("main").innerText()).includes(fee))
        assert.equal(await page.locator("main form").count(),1)
        await noOverflow()
      }
    })
    await step("Unconfirmed founding batches cannot take payment",async()=>{
      await go("/sprint?track=applied")
      await verifySurfaceTokens()
      assert.match(await page.locator(".sprint-hero h1").textContent(),/retail data mini-app with SQL/i)
      await page.getByText("Sales not open yet — no seat reserved",{exact:true}).waitFor()
      assert.equal(await page.locator('a[href^="/checkout"]').count(),0)
      await verifyWhatsApp(page.locator(".fl-lead"))
      assert.match(await page.locator(".sprint-hero .batch-timing").innerText(),/₹499/)
      await noOverflow()
      const switcher=page.locator(".fl-track-tabs a")
      await verifyTabs(switcher)
      assert.deepEqual(await switcher.allTextContents(),["2-Day Weekend Workshop","6-Week Builder Sprint"])
      assert.deepEqual(await page.locator(".sprint-tools strong").allTextContents(),["PostgreSQL / SQL","GitHub","SkyLab Workspace","Retail Datasets"])
      assert.equal(await page.locator(".sprint-tools ul").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length),viewport.width>800?4:2)
      assert.equal(await page.locator(".certificate-header span").innerText(),"SAMPLE PREVIEW")
      assert.match(await page.locator(".sprint-sample").innerText(),/SQL · Data Reconciliation · Shareable Project Portfolio/)
      assert.equal(await page.locator(".certificate-issuer strong").innerText(),"Skylent Global Private Limited")
      await screenshot("applied-sprint")
      if([390,1440].includes(viewport.width)){
        await inspect(".sprint-options","sprint-actions")
        assert(await page.locator(".sprint-options").evaluate(row=>{
          const [a,b]=[...row.children].map(n=>n.getBoundingClientRect())
          return a.width>0 && (matchMedia("(max-width: 800px)").matches ? b.width===0 : b.x-a.right>=16 || b.y-a.bottom>=12)
        }))
        const helper=page.locator(".team-float")
        await page.evaluate(()=>scrollTo({top:0,behavior:"instant"}))
        if(viewport.width===390){
          assert(await helper.isHidden())
          assert.equal(await page.locator('.career-header a[href*="wa.me"]:visible').count(),1)
        }else{
          await helper.waitFor()
          await page.evaluate(()=>scrollTo({top:400,behavior:"instant"}))
          await settle(page)
          const sticky=page.locator(".sprint-hero #updates")
          assert.equal(await sticky.evaluate(el=>getComputedStyle(el).position),"sticky")
          const bounds=await sticky.boundingBox()
          const hero=await page.locator(".sprint-hero").boundingBox()
          assert(Math.abs(bounds.y-Math.min(96,hero.y+hero.height-bounds.height))<2)
        }
        await inspect(".build-examples","workshop-projects")
        await checkSkyLabContrast(page)
        assert(await helper.evaluate(el=>{
          if (getComputedStyle(el).visibility==="hidden") return true
          const box=el.getBoundingClientRect()
          return [...document.querySelectorAll(".tc, [role=tablist], .skylent-mobile-tabbar")].every(node=>{
            const rect=node.getBoundingClientRect()
            return rect.top>=box.bottom||rect.bottom<=box.top||rect.right<=box.left||rect.left>=box.right
          })
        }))
        assert.match(await printed(".sheet-download"),/orders and refunds/)
      }
      await page.locator(".fl-track-tabs").getByRole("link",{name:/Builder Sprint/}).click()
      await page.waitForURL(url=>url.searchParams.get("track")==="deployment")
      await page.locator(".sprint-hero h1").filter({hasText:"6-Week Live Builder Sprint"}).waitFor()
      await page.getByText("Sales not open yet — no seat reserved",{exact:true}).waitFor()
      await verifyWhatsApp(page.locator(".fl-lead"))
      assert.match(await page.locator(".sprint-hero .batch-timing").innerText(),/₹4,999/)
      assert.equal(await page.locator('a[href^="/checkout"]').count(),0)
      await noOverflow()
      await verifyTabs(page.locator(".fl-track-tabs a"))
      await screenshot("deployment")
    })
    if(viewport.width===1366||viewport.width===390)await step("Only matched fee and confirmed published batch expose checkout",async()=>{
      const slug="founding-applied-work-sprint"
      fixture.foundingQuote={slug,title:"Fixture applied sprint",price:99}
      await go("/sprint?track=applied")
      await page.getByText("Sales not open yet — no seat reserved",{exact:true}).waitFor()
      assert.equal(await page.locator('a[href^="/checkout"]').count(),0)
      fixture.foundingQuote.price=499
      fixture.foundingEvent={slug,title:"Fixture applied sprint",status:"PUBLISHED",foundingFee:499,foundingCheckoutOpen:true,hostName:"Fixture mentor",description:"Synthetic batch for test only",startTime:new Date(Date.now()+86400000).toISOString(),endTime:new Date(Date.now()+172800000).toISOString(),isOnline:true,location:null}
      await page.reload({waitUntil:"domcontentloaded"})
      const direct=page.locator(".sprint-hero [data-track-enrol]")
      await direct.waitFor()
      assert.equal(await direct.innerText(),"Enrol Now · ₹499 →")
      assert.equal(await direct.getAttribute("href"),"/checkout?kind=workshop&slug="+slug)
      const checkout=page.locator("#sprint-payment")
      const pay=checkout.getByRole("button",{name:/Pay ₹499 via PayU/})
      await pay.waitFor()
      assert(await pay.isDisabled(),"Consent required before direct PayU")
      await checkout.getByLabel("Full name",{exact:true}).fill("Fixture guest")
      await checkout.getByLabel("Email",{exact:true}).fill("fixture-guest@example.test")
      await checkout.getByLabel("Mobile number",{exact:true}).fill("5555550100")
      assert.match(await checkout.innerText(),/100% no-questions-asked refund/)
      await checkout.locator("input[type=checkbox]").check()
      await screenshot("confirmed-batch-fixture")
      await pay.click()
      await checkout.getByText("Synthetic payment unavailable",{exact:true}).waitFor()
      const order=fixture.guestOrders.at(-1)
      assert.equal(order.targetSlug,slug);assert.equal(order.amount,499);assert.equal(order.guestEmail,"fixture-guest@example.test");assert.equal(order.consent.accepted,true)
      await checkout.getByRole("link",{name:/Open full checkout/}).click()
      await page.locator("#checkout-name").waitFor()
      assert.equal(await page.getByRole("button",{name:/Proceed to PayU/}).count(),1)
      await screenshot("guest-checkout-fixture")
      // Repeat direct UI for the flagship fee without sending any external payment.
      const deployment="founding-live-business-deployment"
      fixture.foundingQuote={slug:deployment,title:"Fixture deployment",price:4999}
      fixture.foundingEvent={...fixture.foundingEvent,slug:deployment,title:"Fixture deployment",foundingFee:4999}
      await go("/sprint?track=deployment")
      const second=page.locator("#sprint-payment")
      const flagshipPay=second.getByRole("button",{name:/Pay ₹4,999 via PayU/})
      await flagshipPay.waitFor()
      await second.getByLabel("Full name",{exact:true}).fill("Fixture guest")
      await second.getByLabel("Email",{exact:true}).fill("fixture-guest@example.test")
      await second.getByLabel("Mobile number",{exact:true}).fill("5555550100")
      await second.locator("input[type=checkbox]").check()
      await flagshipPay.click()
      await second.getByText("Synthetic payment unavailable",{exact:true}).waitFor()
      assert.equal(fixture.guestOrders.at(-1).amount,4999)
      assert.equal(fixture.guestOrders.at(-1).targetSlug,deployment)
      await noOverflow();await screenshot("deployment-checkout-fixture")
    })
    await step("College proposal and zero-fee enquiry are usable",async()=>{
      await go("/")
      await page.locator('.portal-strip a[href="/colleges"]').click()
      await page.waitForURL("**/colleges")
      await page.locator(".campus-dock").waitFor()
      await verifyPortalMeta(true)
      await page.reload({waitUntil:"domcontentloaded"})
      await page.locator(".campus-dock").waitFor()
      await settle(page)
      await portalNav(true)
      assert.deepEqual(await page.locator(".portal main > section").evaluateAll(es=>es.map(e=>e.id)),["hero","campus-preview","campus-programmes","campus-value","campus-questions"])
      assert.deepEqual(await page.locator("#campus-value article h3").allTextContents(),["What Your College Gets","What Every Student Walks Away With"])
      assert.equal(await page.locator("#campus-value article li").count(),9)
      assert.match(await page.locator("#campus-value").innerText(),/₹500 credit toward the 6-week sprint when the next cohort opens/)
      assert.equal(await page.locator(".report-structure dt").count(),4)
      assert.equal(await page.locator(".fl h1").textContent(),"Campus partnerships for hands-on learning.")
      const intro=await page.locator("#hero").textContent()
      for(const term of ["₹0","₹499","72-hour campus rollout","Department-wise TPO & NAAC Skill Report","Optional registration","Explore bootcamps","Schedule a call"])assert(intro.includes(term),term)
      assert.equal(await page.locator("#hero .campus-title").evaluate(el=>getComputedStyle(el).textWrapStyle),"balance")
      const orphan=await page.locator("#hero .campus-title > span").evaluate(node=>{
        const word=document.createRange()
        word.selectNodeContents(node.firstChild)
        const phrase=document.createRange()
        phrase.selectNodeContents(node.querySelector("em"))
        const a=word.getBoundingClientRect(),b=phrase.getClientRects()[0]
        return a.bottom<=b.top||b.bottom<=a.top
      })
      assert.equal(orphan,false,"Keep for on the same line as hands-on")
      const campusSubmit=await page.locator("#campus-request button[type=submit]").boundingBox()
      assert(campusSubmit.y+campusSubmit.height<=viewport.height,"Show the complete campus submit action")
      await screenshot("campus-hero")
      await visit("/colleges/bootcamps")
      await page.locator(".pc-bootcamp").waitFor()
      assert.equal(await page.locator(".pc-bootcamp .portal-pair article").count(),2)
      assert.equal(await page.locator(".pc-bootcamp .portal-pair article p").filter({hasText:/3 hrs/}).count(),4)
      assert.match(await page.locator(".pc-bootcamp").textContent(),/12 hours/)
      assert.equal(await page.locator(".campus-hours li").count(),12)
      assert.match(await page.locator("main").innerText(),/₹0 cost to college · ₹499 per student for optional certificate and project registration/)
      assert.doesNotMatch(await page.locator("main").innerText(),/26–27 Dec|Sat–Sun/)
      await visit("/colleges/rollout")
      assert.equal(await page.locator(".portal-steps li").count(),4)
      await checkFaq("main",5)
      for(const word of ["72 hours","MoU","projector","Wi-Fi"])assert((await page.locator("main").innerText()).includes(word))
      await visit("/colleges/tpo-report")
      const report=page.locator("#report")
      const gap=await report.evaluate(el=>el.querySelector('a[href="/colleges/rollout"]').getBoundingClientRect().top-el.querySelector(".portal-console").getBoundingClientRect().bottom)
      assert(gap>=0&&gap<=40,"Rollout CTA gap "+gap)
      assert.equal(await report.evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(247, 248, 252)")
      assert.match(await report.innerText(),/All scores are illustrative/)
      for(const [dept,project,score,gap] of [["B.Tech CSE/IT","SQL & AI data assistant",82,"known SQL results"],["BCA/MCA","Retail analytics dashboard",78,"reconcile dashboard totals"],["MBA/BBA","Business decision brief",86,"forecast assumptions"]]){
        await tab(dept).click()
        assert.equal(await tab(dept).getAttribute("aria-selected"),"true")
        const panel=report.getByRole("tabpanel")
        assert.equal(await panel.locator("h3").first().innerText(),project)
        assert.equal(await panel.locator("table tbody tr").count(),3)
        assert.equal(await panel.locator("meter").count(),3)
        assert.equal(await panel.locator("meter").first().getAttribute("value"),String(score))
        assert((await panel.innerText()).includes(gap))
        assert.match(await panel.innerText(),/NAAC-aligned documentation/)
        await noOverflow()
      }
      await report.evaluate(el=>el.scrollIntoView({behavior:"instant"}))
      await screenshot("department-report")
      await visit("/colleges/contact")
      for(const address of ["ceo@skylent.in","support@skylent.live"])assert.equal(await page.locator('#campus-faq a[href="mailto:'+address+'"]').count(),1)
      assert.match(await page.locator("#campus-faq address a").first().getAttribute("href"),/^https:\/\/wa\.me\/916370044001\?text=/)
      await checkFaq("#campus-faq",5)
      assert.match(await page.locator("#campus-faq").textContent(),/projector/)
      assert.match(await page.locator("#campus-faq").textContent(),/72 hours/)
      assert.equal(await page.getByRole("link",{name:/Download college proposal/}).getAttribute("href"),"/skylent-college-pilot.pdf")
      const pdf=await page.request.get(origin+"/skylent-college-pilot.pdf")
      const pdfBytes=await pdf.body()
      assert(pdf.ok()&&pdfBytes.subarray(0,4).toString()==="%PDF")
      assert.deepEqual(pdfBytes,await readFile(resolve(root,"public/skylent-college-pilot.pdf")))
      assert.equal(createHash("sha256").update(pdfBytes).digest("hex"),"cba8fcbda5ea0c39cf49afe257c5f98996522882c2b42e6b0a115414d2d87284","Serve the audited one-page proposal with current contact details")
      assert.match(await page.getByRole("link",{name:/Talk to Team on WhatsApp/i}).first().getAttribute("href"),/^https:\/\/wa\.me\/916370044001/)
      await noOverflow()
      await screenshot("colleges")
      const send=page.getByRole("button",{name:/Request campus call/})
      assert(await send.isDisabled())
      await page.locator("main").getByLabel("Full name",{exact:true}).fill("Fixture TPO")
      await page.getByLabel("Email",{exact:true}).fill("fixture@example.test")
      await page.getByLabel("College / institution",{exact:true}).fill("Fixture college")
      await page.getByLabel("Department, cohort size and preferred call times (IST)").fill("Fixture cohort, 20 students")
      await page.locator(".fl-lead input[type=checkbox]").check()
      await send.click()
      await page.getByText("fixture-college-001",{exact:true}).waitFor()
      const collegeLead=item.foundingLeadBodies.filter(body=>body.kind==="institution")
      assert.equal(collegeLead.length,1)
      assert.equal(collegeLead[0].consent?.accepted,true)
      assert.equal(collegeLead[0].consent?.policyVersion,"2026-12-18")
      await screenshot("college-enquiry-confirmed-fixture")
      await page.locator('.portal-strip a[href="/"]').click()
      await page.locator("#programmes").waitFor()
      await verifyPortalMeta(false)
      await noOverflow()
      for (const method of ["GET","HEAD"]) {
        const response=await page.request.fetch(origin+"/business?utm_source=tpo",{method,maxRedirects:0})
        assert.equal(response.status(),301)
        assert.equal(response.headers().location,"/colleges?utm_source=tpo")
      }
      await go("/business")
      assert.equal(page.url(),origin+"/colleges")
      assert.equal(await page.locator(".fl h1").textContent(),"Campus partnerships for hands-on learning.")
      await verifyPortalMeta(true)
      await noOverflow()
      await screenshot("business")
    })
    if ([1440,390].includes(viewport.width)) await step("Secondary pages share the public palette and sitemap canonicals",async()=>{
      for (const [path, primary] of [["/labs","/skylab"],["/verify","/verify"],["/programmes","/programmes"]]) {
        await page.goto(origin+path,{waitUntil:"domcontentloaded"})
        await page.locator(path==="/programmes"?".portal-nav":".skylent-public-canvas .career-header").waitFor()
        await settle(page)
        const phone=page.locator(".portal-strip .portal-contact a")
        assert.equal(await phone.innerText(),"+91 6370044001")
        assert.match(await phone.evaluate(el=>getComputedStyle(el).fontFamily),/Inter/)
        await verifySurfaceTokens()
        assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),"https://skylent.live"+primary)
        await noOverflow()
      }
    })
    if ([390,1440].includes(viewport.width)) await step("Analytics follows the five shipped modules and routes to a fresh offer",async()=>{
      fixture.analytics={
        slug:"data-analytics",title:"Data Analytics",mode:"Self-paced",enrollable:true,
        desc:"Legacy Python claim",outcomes:["Legacy Python claim"],
        curriculum:["Foundations of Data","Microsoft Excel","SQL for Analysis","Power BI","Capstone Projects"]
          .map((title,order)=>({title,order,nodes:[]})),
      }
      fixture.offerResponse={slug:"data-analytics",status:200,body:{data:{title:"Data Analytics",price:1499,tier:"certificate"}}}
      try{
        await page.goto(origin+"/course/data-analytics",{waitUntil:"domcontentloaded"})
        const link=page.locator(".pld-actions a[href^='/checkout']")
        await link.waitFor()
        assert.doesNotMatch(await page.locator(".pld").innerText(),/Python/i)
        assert.equal(await page.locator(".pld-curriculum details").count(),5)
        assert.equal(await page.locator(".build-examples article").count(),3)
        const analytics=await printed(".sheet-download")
        for(const title of ["Foundations","Power BI","Capstone"])assert(analytics.includes(title))
        assert(!analytics.includes("Python"))
        await inspect(".build-examples","analytics-capstone")
        const lab = page.locator("#skylab")
        // Starter rows are visible before the first manual query.
        await lab.evaluate(el => window.scrollBy({ top: el.getBoundingClientRect().top - 90, behavior: "instant" }))
        await lab.locator("tbody tr").first().waitFor()
        await checkSkyLabContrast(page)
        await settle(page)
        await screenshot("analytics-skylab")
        await tab("Structured Mentor Review").click()
        assert.equal(await lab.locator("h3").count(), 2)
        await checkSkyLabContrast(page)
        assert.match(await page.locator(".pld-refund").innerText(),/7 calendar days.*less than 20%.*certificate/s)
        assert.equal(await link.getAttribute("href"),"/checkout?kind=course&slug=data-analytics")
        await noOverflow()
        await Promise.all([page.waitForRequest(r=>r.url().includes("/payments/offer?")&&r.url().includes("data-analytics")),link.click()])
        await page.waitForURL("**/checkout?*")
      }finally{delete fixture.analytics; delete fixture.offerResponse}
    })
    if ([390,1440].includes(viewport.width)) await step("Degree updates separate student and college interest and preserve the disclosure",async()=>{
      await go("/education")
      assert.match(await page.locator(".degree-intro").innerText(),/Only a recognised partner institution/)
      const gap=await page.locator(".path-stages").evaluate(el=>el.getBoundingClientRect().top-el.previousElementSibling.getBoundingClientRect().bottom)
      assert(gap>=24&&gap<=32,"Degree model gap "+gap)
      await page.locator(".degree-actions a[href='#updates']").click()
      await settle(page)
      const degreeSubmit=await page.locator(".path-form button[type=submit]").boundingBox()
      assert(degreeSubmit.y+degreeSubmit.height<=viewport.height-(viewport.width===390?60:0),"Show interest form before FAQs")
      assert.match(await page.locator(".path-form button[type=submit]").innerText(),/Register Enrolment Interest/)
      const interest=page.locator(".path-form input[name=interest]")
      assert.match(await interest.inputValue(),/Student/)
      await page.locator(".path-form .degree-interest select").selectOption("college")
      assert.match(await interest.inputValue(),/College/)
      assert(await page.locator('.path-form button[type=submit]').isDisabled())
      await page.keyboard.press("Escape")
      await noOverflow()
    })
    await step("Published programme index uses CMS prices, formats and closed availability", async () => {
      const requestStart=item.apiRequests.length
      await go("/programmes")
      await page.locator(".pc-card .pc-action").first().waitFor()
      await page.locator(".pc-card").first().waitFor()
      const published=fixture.programmesV2.filter(item=>item.status==="published"&&item.type!=="campus_bootcamp")
      assert.equal(await page.locator(".pc-card a[href^='/checkout'],.pc-card a[href='/colleges/bootcamps']").count(),0)
      assert.deepEqual(await page.locator(".pc-card h3").allTextContents(),published.map(programmeTitle))
      for(const row of published){
        const card=page.locator(".pc-card").filter({has:page.locator('[data-programme="'+row.slug+'"]')})
        const text=await card.innerText()
        assert(text.includes(row.duration_label) && text.includes("₹"+row.fee_inr.toLocaleString("en-IN")))
        assert(await card.locator(".pc-outcome").innerText(),row.slug+" summary")
        await card.getByText("Enrolment closed",{exact:true}).waitFor()
        await card.getByRole("button",{name:(row.checkout_kind?"Join Waitlist":"Get batch updates")+" · "+programmeTitle(row),exact:true}).waitFor()
        assert.equal(await card.locator("a").count(),1)
        assert.equal(await card.locator(".pc-action").getAttribute("href"),"/programmes/"+row.slug)
        assert(text.includes(programmeTitle(row))&&!/Enrol Now|Request a batch/.test(text))
        assert(await card.evaluate(el=>{
          const tops=["img",".programme-mode","h3",".pc-outcome",".pc-skills","footer"].map(selector=>el.querySelector(selector).getBoundingClientRect().top)
          return tops.every((y,i)=>!i||y>tops[i-1])
        }))
      }
      assert(!item.apiRequests.slice(requestStart).some(r=>r.path==="/api/v1/catalog/programs"))
      await noOverflow()
    })
  })
}

try {
  await mkdir(out, { recursive: true })
  await writeReport()
  const moduleUrl = process.env.HOMEPAGE_PLAYWRIGHT_MODULE ? pathToFileURL(resolve(process.env.HOMEPAGE_PLAYWRIGHT_MODULE)).href : import.meta.resolve("playwright")
  const metadata = JSON.parse(await readFile(new URL("./package.json", moduleUrl), "utf8"))
  assert.equal(metadata.version, PLAYWRIGHT_VERSION, "Use the same pinned Playwright version as the workflow")
  const { chromium } = await import(moduleUrl)
  await startVite()
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH })
  await Promise.race([
    (async () => {
      for (const viewport of portalViewports) await runFoundingLaunch(viewport)
      if (studioOnly) return
      await stopVite()
      await startVite(false,true)
      for (const viewport of viewports) await runTealHomepage(viewport)
      await runTealVisibility()
      // Keep the complete original legacy regression suite, on its own dev-only Vite instance.
      await stopVite()
      await startVite(true)
      for (const viewport of viewports) await runViewport(viewport)
      await remainingPublicRoutes(viewports[0]); await remainingPublicRoutes(viewports[3])
    })(),
    new Promise((_, reject) => { watchdog = setTimeout(() => reject(new Error("Browser verification exceeded its twelve-minute runtime limit")), 720_000) }),
  ])
} catch (error) { result.fatalErrors.push(message(error)); console.error(message(error)) }
finally {
  clearTimeout(watchdog)
  if (browser) await browser.close().catch(() => {})
  if (server && server.exitCode === null) {
    server.kill("SIGTERM")
    await Promise.race([new Promise(resolveExit => server.once("exit", resolveExit)), sleep(3000)])
    if (server.exitCode === null) server.kill("SIGKILL")
  }
  serverLog?.end()
  await writeReport()
  process.exitCode = result.passed ? 0 : 1
  console.log(`${result.passed ? "PASS" : "FAIL"}: homepage browser report saved to ${out}`)
}
