/**
 * Public SkyLab workplace simulation.
 * POST /submit regrades Part A and Part B, then stores private telemetry.
 * GET /receipts/:receiptId returns only the recruiter-facing proof of work.
 */
import { randomUUID } from "node:crypto"
import { Router } from "express"
import rateLimit from "express-rate-limit"
import { z } from "zod"
import { requireCsrf } from "../lib/auth.js"
import { prisma } from "../lib/prisma.js"
import { isDatabaseUnavailableError, isMissingSchemaError } from "../lib/schema-capabilities.js"
import {
  WORKPLACE_CHALLENGE,
  WORKPLACE_RECEIPT_PATTERN,
  WORKPLACE_TRACK,
  gradeWorkplaceSubmission,
  newReceiptId,
  toPublicWorkReceipt,
  verifiedOutputSummary,
} from "../lib/workplace-simulation.js"

export const workplaceRouter = Router()

const submitLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_request, response) {
    response.status(429).json({ error: "Too many simulation submissions. Try again later." })
  },
})

const receiptLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_request, response) {
    response.status(429).json({ error: "Too many receipt checks. Try again later." })
  },
})

const submitSchema = z.object({
  learnerName: z.string().trim().min(2).max(80),
  partASql: z.string().trim().min(12).max(12000),
  partBSql: z.string().trim().min(12).max(12000),
  decisionNote: z.string().trim().min(24).max(600),
  timeTakenSec: z.number().int().min(0).max(86400),
  attempts: z.number().int().min(1).max(100),
})

const UNAVAILABLE = {
  error: "Work receipt storage is not available right now.",
  code: "unavailable" as const,
}

function sendUnavailable(res: import("express").Response, error: unknown) {
  if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
    res.status(503).json(UNAVAILABLE)
    return
  }
  console.error("Workplace receipt failed:", error instanceof Error ? error.name : "unknown")
  res.status(500).json({ error: "The work receipt could not be saved. Try again." })
}

workplaceRouter.post("/submit", submitLimit, requireCsrf, async (req, res) => {
  const body = submitSchema.safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ error: "Check the learner name, both queries, and the 3-line decision note." })
    return
  }

  const graded = await gradeWorkplaceSubmission(body.data)
  if (!graded.passed) {
    res.status(400).json({
      error: graded.message,
      data: { passed: false, bugsCaught: graded.bugsCaught },
    })
    return
  }

  const receiptId = newReceiptId()
  const completedAt = new Date()
  try {
    await prisma.workplaceSimulationReceipt.create({
      data: {
        id: randomUUID(),
        receiptId,
        learnerName: body.data.learnerName,
        track: WORKPLACE_TRACK,
        challenge: WORKPLACE_CHALLENGE,
        outputSummary: verifiedOutputSummary(),
        bugsCaught: 3,
        decisionNote: body.data.decisionNote,
        partASql: body.data.partASql,
        partBSql: body.data.partBSql,
        timeTakenSec: body.data.timeTakenSec,
        attempts: body.data.attempts,
        completedAt,
      },
    })
  } catch (error) {
    sendUnavailable(res, error)
    return
  }

  res.status(201).json({
    data: toPublicWorkReceipt({
      receiptId,
      learnerName: body.data.learnerName,
      track: WORKPLACE_TRACK,
      challenge: WORKPLACE_CHALLENGE,
      outputSummary: verifiedOutputSummary(),
      bugsCaught: 3,
      completedAt,
    }),
  })
})

workplaceRouter.get("/receipts/:receiptId", receiptLimit, async (req, res) => {
  const raw = Array.isArray(req.params.receiptId) ? req.params.receiptId[0] : req.params.receiptId
  const receiptId = (raw ?? "").trim().toUpperCase()
  if (!WORKPLACE_RECEIPT_PATTERN.test(receiptId)) {
    res.status(400).json({ error: "Invalid work receipt ID" })
    return
  }

  try {
    const row = await prisma.workplaceSimulationReceipt.findUnique({
      where: { receiptId },
      select: {
        receiptId: true,
        learnerName: true,
        track: true,
        challenge: true,
        outputSummary: true,
        bugsCaught: true,
        completedAt: true,
      },
    })
    if (!row) {
      res.status(404).json({ data: { valid: false } })
      return
    }
    res.json({ data: { valid: true, ...toPublicWorkReceipt(row) } })
  } catch (error) {
    sendUnavailable(res, error)
  }
})
