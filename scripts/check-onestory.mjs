import { chromium } from "playwright"
import { mkdirSync } from "node:fs"

const origin = process.env.HOMEPAGE_ORIGIN || "http://127.0.0.1:5173"
const out = process.env.HOMEPAGE_QA_DIR || "artifacts/onestory-qa"
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ channel: process.env.HOMEPAGE_BROWSER_CHANNEL || undefined }).catch(() => chromium.launch())
const results = []
const ok = (name, pass, info = "") => results.push(`${pass ? "PASS" : "FAIL"} ${name}${info ? " " + info : ""}`)
const disciplines = [
  ["Design", "ux"],
  ["Tech", "tech"],
  ["Finance", "fin"],
  ["Marketing", "mkt"],
]
const stages = ["Brief", "Build", "Review", "Portfolio", "Interview"]
const viewports = [
  [1920, 1080], [1440, 900], [1280, 800], [1024, 768], [834, 1112],
  [768, 1024], [430, 932], [390, 844], [375, 812], [360, 800],
]

for (const [w, h] of viewports) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  page.setDefaultTimeout(12000)
  await page.goto(origin + "/?public=1", { waitUntil: "networkidle" })
  const h1 = (await page.locator("#hero h1").innerText()).replace(/\s+/g, " ").trim()
  ok(`${w} headline`, h1 === "Let your work introduce you.", h1)
  const pressed = await page.locator(".v4-chip[aria-pressed=true] b").innerText()
  ok(`${w} default chip Tech`, pressed === "Tech", pressed)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  ok(`${w} no overflow`, overflow <= 1, String(overflow))
  const captions = await page.locator(".v4-caption b").allInnerTexts()
  ok(`${w} one visible caption`, captions.length === 1, String(captions.length))
  await page.screenshot({ path: `${out}/hero-${w}.png` })
  await page.close()
}

for (const [w, h] of [[1440, 900], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  page.setDefaultTimeout(12000)
  await page.goto(origin + "/?public=1", { waitUntil: "networkidle" })
  if (w === 1440) {
    await page.mouse.move(5, 500)
    await page.waitForTimeout(19000)
    const after = await page.locator(".v4-chip[aria-pressed=true] b").innerText()
    const stage = await page.locator(".v4-stage[aria-pressed=true]").getAttribute("aria-label")
    ok("autoplay stays in discipline and stops on Portfolio", after === "Tech" && !!stage?.startsWith("Portfolio"), `${after} / ${stage}`)
  } else {
    const stage = await page.locator(".v4-stage[aria-pressed=true]").getAttribute("aria-label")
    ok("mobile does not autoplay", !!stage?.startsWith("Brief"), String(stage))
  }

  for (const [chip] of disciplines) {
    await page.locator(".v4-chip", { hasText: chip }).click()
    for (const [i, name] of stages.entries()) {
      await page.locator(".v4-stage").nth(i).click()
      await page.locator("#hero").getByRole("button", { name: "Try a project" }).click()
      await page.locator(".jl-here", { hasText: `${chip}, ${name}` }).waitFor()
      const active = await page.locator("#try-a-project .jl-stages button[aria-pressed=true]").innerText()
      const here = await page.locator(".jl-here").innerText()
      ok(`${w} handoff ${chip}/${name}`, active.includes(name) && here.includes(`${chip}, ${name}`), `${active} | ${here}`)
      await page.locator("#hero").scrollIntoViewIfNeeded()
    }
  }

  await page.goto(origin + "/?public=1&d=fin&stage=build", { waitUntil: "networkidle" })
  await page.locator("#try-a-project .jl-workspace").waitFor()
  const shared = await page.locator(".jl-here").innerText()
  ok(`${w} shareable finance build`, shared.includes("Finance, Build"), shared)
  await page.screenshot({ path: `${out}/skylab-${w}.png` })
  await page.locator("#student-work").scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${out}/gallery-${w}.png` })
  await page.close()
}

await browser.close()
const failed = results.filter(line => line.startsWith("FAIL"))
console.log(results.join("\n"))
if (failed.length) {
  console.error(`\n${failed.length} failed`)
  process.exit(1)
}
