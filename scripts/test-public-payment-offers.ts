import assert from "node:assert/strict"
import { createHash, randomUUID } from "node:crypto"
import { TEST_CONSENT } from "./test-consent-payload.ts"

const api = process.env.API_BASE ?? "http://localhost:3099/api/v1"

async function quote(targetKind: string, targetSlug: string) {
  const query = new URLSearchParams({ targetKind, targetSlug })
  return fetch(`${api}/payments/offer?${query}`)
}

assert.ok(["127.0.0.1", "localhost"].includes(new URL(api).hostname), "Payment fixture requires a local API")

const analytics = await quote("program", "data-analytics-pro")
assert.equal(analytics.status, 200)
const { data } = await analytics.json()
assert.equal(data.price, 1499)
assert.equal(data.title, "Data Analytics")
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

const merchantKey = process.env.PAYU_MERCHANT_KEY
const fixtureSalt = process.env.PAYU_MERCHANT_SALT
assert.equal(process.env.NODE_ENV, "test")
assert.equal(process.env.PAYU_ENV, "test")
assert.equal(merchantKey, "skylent-qa-key")
assert.equal(fixtureSalt, "skylent-qa-local-fixture-only")

const cookies = new Map<string, string>()
async function sessionRequest(path: string, body?: unknown) {
  const headers = new Headers()
  if (body !== undefined) {
    headers.set("Content-Type", "application/json")
    headers.set("X-CSRF-Token", cookies.get("csrf") ?? "")
  }
  headers.set("Cookie", [...cookies].map(([name, value]) => `${name}=${value}`).join("; "))
  const response = await fetch(`${api}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  })
  for (const raw of response.headers.getSetCookie()) {
    const pair = raw.split(";", 1)[0]
    const separator = pair.indexOf("=")
    if (separator > 0) cookies.set(pair.slice(0, separator), pair.slice(separator + 1))
  }
  return response
}

await sessionRequest("/auth/csrf")
const email = `payment-qa-${randomUUID()}@example.com`
const signup = await sessionRequest("/auth/signup", {
  email,
  displayName: "Payment QA Learner",
  password: "skylent-qa-test-password",
  consent: TEST_CONSENT,
})
assert.equal(signup.status, 201, "QA account signup")
const initiation = await sessionRequest("/payments/payu/initiate", {
  targetKind: "program", targetSlug: "data-analytics-pro", amount: data.price,
  phone: "5555550100", consent: TEST_CONSENT,
})
assert.equal(initiation.status, 200, "Save the sandbox order and accepted policy")
const checkout = await initiation.json()
assert.equal(new URL(checkout.actionUrl).hostname, "test.payu.in")
const { key, txnid, amount, productinfo, firstname } = checkout.params
assert.equal(key, merchantKey)
assert.equal(amount, "1499.00")

async function gatewayResponse(status: "failure" | "pending" | "success") {
  // Simulate the sandbox provider's signed return without posting to PayU or charging money.
  const hash = createHash("sha512")
    .update([fixtureSalt, status, ...Array<string>(10).fill(""), email, firstname, productinfo, amount, txnid, key].join("|"))
    .digest("hex")
  return sessionRequest("/payments/payu/response", { status, txnid, amount, productinfo, firstname, email, key, hash })
}

const cancelled = await gatewayResponse("failure")
assert.equal(cancelled.status, 303)
assert.match(cancelled.headers.get("location") ?? "", /payment=cancelled/)
const pending = await gatewayResponse("pending")
assert.equal(pending.status, 303)
assert.match(pending.headers.get("location") ?? "", /payment=pending&reference=SKL/)
assert.equal((await sessionRequest("/lms/programs/data-analytics-pro")).status, 403, "A pending return cannot grant LMS access")
const success = await gatewayResponse("success")
assert.equal(success.status, 303)
assert.match(success.headers.get("location") ?? "", /^\/learn\/data-analytics\?enrolled=true/)
const replay = await gatewayResponse("success")
assert.equal(replay.headers.get("location"), success.headers.get("location"))
assert.equal((await sessionRequest("/lms/programs/data-analytics-pro")).status, 200)
console.log("sandbox response, repeat delivery and learner access ok")
