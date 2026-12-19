import crypto from "node:crypto"
import cors from "cors"
import express, { type NextFunction, type Request, type Response } from "express"
import rateLimit from "express-rate-limit"
import onHeaders from "on-headers"

export const JSON_BODY_LIMIT = process.env.JSON_BODY_LIMIT ?? "500kb"
export const NO_STORE = "no-store, no-cache, must-revalidate, proxy-revalidate"

const SAFE_REQUEST_ID = /^[a-zA-Z0-9._-]{1,64}$/

export function resolveRequestId(headerValue: string | string[] | undefined): string {
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue
  const trimmed = raw?.trim() ?? ""
  return SAFE_REQUEST_ID.test(trimmed) ? trimmed : crypto.randomUUID()
}

export function requestCorrelationId(request: Request, response: Response, next: NextFunction) {
  const id = resolveRequestId(request.headers["x-request-id"])
  response.locals.requestId = id
  response.setHeader("X-Request-Id", id)
  next()
}

export function getAllowedOrigins(): string[] {
  const explicit = process.env.CORS_ALLOWED_ORIGINS
    ?.split(",")
    .map((value) => value.trim())
    .filter(Boolean) ?? []

  if (explicit.length > 0) return expandSkylentSiteOrigins(explicit)

  const origins = new Set<string>(["https://skylent.live"])
  const frontend = process.env.FRONTEND_URL?.trim()
  if (frontend) origins.add(frontend)

  if (process.env.NODE_ENV !== "production") {
    for (const port of [5173, 8443, 3000, 4173]) {
      origins.add(`http://localhost:${port}`)
      origins.add(`http://127.0.0.1:${port}`)
    }
  }

  return expandSkylentSiteOrigins([...origins])
}

/**
 * Apex, www, and compiled Skylent Native APK shells (`https://app.skylent.local` & `capacitor://localhost`)
 * are first-party origins. External/untrusted web domains are strictly rejected.
 */
function expandSkylentSiteOrigins(origins: string[]): string[] {
  const next = new Set(origins)
  for (const origin of origins) {
    try {
      const url = new URL(origin)
      if (url.hostname === "skylent.live" || url.hostname === "www.skylent.live") {
        next.add(`${url.protocol}//www.skylent.live`)
        next.add(`${url.protocol}//skylent.live`)
        next.add("https://app.skylent.local")
        next.add("capacitor://localhost")
        next.add("http://localhost")
        next.add("https://localhost")
      }
    } catch {
      // Ignore malformed allow-list entries; cors will reject them as usual.
    }
  }
  return [...next]
}

export function createCorsMiddleware() {
  const allowedOrigins = getAllowedOrigins()

  return cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true)
        return
      }
      if (allowedOrigins.includes(origin)) {
        callback(null, true)
        return
      }
      callback(null, false)
    },
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-CSRF-Token",
      "X-Request-Id",
      "X-Skylent-Client",
      "X-Skylent-App-Version",
    ],
  })
}

export const authCredentialsRateLimit = rateLimit({
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000),
  max: Number(process.env.AUTH_RATE_LIMIT_MAX ?? 20),
  standardHeaders: true,
  legacyHeaders: false,
  handler(_request, response) {
    response.status(429).json({ error: "Too many attempts. Please try again later." })
  },
})

export function jsonBodyParser() {
  return express.json({ limit: JSON_BODY_LIMIT })
}

export function securityHeaders(request: Request, response: Response, next: NextFunction) {
  const id = resolveRequestId(request.headers["x-request-id"])
  response.locals.requestId = id
  response.setHeader("X-Request-Id", id)
  response.setHeader("X-Content-Type-Options", "nosniff")
  response.setHeader("X-Frame-Options", "DENY")
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin")
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
  if (process.env.NODE_ENV === "production") {
    response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    if (!response.hasHeader("Content-Security-Policy")) {
      response.setHeader("Content-Security-Policy", "frame-ancestors 'none'")
    }
    // Enforce at send time, including API media handlers that set their own cache policy.
    if (/^\/(?:api(?:\/|$)|dashboard|learn|admin|login|signup|account|os(?:\/|$))/i.test(request.path)) {
      onHeaders(response, () => response.setHeader("Cache-Control", NO_STORE))
    }
  }
  next()
}
