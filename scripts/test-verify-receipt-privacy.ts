/**
 * Public work-receipt privacy smoke test.
 * The database is stubbed. A stored row includes private telemetry; the public
 * API and serializer must never return those fields.
 */
process.env.DATABASE_URL = "postgresql://unused:unused@127.0.0.1:1/unused"
process.env.DIRECT_URL = process.env.DATABASE_URL

import { readFileSync } from "node:fs"
import type { AddressInfo } from "node:net"
import express from "express"
import {
  PRIVATE_TELEMETRY_KEYS,
  publicReceiptLeaksPrivateTelemetry,
  toPublicWorkReceipt,
} from "../server/src/lib/workplace-simulation.ts"

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

const PRIVATE_ROW = {
  id: "11111111-1111-4111-8111-111111111111",
  receiptId: "WR-2026-A1B2C3D4",
  learnerName: "Asha Mehta",
  track: "Data Analytics",
  challenge: "Fundamentals + AI Audit",
  outputSummary: "Valid regional sales after removing returned orders and invalid rows: 166 orders. Two orders with no region stay in the report.",
  bugsCaught: 3,
  decisionNote: "Private decision note",
  partASql: "SELECT 1",
  partBSql: "SELECT 2",
  timeTakenSec: 187,
  attempts: 4,
  completedAt: new Date("2026-12-25T12:00:00.000Z"),
  createdAt: new Date("2026-12-25T12:00:00.000Z"),
}

async function main() {
  const { prisma } = await import("../server/src/lib/prisma.ts")
  const { workplaceRouter } = await import("../server/src/routes/workplace.ts")

  type Lookup = (args: { where: { receiptId: string }; select?: Record<string, boolean> }) => Promise<unknown>
  let lookup: Lookup = async () => null
  ;(prisma.workplaceSimulationReceipt as unknown as { findUnique: Lookup }).findUnique = (args) => lookup(args)

  const app = express()
  app.use(express.json())
  app.use("/labs/workplace", workplaceRouter)
  const server = app.listen(0, "127.0.0.1")
  await new Promise<void>((resolve) => server.once("listening", resolve))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/labs/workplace/receipts`

  try {
    console.log("1. A malformed receipt ID is refused")
    const malformed = await fetch(`${base}/bad`)
    assert(malformed.status === 400, `malformed should be 400, got ${malformed.status}`)

    console.log("2. An unknown receipt is 404 valid:false")
    lookup = async () => null
    const unknown = await fetch(`${base}/WR-2026-FFFFFFFF`)
    const unknownBody = (await unknown.json()) as { data?: { valid?: boolean } }
    assert(unknown.status === 404 && unknownBody.data?.valid === false, `unknown should be 404, got ${unknown.status}`)

    console.log("3. A stored receipt returns proof of work and strips private telemetry")
    lookup = async (args) => {
      assert(args.where.receiptId === "WR-2026-A1B2C3D4", "receipt ID should be normalised")
      assert(args.select?.timeTakenSec !== true, "public lookup must not select timeTakenSec")
      assert(args.select?.attempts !== true, "public lookup must not select attempts")
      assert(args.select?.decisionNote !== true, "public lookup must not select decisionNote")
      assert(args.select?.partASql !== true, "public lookup must not select partASql")
      assert(args.select?.partBSql !== true, "public lookup must not select partBSql")
      return PRIVATE_ROW
    }
    const valid = await fetch(`${base}/wr-2026-a1b2c3d4`)
    const validBody = (await valid.json()) as { data?: Record<string, unknown> }
    const payload = JSON.stringify(validBody)
    assert(valid.status === 200 && validBody.data?.valid === true, `valid receipt should be 200, got ${valid.status}`)
    assert(validBody.data?.learnerName === "Asha Mehta", "learner name")
    assert(validBody.data?.track === "Data Analytics", "track")
    assert(validBody.data?.challengeCompleted === "Fundamentals + AI Audit", "challenge")
    assert(validBody.data?.bugsCaught === "3/3", "bugs caught")
    assert(validBody.data?.receiptId === "WR-2026-A1B2C3D4", "receipt ID")
    assert(typeof validBody.data?.verifiedOutputSummary === "string", "output summary")
    assert(typeof validBody.data?.completedAt === "string", "timestamp")
    assert(!publicReceiptLeaksPrivateTelemetry(validBody), "public API leaked a private telemetry key")
    for (const key of PRIVATE_TELEMETRY_KEYS) {
      assert(!payload.includes(key), `public API leaked ${key}`)
    }
    assert(!payload.includes("187") && !payload.includes("Private decision note") && !payload.includes("SELECT 1"), "public API leaked private values")

    console.log("4. The public serializer itself never copies telemetry")
    const serialized = toPublicWorkReceipt(PRIVATE_ROW)
    assert(!publicReceiptLeaksPrivateTelemetry(serialized), "serializer leaked telemetry")

    console.log("5. The verify page source never names private telemetry fields")
    const verifyPage = readFileSync(new URL("../src/pages/VerifyPage.tsx", import.meta.url), "utf8")
    for (const key of ["time_taken_sec", "timeTakenSec", "attempts", "decisionNote", "decision_note", "partASql", "partBSql"]) {
      assert(!verifyPage.includes(key), `VerifyPage mentions ${key}`)
    }
    assert(verifyPage.includes("Copy LinkedIn / Resume Link"), "copy button missing")
    assert(verifyPage.includes("Bugs caught"), "bugs caught label missing")

    console.log("Work receipt privacy checks passed")
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await prisma.$disconnect().catch(() => {})
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
