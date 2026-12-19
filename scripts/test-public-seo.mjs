// Run against the local production server with the published catalogue fixtures.
import assert from "node:assert/strict"

const origin = new URL(process.env.FRONTEND_URL || "http://127.0.0.1:3000")
assert(["127.0.0.1", "localhost"].includes(origin.hostname))
async function get(path) {
  const response = await fetch(new URL(path, origin), {redirect:"manual"})
  assert.equal(response.headers.get("x-frame-options"), "DENY", path)
  assert.equal(response.headers.get("x-content-type-options"), "nosniff", path)
  assert.match(response.headers.get("strict-transport-security"), /^max-age=\d+/, path)
  assert(response.headers.has("content-security-policy"), path)
  return response
}
const shared = "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
const privateOnly = "no-store, no-cache, must-revalidate, proxy-revalidate"
const aliases = new Map([
  ["/workshop", "/programmes/weekend-workshop"], ["/labs", "/skylab"],
  ["/tracks", "/programmes"], ["/certifications", "/programmes"],
])
const sitemap = await get("/sitemap.xml")
assert.equal(sitemap.status, 200)
const paths = Array.from((await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g), ([, url]) => {
  const {pathname} = new URL(url)
  assert.equal(url, "https://skylent.live" + pathname)
  return pathname
})
assert.equal(new Set(paths).size, paths.length)
for (const path of ["/", "/programmes", "/career-os", ...aliases.values()]) assert(paths.includes(path), path)
for (const alias of aliases.keys()) assert(!paths.includes(alias), alias)

for (const path of new Set([...paths, ...aliases.keys(), "/terms", "/privacy"])) {
  const response = await get(path)
  assert.equal(response.status, 200, path)
  const head = (await response.text()).split("</head>")[0]
  const canonical = "https://skylent.live" + (aliases.get(path) ?? path)
  assert.deepEqual([...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [canonical], path)
  assert(head.includes('property="og:url" content="' + canonical + '"'), path)
  assert.doesNotMatch(head, /senior engineer|pull request/i, path)
  const cacheable = !aliases.has(path) && path !== "/diagnostic"
  assert.equal(response.headers.get("cache-control"), cacheable ? shared : privateOnly, path)
  if (cacheable) {
    for (const key of ["set-cookie", "pragma", "expires"]) assert(!response.headers.has(key), path + " " + key)
    assert.doesNotMatch(head, /http-equiv="(?:cache-control|pragma|expires)"/i, path)
  }
}
for (const path of [
  "/api/public/programmes", "/api/v1/health/live", "/api/missing", "/login", "/signup", "/dashboard/admin",
  "/learn/intro", "/admin", "/account/password", "/os/practice/sql", "/career-os/profile", "/verify/example",
  "/checkout", "/programmes/missing-qa-course", "/colleges/missing-qa-page",
]) {
  const response = await get(path)
  assert.equal(response.headers.get("cache-control"), privateOnly, path)
  assert.equal(response.status, path.includes("missing") || path === "/admin" ? 404 : 200, path)
}
console.log("Verified", paths.length, "sitemap URLs, alias canonicals and public/private cache boundaries")
