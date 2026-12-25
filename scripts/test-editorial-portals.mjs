// Run on a fresh local DB after db:seed and provision-demo-accounts. Never use production credentials.
import { mkdir, writeFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import assert from "node:assert/strict"
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcrypt"
import { randomUUID } from "node:crypto"

const {
  DEMO_ACCOUNTS_PASSWORD: password,
  HOMEPAGE_PLAYWRIGHT_MODULE: runner,
  CHROMIUM_PATH: executablePath,
} = process.env
const origin = "http://127.0.0.1:3099"
const db = new URL(process.env.DATABASE_URL)
assert(db.hostname === "127.0.0.1" && db.pathname === "/skylent_qa" && process.env.DIRECT_URL === db.href)
assert(password?.length >= 12 && process.env.FRONTEND_URL === origin)
const out = process.env.EDITORIAL_OUTPUT || "artifacts/editorial"
await mkdir(out, { recursive: true })
const prisma = new PrismaClient()
const { chromium } = await import(runner ? pathToFileURL(runner).href : "playwright")
const browser = await chromium.launch({ headless: true, executablePath })
// Exercise the aggregate in the loopback QA database without initiating a payment.
async function checkReceipts(request) {
  const prefix = "payu_txn_qa_" + randomUUID()
  const fixtures = [
    { amount: 499, status: "fulfilled", payuMode: "production" },
    { amount: 4999, status: "fulfilled", payuMode: "test" },
    { amount: 499, status: "paid_pending", payuMode: "production" },
    { amount: 4999, status: "fulfilled" },
  ]
  try {
    for (const [i, row] of fixtures.entries()) {
      await prisma.$executeRaw`INSERT INTO "_skylent_runtime_config" ("key", "value") VALUES (${prefix + i}, ${JSON.stringify(row)})`
    }
    const response = await request.get(origin + "/api/v1/workspace/operations")
    assert.equal(response.status(), 200)
    assert.deepEqual((await response.json()).data.payu, { gross: 499, orders: 1 })
  } finally {
    await prisma.$executeRaw`DELETE FROM "_skylent_runtime_config" WHERE starts_with("key", ${prefix})`
  }
}

const runs = []
const sessions = new Map()
const temporary = []
try {
  const cases = [
    ["home", "/", "#hero .portal-actions"],
    ["colleges", "/colleges", ".campus-title"],
    ["student", "/dashboard/student", ".student-hub .folio-row"],
    ["admin", "/dashboard/admin", ".batch-row"],
    ["teacher", "/dashboard/faculty", ".folio-metrics"],
    ["college", "/dashboard/college", ".folio-table"],
    ["organisation", "/dashboard/organisation", ".folio-table"],
    ["recruiter", "/dashboard/recruiter", ".recruiter-workspace"],
    ["owner", "/dashboard/admin", ".auth-shell-rail--desktop .auth-switch"],
  ]
  const extra = {}
  for (const [key, name] of [
    ["recruiter", "RECRUITER"],
    ["owner", "ADMIN"],
  ]) {
    const email = key + "-" + randomUUID() + "@skylent.invalid"
    const user = await prisma.user.create({
      data: {
        email,
        displayName: "QA " + key,
        passwordHash: await bcrypt.hash(password, 10),
        roles: { create: { role: { connectOrCreate: { where: { name }, create: { name } } } } },
      },
    })
    extra[key] = email
    temporary.push(user.id)
  }
  for (const [role, path, selector] of cases)
    for (const width of [1440, 1366, 390, 375]) {
      const mobile = width < 500
      const sessionKey = role + (mobile ? "-mobile" : "-desktop")
      const context = await browser.newContext({
        storageState: sessions.get(sessionKey),
        viewport: { width, height: mobile ? 844 : width === 1366 ? 768 : 900 },
        isMobile: mobile,
        hasTouch: mobile,
        serviceWorkers: "block",
      })
      const page = await context.newPage()
      page.setDefaultTimeout(13000)
      const record = { role, path, width, errors: [] }
      runs.push(record)
      page.on("pageerror", (e) => record.errors.push("page: " + e.message.slice(0, 120)))
      page.on("console", (msg) => {
        if (msg.type() === "error") record.errors.push(msg.text().slice(0, 130))
      })
      page.on("response", (r) => {
        if (r.status() >= 400) record.errors.push(r.status() + " " + new URL(r.url()).pathname)
      })
      try {
        if (role === "teacher") {
          // Render named test rows without ever creating submissions in the database.
          await page.route("**/api/v1/faculty/dashboard", async route => {
            const response = await route.fetch()
            const json = await response.json()
            const rows = ["LMS program","LMS a","QA review"].map((studentName,i)=>({
              id:"review-"+i,studentName,lessonTitle:"Fixture submission",courseTitle:"Browser test only",
            }))
            json.data.submissions = [...rows, ...json.data.submissions]
            json.data.pendingReviewCount += rows.length
            await route.fulfill({ response, json })
          })
        }
        if (path.startsWith("/dashboard") && !sessions.has(sessionKey)) {
          await page.goto(origin + "/login")
          await page.locator("#si-email").fill(extra[role] ?? "demo-" + role + "@skylent.invalid")
          assert.equal(new URL(page.url()).origin, origin)
          await page.locator("#si-password").fill(password)
          await page.locator("form.entry-form .entry-submit").click()
          await page.waitForURL(origin + path)
          sessions.set(sessionKey, await context.storageState())
        } else await page.goto(origin + path)
        await page
          .locator(selector)
          .first()
          .waitFor({ state: role === "owner" && mobile ? "attached" : "visible" })
        await page.waitForLoadState("networkidle")
        await page.evaluate(() => document.fonts.ready)
        await page.screenshot({ path: out + "/" + role + "-" + width + ".png", animations: "disabled" })
        const layout = await page.evaluate(() => {
          const heading = document.querySelector("h1")
          const shell = document.querySelector(".auth-shell-content") ?? document.body
          const font = (el) => getComputedStyle(el).fontFamily
          return {
            display: font(heading),
            weight: Number(getComputedStyle(heading).fontWeight),
            upright: getComputedStyle(heading).fontStyle === "normal",
            body: font(
              document.querySelector(".auth-shell-nav-item") ?? document.querySelector(".portal-copy h1+p"),
            ),
            overflow: Math.max(
              document.documentElement.scrollWidth - innerWidth,
              shell.scrollWidth - shell.clientWidth,
            ),
            loaded: [...document.querySelectorAll("#hero img,.student-hub img")].every(
              (img) => img.naturalWidth > 0,
            ),
          }
        })
        Object.assign(record, layout)
        assert.equal(layout.overflow, 0)
        assert(layout.loaded)
        assert.match(layout.display, /Plus Jakarta Sans/)
        assert(layout.weight >= 700 && layout.weight <= 800 && layout.upright)
        assert.match(layout.body, /Inter/)
        const palette = await page.evaluate(()=>["porcelain","stone","royal","accent","ink","muted","rule"].map(k=>getComputedStyle(document.documentElement).getPropertyValue("--skylent-"+k).trim().toUpperCase().replace(/^#FFF$/,"#FFFFFF")))
        assert.deepEqual(palette,["#FFFFFF","#F7F8FC","#4C1D95","#6D28D9","#0A0A0D","#52525B","#E3E6EF"])
        if (path.startsWith("/dashboard")) {
          assert(await page.locator(".auth-shell-badge").isVisible())
          assert(await page.locator(".shell-exit").isVisible())
          assert.equal(await page.locator(".auth-shell-topbar").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(247, 248, 252)")
          if (!mobile) assert.equal(await page.locator(".auth-shell-rail--desktop").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(247, 248, 252)")
          if(!mobile) assert.equal((await page.locator(".auth-shell-rail--desktop").boundingBox()).width,240)
          assert.doesNotMatch(await page.locator("body").innerText(),/elixir|career os|proof.of.work dossier|notional workload/i)
        }
        if (role === "owner") {
          const paths = await page.locator(".auth-shell-rail--desktop .auth-shell-nav-icon svg path")
            .evaluateAll(nodes => nodes.map(node => node.getAttribute("d")))
          assert.equal(paths.length, await page.locator(".auth-shell-rail--desktop .auth-shell-nav-item").count())
          assert.equal(new Set(paths).size, paths.length)
          assert.equal(await page.getByRole("button", { name: "Refresh figures" }).locator("svg").count(), 1)
        }
        if (role === "owner" && [1440,390].includes(width)) {
          await page.goto(origin + "/dashboard/admin#website")
          for (const group of ["Learner & Outcomes Wall", "Companies and partner colleges", "Sample class and SkyLab walkthrough"])
            await page.locator(".sc-studio summary").filter({hasText:group}).click()
          await page.getByRole("button",{name:"Add learner story"}).click()
          await page.getByRole("button",{name:"Add company or college"}).click()
          assert(await page.getByLabel("Publish on the homepage and course pages").isDisabled())
          assert(await page.getByLabel("Publish this entry").isDisabled())
          assert(await page.getByLabel("90-second sample video URL").isVisible())
          assert(await page.locator(".auth-shell-content").evaluate(el=>el.scrollWidth<=el.clientWidth))
          await page.goto(origin + path)
          await page.locator("#checkout-status").waitFor()
        }
        if (role === "teacher") {
          assert.doesNotMatch(await page.locator(".faculty-teaching-workspace").innerText(),
            /LMS (mixed-resume|attachment|program|a)\b|Loading records/i)
          assert.equal(await page.locator('[aria-label="Loading workspace"],.faculty-teaching-workspace [aria-busy=true]').count(),0)
          assert.equal(await page.locator(".feedback-list .folio-row strong").filter({hasText:"QA review"}).count(),1)
        }
        if (path === "/") {
          const studio = page.locator(".lab-preview")
          assert(await studio.locator("code").isVisible())
          assert.equal(await studio.locator("tbody tr").count(), 3)
          assert(await studio.evaluate((el) =>
            [...el.querySelectorAll("*")].every((child) => !child.clientWidth || child.scrollWidth <= child.clientWidth + 1),
          ))
          const ctas = page.locator("#hero .portal-actions > *")
          assert.equal(await ctas.first().locator("span").first().innerText(), "Explore Programmes →")
          assert.equal(await ctas.first().getAttribute("href"), "/#programmes")
          assert.equal(await page.locator("#hero .workshop-pill").getAttribute("href"), "/sprint")
          if (mobile) {
            const [a, b] = await ctas.evaluateAll((nodes) =>
              nodes.map((n) => {
                const r = document.createRange()
                r.selectNodeContents(n.querySelector("span") ?? n)
                return [
                  n.offsetHeight,
                  n.offsetTop,
                  n.scrollWidth <= n.clientWidth,
                  new Set([...r.getClientRects()].filter((x) => x.width).map((x) => Math.round(x.y))).size,
                ]
              }),
            )
            assert.deepEqual(a, b)
            assert(a[2] && a[3] === 1)
            const link = await page.locator(".portal-dock a").boundingBox(),
              nav = await page.locator(".skylent-mobile-tabbar").boundingBox()
            assert(link.y + link.height < nav.y)
            const dock=await page.locator(".portal-frame--studio .portal-dock").boundingBox()
            assert(dock.y+dock.height<=nav.y)
          }
          const wrongLinks = await page
            .locator('a[href*="wa.me/"]')
            .evaluateAll((nodes) => nodes.filter((a) => new URL(a.href).pathname !== "/916370044001").length)
          assert.equal(wrongLinks, 0)
        } else if (path === "/colleges") {
          assert(
            await page.locator(".campus-title>span").evaluate((span) => {
              const range = document.createRange()
              range.selectNodeContents(span.firstChild)
              const a = range.getBoundingClientRect(),
                b = span.querySelector("em").getBoundingClientRect()
              return a.bottom > b.top && a.top < b.bottom && span.scrollWidth <= span.clientWidth + 1
            }),
          )
        } else {
          if (mobile) {
            await page.getByRole("button", { name: "Open menu", exact: true }).click()
            await page.locator(".auth-shell-rail--drawer .auth-shell-nav-item").first().waitFor()
            await page.keyboard.press("Escape")
          }
          if (role === "recruiter") {
            await page.getByRole("button", { name: "Verify portfolio →", exact: true }).click()
            await page.getByRole("heading", { name: "Verify Candidate Portfolio & Certificates" }).waitFor()
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
          }
          if (role === "student") {
            assert.equal(await page.locator(".study-bar > span").count(),4)
            await page.locator(".student-hub .folio-feature a").click()
            await page
              .locator("#live-lab-workbench")
              .getByRole("heading", { name: "SkyLab SQL Practice" })
              .waitFor()
            await page.waitForLoadState("networkidle")
          }
          if (role === "admin") {
            const response = await context.request.get(origin + "/api/v1/workspace/operations")
            assert.equal(response.status(), 200)
            const { data } = await response.json()
            assert.deepEqual(
              data.batches.map((b) => [b.fee, b.flag]),
              [
                [499, (process.env.SKYLENT_APPLIED_SPRINT_CHECKOUT ?? "1") === "1"],
                [4999, (process.env.SKYLENT_DEPLOYMENT_CHECKOUT ?? "1") === "1"],
                [11999, null],
              ],
            )
            // The disposable QA database has no live gateway receipts.
            assert.deepEqual(data.payu, { gross: 0, orders: 0 })
            if (!mobile) await checkReceipts(context.request)
            assert(Object.values(data.gateway.checks).every((v) => typeof v === "boolean"))
            const nav = page.locator(mobile ? ".auth-shell-bottom-nav" : ".auth-shell-rail--desktop")
            await nav.getByRole("button", { name: /payu/i }).click()
            await page.locator("#checkout-status").waitFor()
          }
          if (role === "admin" || role === "owner") {
            await page.locator("#checkout-status .folio-link").click()
            const prices = page.locator(".price-editor").first()
            await prices.getByRole("button", { name: "Save Price" }).waitFor()
            await page.waitForLoadState("networkidle")
            assert.equal(await prices.locator("input").count(), 4)
            assert(await page.locator(".auth-shell-content").evaluate(el=>el.scrollWidth<=el.clientWidth))
            assert(await prices.evaluate(el=>el.scrollWidth<=el.clientWidth))
          }
          if (role === "teacher") {
            await page.getByRole("button", { name: /Upload material/ }).click()
            await page.locator(".material-drawer[open] .mentor-materials input[type=file]").waitFor()
            assert(await page.locator(".material-drawer:not(.feedback-drawer)").evaluate(el=>el.scrollWidth<=el.clientWidth))
            await page.keyboard.press("Escape")
            await page.locator(".material-drawer:not(.feedback-drawer)").waitFor({state:"hidden"})
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
          }
          if (role === "organisation" || role === "college") {
            const done = page.waitForEvent("download")
            await page.getByText("Export cohort CSV", { exact: false }).click()
            const csv = await done
            const rows = await (await csv.createReadStream()).toArray()
            const text = Buffer.concat(rows).toString("utf8")
            for (const field of ["B.Tech", "BCA", "MBA", "Attendance", "Verified certificates", "Workshop completion rate"])
              assert(text.includes(field))
            assert(!text.includes("@"))
          }
        }
      } catch (e) {
        record.errors.push(e.message.slice(0, 300))
        await page.screenshot({ path: out + "/" + role + "-" + width + "-error.png" }).catch(() => {})
      } finally {
        console.log(JSON.stringify(record))
        await context.close()
      }
    }
} finally {
  await browser.close()
  if (temporary.length) await prisma.user.deleteMany({ where: { id: { in: temporary } } })
  await prisma.$disconnect()
  await writeFile(out + "/report.json", JSON.stringify(runs, null, 2))
}
assert.equal(runs.filter((r) => r.errors.length).length, 0, "Review failed viewports")
