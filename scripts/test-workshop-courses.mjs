// Run against the local production build with the published self-paced Product
// Management fixture (₹6,999) and both founding offers closed. No payment writes.
import assert from "node:assert/strict"
import { mkdir } from "node:fs/promises"
import { pathToFileURL } from "node:url"

const origin = "http://127.0.0.1:3099"
const pm = "/programmes/product-management"
const quote = "/api/v1/payments/offer?targetKind=course&targetSlug=product-management"
const { chromium } = await import(process.env.HOMEPAGE_PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.HOMEPAGE_PLAYWRIGHT_MODULE).href : "playwright")
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const output = process.env.STOREFRONT_QA_DIR
const errors = []

function luminance(rgb) {
  const linear = rgb.match(/\d+/g).map(n => Number(n) / 255)
    .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

async function verify(width, height) {
  const page = await browser.newPage({
    viewport: { width, height }, isMobile: width === 390, hasTouch: width === 390,
    timezoneId: "Asia/Kolkata", serviceWorkers: "block",
  })
  page.setDefaultTimeout(10000)
  page.on("pageerror", error => errors.push(error.message))
  await page.route("**/*", route => {
    const request = route.request()
    if (new URL(request.url()).origin !== origin || request.method() !== "GET") {
      errors.push(request.method() + " " + request.url())
      return route.abort()
    }
    return route.continue()
  })
  async function snapshot(name) {
    await page.waitForLoadState("networkidle")
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await page.locator("h1").count(), 1)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.deepEqual(errors, [])
    if (output) await page.screenshot({ path: output + "/" + name + "-" + width + "x" + height + ".png", animations: "disabled" })
  }
  await page.goto(origin + "/workshop")
  const hero = page.locator(".cat-hero .sky-on-navy")
  await hero.getByRole("heading", { level: 1, name: /Weekend Workshop/ }).waitFor()
  assert.match(await hero.locator('a[href="/sprint"]').innerText(), /₹499/)
  assert.doesNotMatch(await page.locator("body").innerText(), /₹99\b|Events & Webinars/i)
  const { surface, colors } = await hero.evaluate(node => ({
    surface: getComputedStyle(node).backgroundColor,
    colors: Array.from(node.querySelectorAll("h1,p"), el => getComputedStyle(el).color),
  }))
  assert.equal(surface, "rgb(10, 10, 13)")
  const lightest = luminance(surface)
  const ratios = colors.map(color => (luminance(color) + 0.05) / (lightest + 0.05))
  assert.equal(colors.length, 3)
  assert(ratios.every(value => value >= 7), "Hero contrast " + ratios)
  console.log(width, "workshop contrast", ratios.map(n => n.toFixed(2)))
  await snapshot("Workshop")

  // Hold the real quote until after first paint. Never advertise a waitlist while checking.
  let release
  const pending = new Promise(resolve => { release = resolve })
  await page.route(origin + quote, async route => {
    await pending
    await route.fallback()
  }, { times: 1 })
  await page.goto(origin + pm, { waitUntil: "domcontentloaded" })
  const summary = page.locator(".pc-detail")
  await summary.getByRole("button", { name: "Checking availability…" }).waitFor()
  assert.doesNotMatch(await summary.innerText(), /Join Waitlist|enquiries only/i)
  const response = page.waitForResponse(origin + quote)
  release()
  const offer = await response
  assert.equal(offer.status(), 200)
  assert.equal((await offer.json()).data.price, 6999)
  const direct = summary.getByRole("link", { name: "Enrol Now →", exact: true })
  assert.match(await summary.getByLabel("Fee and availability").innerText(), /₹6,999/)
  assert.match(await summary.locator(".decision-strip").innerText(), /₹6,999/)
  await direct.waitFor()
  assert.equal(await direct.getAttribute("href"), "/checkout?kind=course&slug=product-management")
  assert.equal(await page.locator("a[data-track-enrol]").count(), 3)
  assert.doesNotMatch(await page.locator(".course-overview").innerText(), /Join Waitlist|enquiries only/i)
  await snapshot("Product-Management")
  await direct.click()
  await page.getByRole("button", { name: "Sign in to continue" }).waitFor()
  assert.equal(page.url(), origin + "/checkout?kind=course&slug=product-management")
  await page.getByRole("button", {name:"Sign in to continue"}).click()
  await page.locator(".entry-order").waitFor()
  assert.match(await page.locator(".entry-order").innerText(), /Product Management · ₹6,999/)
  assert.equal(new URL(page.url()).searchParams.get("returnTo"),"/checkout?kind=course&slug=product-management")
  await snapshot("Checkout-Sign-in")
  console.log(width, "direct course CTA verified through the sign-in step")

  // Simulate a transient failure and a closed offer without changing any data.
  await page.route(origin + quote, route => route.fulfill({ status: 503, json: {} }), { times: 1 })
  await page.goto(origin + pm)
  await summary.getByRole("button", { name: "Check availability again" }).click()
  await direct.waitFor()
  for (const [status, json] of [[404, {}], [200, { data: { price: 4999 } }]]) {
    await page.route(origin + quote, route => route.fulfill({ status, json }), { times: 1 })
    await page.goto(origin + pm)
    await summary.getByRole("button", { name: /Request access/ }).waitFor()
    assert.equal(await page.locator("a[data-track-enrol]").count(), 0)
  }
  await page.evaluate(() => window.dispatchEvent(new Event("focus")))
  await direct.waitFor()
  await page.goto(origin + "/courses/product-management-foundations")
  await summary.getByRole("button", { name: "Reserve Seat for Next Batch" }).waitFor()
  assert.equal(await direct.count(), 0)
  console.log(width, "closed offer, price mismatch, retry, refresh and separate specialisation verified")

  const about = await page.request.get(origin + "/team?source=qa", { maxRedirects: 0 })
  assert.equal(about.status(), 301)
  assert.equal(about.headers().location, "/about?source=qa")
  const analyticsPage = await page.request.get(origin + "/courses/data-analytics", { maxRedirects: 0 })
  assert.equal(analyticsPage.status(), 301)
  assert.equal(analyticsPage.headers().location, "/programmes/data-analytics")
  for (const [from,to] of [["/courses","/programmes"],["/campus","/colleges"]]) {
    const redirect = await page.request.get(origin + from + "?source=qa", { maxRedirects: 0 })
    assert.equal(redirect.status(), 301)
    assert.equal(redirect.headers().location, to + "?source=qa")
  }
  for (const [from, to] of [["full-stack-web", "full-stack-engineering"], ["generative-ai", "analytics-generative-ai"]]) {
    const path = "/courses/" + from + "?utm_source=qa"
    const destination = "/programmes/" + to + "?utm_source=qa"
    const redirect = await page.request.get(origin + path, { maxRedirects: 0 })
    assert.equal(redirect.status(), 301)
    assert.equal(redirect.headers().location, destination)
    await page.goto(origin + path + "#curriculum")
    await page.locator(".pc-detail h1").waitFor()
    assert.equal(page.url(), origin + destination + "#curriculum")

    // An in-app navigation must also resolve the alias without a server redirect.
    await page.evaluate(alias => {
      history.pushState(null, "", alias)
      window.dispatchEvent(new PopStateEvent("popstate"))
    }, path + "#overview")
    await page.waitForURL(origin + destination + "#overview")
    await page.locator(".pc-detail h1").waitFor()
  }
  const missing = await page.request.get(origin + "/api/public/programmes/no-such-course-qa")
  assert.equal(missing.status(), 404)
  const lookup = page.waitForResponse(origin + "/api/public/programmes?resolve=no-such-course-qa")
  const missingPage = await page.goto(origin + "/courses/no-such-course-qa")
  assert.equal(missingPage.status(), 404)
  const result = await lookup
  assert.equal(result.status(), 200)
  assert.deepEqual((await result.json()).data, [])
  await page.getByRole("heading", { level: 1, name: "Course not found" }).waitFor()
  assert.equal(await page.locator("main [data-track-enrol]").count(), 0)
  await page.locator('main a[href="/programmes"]').click()
  await page.waitForURL(origin + "/programmes")
  await page.close()
}

try {
  if (output) await mkdir(output, { recursive: true })
  for (const [width, height] of [[1440, 900], [390, 844]]) await verify(width, height)
  assert.deepEqual(errors, [])
  console.log("PASS workshop, course offer, redirects and missing courses")
} finally {
  await browser.close()
}
