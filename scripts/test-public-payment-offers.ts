import assert from "node:assert/strict"

const api = process.env.API_BASE ?? "http://localhost:3099/api/v1"

async function quote(targetKind: string, targetSlug: string) {
  const query = new URLSearchParams({ targetKind, targetSlug })
  return fetch(`${api}/payments/offer?${query}`)
}

const analytics = await quote("program", "data-analytics-pro")
assert.equal(analytics.status, 200)
const { data } = await analytics.json()
assert.equal(data.price, 1499)
assert.equal(data.tier, "certificate")
assert.equal((await quote("program", "sql-certificate")).status, 404)
assert.equal((await quote("program", "data-science-ai")).status, 404)
assert.equal((await quote("course", "python-programming")).status, 404)
assert.equal((await quote("workshop", "unpublished-qa-workshop")).status, 404)

const upcoming = await fetch(`${api}/events?upcoming=true`)
assert.equal(upcoming.status, 200)
const schedule = await upcoming.json()
assert.ok(Array.isArray(schedule.data))
assert.ok(!schedule.data.some((event: { slug: string }) => event.slug === "northwind-sql-margin-audit-bootcamp"))
console.log("public payment offers and event schedule ok")
