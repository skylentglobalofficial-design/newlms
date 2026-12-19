import { createHash } from "node:crypto"
import { Router } from "express"
import rateLimit from "express-rate-limit"
import { z } from "zod"
import { EXPERIMENT_EVENTS, isExperimentKey } from "../lib/experiments.js"

export const experimentsRouter = Router()

const limit = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_request, response) { response.status(429).end() },
})

const schema = z.strictObject({
  experiment: z.string().max(40),
  variant: z.enum(["control", "b"]),
  event: z.enum(EXPERIMENT_EVENTS),
  visitor: z.string().regex(/^[a-z0-9-]{16,64}$/),
})

/**
 * Public, anonymous. Writes one structured log line and nothing else: no
 * cookie, IP, user agent or database row. Aggregate with scripts/ab-report.ts.
 */
experimentsRouter.post("/events", limit, (request, response) => {
  const body = schema.safeParse(request.body ?? {})
  if (!body.success || !isExperimentKey(body.data.experiment)) return void response.status(400).end()
  const visitor = createHash("sha256").update(body.data.visitor).digest("hex").slice(0, 16)
  console.log("ab_event " + JSON.stringify({ t: new Date().toISOString(), ...body.data, visitor }))
  response.status(204).end()
})
