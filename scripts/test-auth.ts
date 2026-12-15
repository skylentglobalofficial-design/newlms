import "dotenv/config"
import crypto from "node:crypto"
import { AuthProvider, RoleName, PrismaClient } from "@prisma/client"
import { ensureRole } from "../server/src/lib/auth.js"
import { resolveGoogleAccount, type GoogleIdTokenClaims } from "../server/src/lib/google-oauth.js"
import { GoogleEmailLinkBlockedError } from "../server/src/lib/google-link.js"
import {
  createOAuthState,
  verifySignedOAuthState,
} from "../server/src/lib/oauth-state.js"
import { TEST_CONSENT } from "./test-consent-payload.ts"

const prisma = new PrismaClient()
const API_BASE = process.env.API_BASE ?? "http://localhost:3000/api/v1"

type CookieJar = Map<string, string>

function parseSetCookie(headers: string[] | undefined, jar: CookieJar) {
  if (!headers) return
  for (const header of headers) {
    const [pair] = header.split(";")
    const index = pair.indexOf("=")
    if (index === -1) continue
    const name = pair.slice(0, index).trim()
    const value = pair.slice(index + 1).trim()
    if (value) jar.set(name, value)
    else jar.delete(name)
  }
}

function cookieHeader(jar: CookieJar): string {
  return Array.from(jar.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join("; ")
}

async function request(
  jar: CookieJar,
  path: string,
  options: { method?: string; body?: unknown; csrf?: boolean; csrfToken?: string } = {},
) {
  const headers: Record<string, string> = {}
  const cookie = cookieHeader(jar)
  if (cookie) headers.Cookie = cookie
  if (options.body !== undefined) headers["Content-Type"] = "application/json"
  if (options.csrf) {
    headers["X-CSRF-Token"] = options.csrfToken ?? jar.get("csrf") ?? ""
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    redirect: "manual",
  })

  const setCookie = response.headers.getSetCookie?.() ?? []
  parseSetCookie(setCookie, jar)

  const text = await response.text()
  let data: unknown = null
  if (text) {
    const contentType = response.headers.get("content-type") ?? ""
    if (contentType.includes("application/json")) {
      data = JSON.parse(text)
    } else {
      data = text
    }
  }
  return { response, data }
}

function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex")
}

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message)
}

function assertNoSecrets(payload: unknown) {
  const serialized = JSON.stringify(payload)
  assert(!serialized.includes("passwordHash"), "Response leaked passwordHash")
  assert(!serialized.includes("secretHash"), "Response leaked secretHash")
  assert(!serialized.includes("tokenHash"), "Response leaked tokenHash")
}

function googleClaims(sub: string, email: string, name?: string): GoogleIdTokenClaims {
  return {
    sub,
    email,
    email_verified: true,
    name,
    iss: "https://accounts.google.com",
    aud: process.env.GOOGLE_CLIENT_ID ?? "test-client-id",
    exp: Math.floor(Date.now() / 1000) + 3600,
  }
}

async function main() {
  const jar: CookieJar = new Map()
  const email = `auth-test-${Date.now()}@example.com`
  const password = "test-password-123"
  const displayName = "Auth Test User"

  console.log("1. Signup → me → logout → me rejected")
  const csrfBootstrap = await request(jar, "/auth/csrf")
  assert(csrfBootstrap.response.ok, "CSRF bootstrap failed")
  assert(jar.has("csrf"), "CSRF cookie missing")
  const csrfBootstrapped = jar.get("csrf")
  const csrfAgain = await request(jar, "/auth/csrf")
  assert(csrfAgain.response.ok, "CSRF refresh failed")
  assert(jar.get("csrf") === csrfBootstrapped, "CSRF refresh must keep the existing cookie")

  const csrfBeforeSignup = jar.get("csrf")
  const signup = await request(jar, "/auth/signup", {
    method: "POST",
    csrf: true,
    body: { consent: TEST_CONSENT, displayName, email, password },
  })
  assert(signup.response.status === 201, `Signup failed: ${signup.response.status}`)
  assert(jar.get("csrf") === csrfBeforeSignup, "Signup must not rotate the CSRF cookie")
  assert(signup.data.user?.email === email, "Signup email mismatch")
  assertNoSecrets(signup.data)
  assert(jar.has("sid"), "Session cookie missing after signup")

  const meAfterSignup = await request(jar, "/auth/me")
  assert(meAfterSignup.response.ok, "/auth/me failed after signup")
  assertNoSecrets(meAfterSignup.data)
  const restored = await request(jar, "/auth/session")
  assert(restored.response.status === 200, "Session should restore after signup")
  assert(restored.response.headers.get("cache-control")?.includes("no-store"), "Session must not be cached")
  assert(JSON.stringify(restored.data) === JSON.stringify(meAfterSignup.data), "Session and /me must agree")
  assertNoSecrets(restored.data)

  const logout = await request(jar, "/auth/logout", { method: "POST", csrf: true, body: {} })
  assert(logout.response.ok, "Logout failed")

  const meAfterLogout = await request(jar, "/auth/me")
  assert(meAfterLogout.response.status === 401, "/auth/me should fail after logout")

  console.log("2. Duplicate signup rejected")
  const dupCsrf = await request(jar, "/auth/csrf")
  assert(dupCsrf.response.ok, "CSRF bootstrap failed for duplicate signup test")
  const duplicate = await request(jar, "/auth/signup", {
    method: "POST",
    csrf: true,
    body: { consent: TEST_CONSENT, displayName, email, password },
  })
  assert(duplicate.response.status === 409, "Duplicate signup should be rejected")

  console.log("3. Valid login")
  jar.clear()
  const loginCsrf = await request(jar, "/auth/csrf")
  assert(loginCsrf.response.ok, "CSRF bootstrap failed for login")
  const csrfBeforeLogin = jar.get("csrf")
  const login = await request(jar, "/auth/login", {
    method: "POST",
    csrf: true,
    body: { email, password },
  })
  assert(login.response.ok, "Valid login failed")
  assert(jar.get("csrf") === csrfBeforeLogin, "Login must not rotate the CSRF cookie")
  assertNoSecrets(login.data)
  assert(jar.has("sid"), "Session cookie missing after login")

  console.log("4. Invalid login rejected")
  const badLogin = await request(jar, "/auth/login", {
    method: "POST",
    csrf: true,
    body: { email, password: "wrong-password" },
  })
  assert(badLogin.response.status === 401, "Invalid login should be rejected")
  assert(badLogin.data.error === "Invalid email or password", "Invalid login message mismatch")

  console.log("5. Invalid/expired session rejected")
  const meValid = await request(jar, "/auth/me")
  assert(meValid.response.ok, "/auth/me should work with valid session")

  jar.delete("sid")
  const guest = await request(jar, "/auth/session")
  assert(guest.response.status === 204 && guest.data === null, "Signed-out session should be empty")
  assert(guest.response.headers.get("cache-control")?.includes("no-store"), "Guest session must not be cached")
  const meNoCookie = await request(jar, "/auth/me")
  assert(meNoCookie.response.status === 401, "/auth/me should fail without session cookie")

  const relogin = await request(jar, "/auth/login", {
    method: "POST",
    csrf: true,
    body: { email, password },
  })
  assert(relogin.response.ok, "Re-login failed for expiry test")
  const activeSid = jar.get("sid")
  assert(activeSid, "Missing session cookie before expiry test")

  await prisma.session.updateMany({
    where: { secretHash: hashSessionToken(activeSid) },
    data: { expiresAt: new Date(Date.now() - 1000) },
  })
  const expired = await request(jar, "/auth/session")
  assert(expired.response.status === 204 && expired.data === null, "Expired session should be empty")
  const meExpired = await request(jar, "/auth/me")
  assert(meExpired.response.status === 401, "Expired session should be rejected")

  console.log("6. Invalid CSRF rejected")
  const csrfForRejection = await request(jar, "/auth/csrf")
  assert(csrfForRejection.response.ok, "CSRF bootstrap failed for CSRF rejection test")
  const badCsrf = await request(jar, "/auth/login", {
    method: "POST",
    csrf: true,
    csrfToken: "invalid-csrf-token",
    body: { email, password },
  })
  assert(badCsrf.response.status === 403, "Invalid CSRF should be rejected")

  console.log("7. Google OAuth start route")
  const googleConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID
    && process.env.GOOGLE_CLIENT_SECRET
    && process.env.GOOGLE_REDIRECT_URI,
  )
  const googleStart = await request(new Map(), "/auth/google")
  if (googleConfigured) {
    assert(googleStart.response.status === 302, "Google OAuth start should redirect")
    const location = googleStart.response.headers.get("location") ?? ""
    assert(location.includes("accounts.google.com/o/oauth2"), "Google OAuth redirect URL missing")
  } else {
    assert(googleStart.response.status === 503, "Google OAuth start should report missing config")
  }

  console.log("8. Invalid OAuth state rejected")
  const badCallback = await request(new Map(), "/auth/google/callback?code=fake-code&state=invalid-state")
  assert(badCallback.response.status === 302, "Invalid OAuth callback should redirect")
  const badLocation = badCallback.response.headers.get("location") ?? ""
  assert(badLocation.includes("error=oauth_state"), "Invalid OAuth state should redirect with oauth_state error")

  console.log("9. OAuth callback provider error handled")
  const deniedCallback = await request(new Map(), "/auth/google/callback?error=access_denied")
  assert(deniedCallback.response.status === 302, "OAuth provider error should redirect")
  const deniedLocation = deniedCallback.response.headers.get("location") ?? ""
  assert(deniedLocation.includes("error=oauth_denied"), "OAuth provider error should redirect with oauth_denied")

  console.log("10. OAuth state signing helpers")
  const signed = createOAuthState({ returnTo: "/courses/data-analytics" })
  const verified = verifySignedOAuthState(signed.signed)
  assert(verified?.state === signed.state, "Signed OAuth state should verify")
  assert(verified?.returnTo === "/courses/data-analytics", "OAuth returnTo should round-trip")

  console.log("11. Matching email does not link Google onto a password account")
  const linkEmail = `google-link-${Date.now()}@example.com`
  const studentRole = await ensureRole(RoleName.STUDENT)
  const passwordUser = await prisma.user.create({
    data: {
      email: linkEmail,
      displayName: "Password User",
      passwordHash: "hashed-placeholder",
      roles: { create: { roleId: studentRole.id } },
    },
  })
  let linkBlocked = false
  try {
    await resolveGoogleAccount(googleClaims(`google-sub-${Date.now()}`, linkEmail, "Google User"))
  } catch (error) {
    linkBlocked = error instanceof GoogleEmailLinkBlockedError
  }
  assert(linkBlocked, "Google must not link to a password account from the email alone")
  const identityCount = await prisma.userIdentity.count({
    where: { userId: passwordUser.id, provider: AuthProvider.GOOGLE },
  })
  assert(identityCount === 0, "No Google identity should be stored for the password account")

  console.log("12. Duplicate Google identity cannot create duplicate users")
  const googleEmail = `google-only-${Date.now()}@example.com`
  const googleSub = `google-sub-dup-${Date.now()}`
  const firstGoogleUser = await resolveGoogleAccount(googleClaims(googleSub, googleEmail, "Google Only"), { policyVersion: TEST_CONSENT.policyVersion })
  const secondGoogleUser = await resolveGoogleAccount(googleClaims(googleSub, googleEmail, "Google Only"), { policyVersion: TEST_CONSENT.policyVersion })
  assert(firstGoogleUser.id === secondGoogleUser.id, "Same Google subject should resolve to one user")
  const googleUserCount = await prisma.user.count({ where: { email: googleEmail } })
  assert(googleUserCount === 1, "Duplicate Google login should not create duplicate users")

  console.log("13. Authenticated learner can update display name")
  const profileJar: CookieJar = new Map()
  const profileEmail = `auth-profile-${Date.now()}@example.com`
  await request(profileJar, "/auth/csrf")
  const profileSignup = await request(profileJar, "/auth/signup", {
    method: "POST",
    csrf: true,
    body: { consent: TEST_CONSENT, displayName: "Before Name", email: profileEmail, password: "test-password-123" },
  })
  assert(profileSignup.response.status === 201, "Profile signup should succeed")
  const profilePatch = await request(profileJar, "/auth/me", {
    method: "PATCH",
    csrf: true,
    body: { displayName: "After Name" },
  })
  assert(profilePatch.response.ok, "PATCH /auth/me should succeed")
  const patched = profilePatch.data as { user?: { displayName?: string; name?: string } }
  assert(patched.user?.displayName === "After Name", "Display name should update")
  const meAfterPatch = await request(profileJar, "/auth/me")
  const meData = meAfterPatch.data as { user?: { displayName?: string } }
  assert(meData.user?.displayName === "After Name", "Session /me should reflect the new display name")

  const anonPatch = await request(new Map(), "/auth/me", {
    method: "PATCH",
    csrf: true,
    body: { displayName: "Hacker" },
  })
  assert(anonPatch.response.status === 401, "Unauthenticated profile update should be rejected")

  console.log("All auth lifecycle checks passed.")
  await prisma.$disconnect()
}

main().catch(async (error) => {
  console.error(error)
  await prisma.$disconnect()
  process.exit(1)
})
