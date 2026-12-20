import assert from "node:assert/strict"

// Offline fixture: never load real credentials or connect to a database or PayU.
process.env.DATABASE_URL = "postgresql://unused:unused@127.0.0.1:1/unused"
process.env.NODE_ENV = "test"
process.env.PAYU_MERCHANT_KEY = "  YOUR_KEY\n"
process.env.PAYU_MERCHANT_SALT = "\tYOUR_SALT  "
process.env.PAYU_ENV = "test\n"
process.env.PUBLIC_ORIGIN = "  https://example.test/\r\n"
process.env.FRONTEND_URL = "  https://fallback.test/  "
const { getPayuConfig, generatePayuHash, buildPayuCheckoutParams, verifyPayuResponseHash } = await import("../server/src/lib/payu.ts")
const config = getPayuConfig()
assert.equal(config.key, "YOUR_KEY")
assert.equal(config.salt, "YOUR_SALT")
assert.equal(config.actionUrl, "https://test.payu.in/_payment")
assert.equal(config.responseUrl, "https://example.test/api/v1/payments/payu/response")
process.env.PUBLIC_ORIGIN = "  "
assert.equal(getPayuConfig().responseUrl, "https://fallback.test/api/v1/payments/payu/response")
process.env.PAYU_ENV = " production "
assert.equal(getPayuConfig().actionUrl, "https://secure.payu.in/_payment")

// PayU's literal sample inputs from https://docs.payu.in/docs/hashing-request-and-response
const documented = {
  key: "yourKey", txnid: "yourTxnId", amount: "yourAmount", productinfo: "yourProductInfo",
  firstname: "yourFirstName", email: "yourEmail", udf1: "optional_value1",
}
assert.equal(generatePayuHash({ ...documented, salt: "yourSalt" }),
  "2daa376e301489d9e0c28284176579aacc6c89df20e4035fca0e0ee403bf28d6ea2a7cf1c78ecf64ac171947a87dea2700cad32146840827a6c85eaee7b2fb94")
assert.ok(verifyPayuResponseHash({ ...documented, status: "success",
  hash: "4fb59c730fc819c66728f2f98617dfa592d0566e6f13e5fee1f65cba173771c4e2af766e5cd4db918378f20e7b9b9aaf23d6bd9c41961aa38285bc68da0bc58d",
}, "yourSalt"))

// PayU Quick Start example (placeholder credentials and a dummy email):
// https://docs.payu.in/docs/payu-hosted-checkout-quick-start
// Reverse sequence: https://docs.payu.in/docs/payu-hosted-checkout-build-integration
// Expected digests computed independently with Python hashlib from the literal
// documented sequences, not from generatePayuHash or verifyPayuResponseHash.
const example = {
  txnid: "txn_123456", amount: "10.00", productinfo: "iPhone", firstname: "Aarav",
  email: "aarav@example.com", phone: "5555550100",
}
const requestHash = "826c422d5afb5a1fce41548fba6c180123f16ec6eed6d8c71372520d679b877224c39f57fca73c0b3eab2951e724f5c29efc7a6353162d1bd7a5ded414288d67"
const responseHash = "df7a6c5f7a47a7aefeae67fe6d21585618fdf0ff674e765065f6a217860eb5b79a1c3407c8d8147f0f41e9423121ddab09f18ab6d4286339dfda95cfaf6d80d4"
assert.equal(generatePayuHash({ ...example, key: config.key, salt: config.salt }), requestHash)
const params = buildPayuCheckoutParams(config, { ...example, amount: 10, productinfo: " iPhone  ", firstname: "Aarav\n" })
assert.deepEqual(params, {
  key: config.key, ...example, udf1: "", udf2: "", udf3: "", udf4: "", udf5: "",
  surl: config.responseUrl, furl: config.responseUrl, hash: requestHash,
})
const callback = { ...params, status: "success", hash: responseHash }
assert.ok(verifyPayuResponseHash(callback, config.salt))
assert.ok(verifyPayuResponseHash({ ...example, key: config.key, status: "success", hash: responseHash }, config.salt))
assert.equal(verifyPayuResponseHash({ ...callback, amount: "10" }, config.salt), false)
assert.equal(verifyPayuResponseHash({ ...callback, status: "failure" }, config.salt), false)
assert.equal(verifyPayuResponseHash(callback, "WRONG_DUMMY_SALT"), false)
assert.equal(verifyPayuResponseHash({ ...callback, hash: "invalid" }, config.salt), false)

// Non-empty UDFs distinguish every slot and catch wrong ordering or pipe counts.
const full = buildPayuCheckoutParams(config, {
  ...example, txnid: "txn_6999", amount: 6999, productinfo: "Skylent Product Management",
  firstname: "Learner", email: "learner@example.test", udf1: "one", udf2: "two", udf3: "three", udf4: "four", udf5: "five",
})
assert.equal(full.amount, "6999.00")
assert.equal(full.hash, "147e7cb59ab144f510045436160d083a551471c99cafd32782aa0d28852d018469984addc149c8f07d18078e7ea5b411a3ebc2de90a21e31f94584c35fdd1c17")
assert.notEqual(generatePayuHash({ ...full, amount: "6999", salt: config.salt }), full.hash)
const fullCallback = { ...full, status: "success", hash: "eb94de2c50fcd5dc8833b73191cd9d58ac2eba1c463af3e3b8e7cfab964fc708ed54ab54fb04b215b84d587c3616f364c4b39f425f2cd8a198d3aacbc97800e5" }
assert.ok(verifyPayuResponseHash(fullCallback, config.salt))
assert.equal(verifyPayuResponseHash({ ...fullCallback, udf3: "changed" }, config.salt), false)
// https://docs.payu.in/docs/collect-additional-charges
const chargesHash = "bf3ec91ee74de584131cd9df70afb7ad3c80d4332e4dd1be4282d54fdf1f1b8355f8e8ffe9022c6acdb4665d78fc91eb01a0f961e949de735168ceb80ba1a719"
assert.ok(verifyPayuResponseHash({ ...fullCallback, additional_charges: "2.50", hash: chargesHash }, config.salt))
assert.ok(verifyPayuResponseHash({ ...fullCallback, additionalCharges: "2.50", hash: chargesHash }, config.salt))
assert.equal(verifyPayuResponseHash({ ...fullCallback, additional_charges: "2.51", hash: chargesHash }, config.salt), false)
assert.equal(verifyPayuResponseHash({ ...fullCallback, additional_charges: "2.50", additionalCharges: "2.51", hash: chargesHash }, config.salt), false)

// Exercise the actual frontend form builder using mocked fetch and DOM; submit
// is intercepted in memory, including for a deliberately invalid numeric amount.
const { startPayuCheckout } = await import("../src/lib/payu-checkout.ts")
let posted: Record<string, string> = {}
let payload: Record<string, unknown> = full
let submits = 0
const form = {
  method: "", action: "", acceptCharset: "",
  appendChild(input: { type: string; name: string; value: string }) {
    assert.equal(input.type, "hidden")
    posted[input.name] = input.value
  },
  submit() { submits++ },
}
const savedFetch = globalThis.fetch
const savedDocument = Object.getOwnPropertyDescriptor(globalThis, "document")
try {
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    cookie: "csrf=dummy", createElement: (tag: string) => tag === "form" ? form : {},
    body: { appendChild: (element: unknown) => assert.equal(element, form) },
  } })
  globalThis.fetch = async (input) => {
    assert.equal(input, "/api/v1/payments/payu/initiate")
    return new Response(JSON.stringify({ actionUrl: config.actionUrl, params: payload }))
  }
  const order = { targetKind: "course" as const, targetSlug: "product-management", amount: 6999, phone: example.phone, guest: false }
  await startPayuCheckout(order)
  assert.deepEqual(posted, full)
  assert.equal(form.method, "POST")
  assert.equal(form.action, config.actionUrl)
  assert.equal(form.acceptCharset, "UTF-8")
  assert.equal(submits, 1)
  posted = {}
  payload = params
  await startPayuCheckout(order)
  assert.deepEqual(posted, params)
  payload = { ...full, amount: 6999 }
  await assert.rejects(startPayuCheckout(order), /Payment gateway could not be verified/)
  payload = { ...full, firstname: "Learner\n" }
  await assert.rejects(startPayuCheckout(order), /Payment gateway could not be verified/)
  assert.equal(submits, 2, "Malformed signed values must not submit")
} finally {
  globalThis.fetch = savedFetch
  if (savedDocument) Object.defineProperty(globalThis, "document", savedDocument)
  else Reflect.deleteProperty(globalThis, "document")
}
console.log("PayU offline hash and form regression tests passed")
