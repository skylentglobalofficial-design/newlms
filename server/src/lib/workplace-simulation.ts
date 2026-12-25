/**
 * Deterministic grading for the SkyLab workplace simulation.
 * Expected rows come from the Retail Sales practice dataset:
 * 180 orders, 166 valid after removing returns and non-positive units or prices,
 * and 2 valid orders with a NULL region that must stay in the regional report.
 */
import { randomBytes } from "node:crypto"
import { runNorthwindSql } from "./skylent-labs/sql/engine.js"
import { NorthwindSqlError } from "./skylent-labs/sql/errors.js"

export const WORKPLACE_TRACK = "Data Analytics"
export const WORKPLACE_CHALLENGE = "Fundamentals + AI Audit"
export const WORKPLACE_RECEIPT_PATTERN = /^WR-\d{4}-[A-Z0-9]{8}$/

export const EXPECTED_HEADERS = ["region", "orders", "units"] as const

export const EXPECTED_REGION_ROWS: ReadonlyArray<readonly [string | null, number, number]> = [
  ["South", 43, 207],
  ["West", 46, 203],
  ["North", 39, 170],
  ["East", 36, 163],
  [null, 2, 12],
]

export const EXPECTED_VALID_ORDERS = 166
export const EXPECTED_VALID_UNITS = 755
export const RAW_ORDER_COUNT = 180
export const NULL_REGION_COUNT = 2

export const CORRECT_REGION_SQL = `SELECT region,
       COUNT(*) AS orders,
       SUM(units) AS units
FROM retail_sales
WHERE returned = 'no'
  AND units > 0
  AND unit_price > 0
GROUP BY region
ORDER BY units DESC`

/** Three silent bugs: NULL exclusion, city grain, returned orders kept in. */
export const BUGGY_AI_SQL = `SELECT city AS region,
       COUNT(*) AS orders,
       SUM(units) AS units
FROM retail_sales
WHERE units > 0
  AND unit_price > 0
  AND region IS NOT NULL
GROUP BY city
ORDER BY units DESC`

export const PRIVATE_TELEMETRY_KEYS = [
  "time_taken_sec",
  "timeTakenSec",
  "attempts",
  "decision_note",
  "decisionNote",
  "part_a_sql",
  "partASql",
  "part_b_sql",
  "partBSql",
  "rawLogs",
  "raw_logs",
] as const

export type QueryTable = {
  columns: string[]
  rows: Array<Array<string | number | null>>
}

export type GradeResult = {
  passed: boolean
  bugsCaught: number
  message: string
}

export type PublicWorkReceipt = {
  receiptId: string
  learnerName: string
  track: string
  challengeCompleted: string
  verifiedOutputSummary: string
  bugsCaught: string
  completedAt: string
  verifyPath: string
}

export type StoredWorkReceipt = {
  receiptId: string
  learnerName: string
  track: string
  challenge: string
  outputSummary: string
  bugsCaught: number
  completedAt: Date
  timeTakenSec: number
  attempts: number
  decisionNote: string
  partASql: string
  partBSql: string
}

function cellKey(value: string | number | null | undefined): string {
  if (value == null) return ""
  const text = String(value).trim()
  if (!text || text.toUpperCase() === "NULL") return ""
  const numeric = Number(text)
  if (text !== "" && Number.isFinite(numeric) && /^-?\d+(\.\d+)?$/.test(text)) return String(numeric)
  return text
}

export function resultMatchesExpected(table: QueryTable): boolean {
  const headers = table.columns.map((column) => column.trim().toLowerCase())
  if (headers.length !== EXPECTED_HEADERS.length) return false
  const regionIndex = headers.indexOf("region")
  const ordersIndex = headers.indexOf("orders")
  const unitsIndex = headers.indexOf("units")
  if (regionIndex < 0 || ordersIndex < 0 || unitsIndex < 0) return false
  if (table.rows.length !== EXPECTED_REGION_ROWS.length) return false

  const got = table.rows
    .map((row) => [cellKey(row[regionIndex]), cellKey(row[ordersIndex]), cellKey(row[unitsIndex])].join("|"))
    .sort()
  const want = EXPECTED_REGION_ROWS
    .map(([region, orders, units]) => [cellKey(region), cellKey(orders), cellKey(units)].join("|"))
    .sort()
  return got.every((row, index) => row === want[index])
}

export function countBugsCaught(table: QueryTable | null): number {
  if (!table) return 0
  const headers = table.columns.map((column) => column.trim().toLowerCase())
  const regionIndex = headers.indexOf("region")
  const ordersIndex = headers.indexOf("orders")
  const unitsIndex = headers.indexOf("units")
  if (regionIndex < 0 || ordersIndex < 0 || unitsIndex < 0) return 0

  const regions = table.rows.map((row) => cellKey(row[regionIndex]))
  const named = new Set(["South", "West", "North", "East"])
  const hasNullRegion = regions.some((region) => region === "")
  const grainOk =
    table.rows.length === 5 &&
    regions.filter((region) => named.has(region)).length === 4 &&
    hasNullRegion

  const orderTotal = table.rows.reduce((sum, row) => sum + Number(row[ordersIndex] ?? 0), 0)
  const unitTotal = table.rows.reduce((sum, row) => sum + Number(row[unitsIndex] ?? 0), 0)
  const returnsExcluded = orderTotal === EXPECTED_VALID_ORDERS && unitTotal === EXPECTED_VALID_UNITS

  return Number(hasNullRegion) + Number(grainOk) + Number(returnsExcluded)
}

export function verifiedOutputSummary(): string {
  return "Valid regional sales after removing returned orders and invalid rows: 166 orders. Two orders with no region stay in the report."
}

export function decisionNoteLines(note: string): string[] {
  return note
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function isValidDecisionNote(note: string): boolean {
  const lines = decisionNoteLines(note)
  return lines.length === 3 && note.trim().length >= 24 && note.trim().length <= 600
}

export function newReceiptId(year = new Date().getUTCFullYear()): string {
  return `WR-${year}-${randomBytes(4).toString("hex").toUpperCase()}`
}

export function toPublicWorkReceipt(row: {
  receiptId: string
  learnerName: string
  track: string
  challenge: string
  outputSummary: string
  bugsCaught: number
  completedAt: Date | string
}): PublicWorkReceipt {
  const completedAt = row.completedAt instanceof Date ? row.completedAt.toISOString() : row.completedAt
  return {
    receiptId: row.receiptId,
    learnerName: row.learnerName,
    track: row.track,
    challengeCompleted: row.challenge,
    verifiedOutputSummary: row.outputSummary,
    bugsCaught: `${row.bugsCaught}/3`,
    completedAt,
    verifyPath: `/verify/${row.receiptId}`,
  }
}

export function publicReceiptLeaksPrivateTelemetry(payload: unknown): boolean {
  const text = JSON.stringify(payload)
  return PRIVATE_TELEMETRY_KEYS.some((key) => text.includes(`"${key}"`))
}

async function runLearnerSql(sql: string): Promise<QueryTable> {
  const result = await runNorthwindSql(sql)
  return { columns: result.columns, rows: result.rows }
}

export async function gradePartA(sql: string): Promise<GradeResult> {
  try {
    const table = await runLearnerSql(sql)
    const passed = resultMatchesExpected(table)
    return {
      passed,
      bugsCaught: 0,
      message: passed
        ? "Part A matches the valid regional sales report."
        : "Part A does not match the valid regional sales report. Keep returned orders and invalid rows out, and keep orders with no region.",
    }
  } catch (error) {
    const message = error instanceof NorthwindSqlError ? error.message : "The query could not run."
    return { passed: false, bugsCaught: 0, message }
  }
}

export async function gradePartB(sql: string): Promise<GradeResult> {
  try {
    const table = await runLearnerSql(sql)
    const bugsCaught = countBugsCaught(table)
    const passed = resultMatchesExpected(table) && bugsCaught === 3
    return {
      passed,
      bugsCaught,
      message: passed
        ? "Part B matches the valid regional sales report. All 3 bugs are fixed."
        : `Part B still misses the valid regional sales report. Bugs fixed: ${bugsCaught}/3.`,
    }
  } catch (error) {
    const message = error instanceof NorthwindSqlError ? error.message : "The query could not run."
    return { passed: false, bugsCaught: 0, message }
  }
}

export async function gradeWorkplaceSubmission(input: {
  partASql: string
  partBSql: string
  decisionNote: string
}): Promise<{ passed: boolean; bugsCaught: number; message: string; partA: GradeResult; partB: GradeResult }> {
  const partA = await gradePartA(input.partASql)
  const partB = await gradePartB(input.partBSql)
  if (!partA.passed) {
    return { passed: false, bugsCaught: partB.bugsCaught, message: partA.message, partA, partB }
  }
  if (!isValidDecisionNote(input.decisionNote)) {
    return {
      passed: false,
      bugsCaught: partB.bugsCaught,
      message: "Write a 3-line business decision note before submitting.",
      partA,
      partB,
    }
  }
  if (!partB.passed) {
    return { passed: false, bugsCaught: partB.bugsCaught, message: partB.message, partA, partB }
  }
  return {
    passed: true,
    bugsCaught: 3,
    message: "Workplace simulation verified.",
    partA,
    partB,
  }
}
