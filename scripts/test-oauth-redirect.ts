import { buildGoogleAuthorizationUrl, getGoogleOAuthConfig } from "../server/src/lib/google-oauth.ts"
import {
  resolveBrowserReturnOrigin,
  resolveGoogleRedirectUri,
} from "../server/src/lib/oauth-redirect.ts"
import { oauthErrorRedirect, oauthSuccessRedirect, sanitizeReturnTo as sanitizeServerReturnTo } from "../server/src/lib/safe-redirect.ts"
import { apexRedirectLocation, canonicalUrlForPath, injectCanonicalLink, injectOpenGraphMeta } from "../server/src/lib/public-host.ts"
import { loginFor, sanitizeReturnTo, visitorReturnTo } from "../src/lib/safe-return.ts"
import { readFileSync } from "node:fs"

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const LOCAL_CALLBACK = "http://localhost:5173/api/v1/auth/google/callback"
const PUBLIC_CALLBACK = "https://skylent.live/api/v1/auth/google/callback"
const PRODUCTION_REQUEST = { protocol: "https", hostname: "skylent.live" }

const saved = {
  NODE_ENV: process.env.NODE_ENV,
  FRONTEND_URL: process.env.FRONTEND_URL,
  GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
}

function restoreEnv() {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

function productionEnv(overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "production",
    FRONTEND_URL: "https://skylent.live",
    GOOGLE_REDIRECT_URI: LOCAL_CALLBACK,
    ...overrides,
  }
}

try {
  console.log("1. Production ignores a localhost GOOGLE_REDIRECT_URI")
  const fromFrontend = resolveGoogleRedirectUri(productionEnv())
  assert(fromFrontend === PUBLIC_CALLBACK, `expected public callback, got ${fromFrontend}`)
  assert(!fromFrontend?.includes("localhost"), "production callback must not contain localhost")

  console.log("2. Production uses the request host when FRONTEND_URL is also localhost")
  const fromRequest = resolveGoogleRedirectUri(
    productionEnv({ FRONTEND_URL: "http://localhost:5173" }),
    PRODUCTION_REQUEST,
  )
  assert(fromRequest === PUBLIC_CALLBACK, `expected request-host callback, got ${fromRequest}`)

  console.log("3. Production without a public origin does not invent a localhost callback")
  const unavailable = resolveGoogleRedirectUri(productionEnv({ FRONTEND_URL: "http://localhost:5173" }))
  assert(unavailable === null, "localhost production settings must not produce a callback")

  console.log("4. The configured public site wins over www")
  const apexCallback = resolveGoogleRedirectUri(
    productionEnv(),
    { protocol: "https", hostname: "www.skylent.live" },
  )
  assert(apexCallback === PUBLIC_CALLBACK, `www request must still use the apex callback, got ${apexCallback}`)

  console.log("5. An explicit public HTTPS callback is kept")
  const configured = resolveGoogleRedirectUri(
    productionEnv({ GOOGLE_REDIRECT_URI: PUBLIC_CALLBACK }),
    { protocol: "https", hostname: "www.skylent.live" },
  )
  assert(configured === PUBLIC_CALLBACK, "configured public callback must win")

  console.log("6. Local development may still use localhost")
  const devCallback = resolveGoogleRedirectUri({
    NODE_ENV: "development",
    GOOGLE_REDIRECT_URI: LOCAL_CALLBACK,
    FRONTEND_URL: "http://localhost:5173",
  })
  assert(devCallback === LOCAL_CALLBACK, "development must keep an explicit localhost callback")
  assert(
    resolveGoogleRedirectUri({ NODE_ENV: "development", FRONTEND_URL: "http://localhost:5173" }) === null,
    "development must not invent a callback when GOOGLE_REDIRECT_URI is unset",
  )

  console.log("7. Production return URL is https://skylent.live/login")
  process.env.NODE_ENV = "production"
  process.env.FRONTEND_URL = "https://skylent.live"
  process.env.GOOGLE_REDIRECT_URI = LOCAL_CALLBACK
  const success = oauthSuccessRedirect({ returnTo: "/courses/data-analytics" }, PRODUCTION_REQUEST)
  const error = oauthErrorRedirect("oauth_state", PRODUCTION_REQUEST)
  assert(success.startsWith("https://skylent.live/login?"), `success redirect was ${success}`)
  assert(success.includes("returnTo=%2Fcourses%2Fdata-analytics"), "returnTo must stay on the login route")
  assert(error === "https://skylent.live/login?error=oauth_state", `error redirect was ${error}`)
  assert(!success.includes("localhost") && !error.includes("localhost"), "production redirects must not use localhost")
  const fromWww = oauthSuccessRedirect({}, { protocol: "https", hostname: "www.skylent.live" })
  assert(fromWww.startsWith("https://skylent.live/login?"), `www return URL was ${fromWww}`)

  console.log("8. A localhost FRONTEND_URL does not override the public request host")
  process.env.FRONTEND_URL = "http://localhost:5173"
  const recovered = oauthSuccessRedirect({}, PRODUCTION_REQUEST)
  assert(recovered.startsWith("https://skylent.live/login?"), `recovered redirect was ${recovered}`)
  assert(!recovered.includes("localhost"), "recovered production redirect must not use localhost")
  assert(
    resolveBrowserReturnOrigin({ NODE_ENV: "development" }) === "http://localhost:5173",
    "development without FRONTEND_URL stays on localhost",
  )

  console.log("9. Authorization URL uses the public callback")
  process.env.NODE_ENV = "production"
  process.env.FRONTEND_URL = "https://skylent.live"
  process.env.GOOGLE_REDIRECT_URI = LOCAL_CALLBACK
  process.env.GOOGLE_CLIENT_ID = "test-client"
  process.env.GOOGLE_CLIENT_SECRET = "test-secret"
  const config = getGoogleOAuthConfig(PRODUCTION_REQUEST)
  assert(config?.redirectUri === PUBLIC_CALLBACK, `config redirect was ${config?.redirectUri}`)
  const authorizationUrl = new URL(buildGoogleAuthorizationUrl({ state: "state", nonce: "nonce", req: PRODUCTION_REQUEST }))
  assert(authorizationUrl.origin === "https://accounts.google.com", "authorization host must stay Google")
  assert(authorizationUrl.searchParams.get("redirect_uri") === PUBLIC_CALLBACK, "authorization redirect_uri must be public")
  assert(!authorizationUrl.toString().includes("localhost"), "authorization URL must not contain localhost")

  console.log("10. Sign-in return paths stay on this site")
  const returnCases: Array<[unknown, string | null]> = [
    ["/career-os", "/career-os"],
    ["/learn/data-analytics?lesson=1#notes", "/learn/data-analytics?lesson=1#notes"],
    ["  /dashboard/student  ", "/dashboard/student"],
    ["https://evil.example/login", null],
    ["http://evil.example", null],
    ["//evil.example", null],
    ["///evil.example", null],
    ["/\\evil.example", null],
    ["javascript:alert(1)", null],
    ["", null],
    ["   ", null],
    [null, null],
    [undefined, null],
  ]
  for (const [input, expected] of returnCases) {
    assert(sanitizeReturnTo(input) === expected, `client return ${JSON.stringify(input)} became ${JSON.stringify(sanitizeReturnTo(input))}`)
    assert(sanitizeServerReturnTo(input) === expected, `server return ${JSON.stringify(input)} became ${JSON.stringify(sanitizeServerReturnTo(input))}`)
  }
  const loginPage = readFileSync(new URL("../src/pages/LoginPage.tsx", import.meta.url), "utf8")
  assert(/const returnTo = sanitizeReturnTo\(redirectState\?\.returnTo\)/.test(loginPage), "Login navigates only a sanitized return path")
  assert(loginPage.includes("navigate(returnTo, { replace: true })"), "Login replaces the sign-in history entry with the sanitized path")
  assert(loginPage.includes("visitorReturnTo(searchParams.get('returnTo'))"), "Normal sign-in validates public URL returns")
  for(const target of ["/courses?q=full%20stack&audience=Graduate#filters","/sprint?track=deployment","/checkout?kind=workshop&slug=example","/courses/full-career-track","/labs?track=python"]){
    const href=loginFor(new URL(target,"https://skylent.live"))
    const value=new URL(href,"https://skylent.live").searchParams.get("returnTo")
    assert(visitorReturnTo(value)===target,"Sign-in preserves "+target)
  }
  for(const invalid of ["/login","/signup","/api/v1/auth/logout","/dashboard/admin","/courses/../api","/labs/%2e%2e/login","//another.example","/\t/another.example"]){
    assert(visitorReturnTo(invalid)===null,"Reject unsafe or unrelated URL returns")
  }
  assert(!/navigate\(redirectState\?\.returnTo\)/.test(loginPage), "Login must not navigate the raw return path")
  assert(!/navigate\(redirectState\.returnTo\)/.test(loginPage), "Login must not navigate an unsanitized return field")

  console.log("11. www redirects to the apex and HTML names one canonical URL")
  assert(
    apexRedirectLocation("www.skylent.live", "/contact?for=institution") === "https://skylent.live/contact?for=institution",
    "www keeps the path and query",
  )
  assert(apexRedirectLocation("WWW.SKYLENT.LIVE", "/programmes") === "https://skylent.live/programmes", "host match ignores case")
  assert(apexRedirectLocation("skylent.live", "/contact") === null, "the apex is not redirected")
  assert(apexRedirectLocation("127.0.0.1", "/") === null, "local hosts are not redirected")
  assert(apexRedirectLocation("www.skylent.live", "//evil.example") === "https://skylent.live/", "a protocol-relative path cannot leave the apex")
  assert(apexRedirectLocation("www.skylent.live", "/\\evil") === "https://skylent.live/", "a backslash path cannot leave the apex")
  assert(
    canonicalUrlForPath("/programmes/data-analytics-pro") === "https://skylent.live/programmes/data-analytics-pro",
    "programme detail aliases point to the public catalogue canonical",
  )
  for (const listing of ["/programs", "/programmes/"]) {
    assert(canonicalUrlForPath(listing) === "https://skylent.live/programmes", "catalogue aliases match the sitemap")
  }
  assert(canonicalUrlForPath("/courses?q=sql") === "https://skylent.live/programmes", "skill listing is canonical")
  assert(canonicalUrlForPath("/contact?for=institution") === "https://skylent.live/contact", "canonical omits the query")
  assert(canonicalUrlForPath("//evil.example/phish") === "https://skylent.live/", "canonical rejects a protocol-relative path")
  const withCanonical = injectCanonicalLink("<head><title>Skylent</title></head>", "/courses/sql")
  assert(withCanonical.includes('<link rel="canonical" href="https://skylent.live/programmes/sql">'), "HTML gains one canonical link")
  const replaced = injectCanonicalLink(withCanonical, "/")
  assert(replaced.includes('href="https://skylent.live/"') && !replaced.includes("/programmes/sql"), "a later canonical replaces the first")
  const indexHtml = readFileSync(new URL("../index.html", import.meta.url), "utf8")
  const institution = injectOpenGraphMeta(indexHtml, "/institutions")
  assert(institution === injectOpenGraphMeta(indexHtml, "/colleges"), "The legacy URL shares the canonical colleges preview")
  assert(institution.includes("<title>AI &amp; Data Bootcamps for Colleges and Universities | Skylent</title>"), "College share metadata names the actual page")
  assert((institution.match(/property="og:image"/g) ?? []).length === 1, "Share metadata has one main image")
  assert(institution.includes('content="https://skylent.live/images/campus-innovation-hall.jpg"'), "College metadata uses a shipped JPEG")
  const alias = injectOpenGraphMeta(indexHtml, "/programmes/data-analytics-pro/")
  assert(alias.includes("<title>Data Analytics · Skylent</title>"), "Programme aliases use the matching course share title")
  for (const photo of ["campus-innovation-hall.jpg", "hero-studio.jpg", "home-workflow-study.jpg", "home-hero-workspace.jpg"]) {
    const image = readFileSync(new URL(`../public/images/${photo}`, import.meta.url))
    assert(image[0] === 0xff && image[1] === 0xd8, `Share asset ${photo} must be a JPEG`)
  }
  const serverIndex = readFileSync(new URL("../server/src/index.ts", import.meta.url), "utf8")
  assert(serverIndex.includes("apexRedirectLocation") && serverIndex.includes("injectCanonicalLink"), "the server applies the host rules")

  console.log("OAuth redirect checks passed")
} finally {
  restoreEnv()
}
