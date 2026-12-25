/**
 * Deterministic grading for the SkyLab workplace simulation.
 * Uses the bundled Retail Sales dataset. No database is contacted.
 */
import {
  BUGGY_AI_SQL,
  CORRECT_REGION_SQL,
  EXPECTED_REGION_ROWS,
  EXPECTED_VALID_ORDERS,
  NULL_REGION_COUNT,
  RAW_ORDER_COUNT,
  countBugsCaught,
  gradePartA,
  gradePartB,
  gradeWorkplaceSubmission,
  publicReceiptLeaksPrivateTelemetry,
  resultMatchesExpected,
  toPublicWorkReceipt,
} from "../server/src/lib/workplace-simulation.ts"
import { runNorthwindSql } from "../server/src/lib/skylent-labs/sql/engine.ts"

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

async function main() {
  console.log("1. Retail Sales still has 180 orders, 166 valid rows, and 2 NULL regions")
  const raw = await runNorthwindSql("SELECT COUNT(*) AS orders FROM retail_sales")
  assert(Number(raw.rows[0]?.[0]) === RAW_ORDER_COUNT, `expected ${RAW_ORDER_COUNT} orders, got ${raw.rows[0]?.[0]}`)
  const valid = await runNorthwindSql(
    "SELECT COUNT(*) AS orders FROM retail_sales WHERE returned = 'no' AND units > 0 AND unit_price > 0",
  )
  assert(Number(valid.rows[0]?.[0]) === EXPECTED_VALID_ORDERS, `expected ${EXPECTED_VALID_ORDERS} valid orders`)
  const nulls = await runNorthwindSql(
    "SELECT COUNT(*) AS orders FROM retail_sales WHERE region IS NULL AND returned = 'no' AND units > 0 AND unit_price > 0",
  )
  assert(Number(nulls.rows[0]?.[0]) === NULL_REGION_COUNT, `expected ${NULL_REGION_COUNT} NULL regions`)

  console.log("2. The correct regional query matches the expected result set")
  const correct = await runNorthwindSql(CORRECT_REGION_SQL)
  assert(resultMatchesExpected({ columns: correct.columns, rows: correct.rows }), "correct query should match expected rows")
  assert(JSON.stringify(correct.rows) === JSON.stringify(EXPECTED_REGION_ROWS.map((row) => [...row])), "expected rows drifted from the dataset")

  console.log("3. The AI query contains 3 silent bugs and fails grading")
  const buggy = await runNorthwindSql(BUGGY_AI_SQL)
  assert(!resultMatchesExpected({ columns: buggy.columns, rows: buggy.rows }), "buggy AI SQL must not match")
  assert(countBugsCaught({ columns: buggy.columns, rows: buggy.rows }) === 0, "unfixed AI SQL should catch 0 bugs")
  const buggyGrade = await gradePartB(BUGGY_AI_SQL)
  assert(!buggyGrade.passed && buggyGrade.bugsCaught === 0, "buggy Part B must fail")

  console.log("4. Each remaining silent bug keeps the submission from passing")
  const nullBug = await runNorthwindSql(`SELECT region, COUNT(*) AS orders, SUM(units) AS units
FROM retail_sales WHERE returned = 'no' AND units > 0 AND unit_price > 0 AND region IS NOT NULL
GROUP BY region`)
  assert(!resultMatchesExpected({ columns: nullBug.columns, rows: nullBug.rows }), "dropping NULL regions must fail")
  assert(countBugsCaught({ columns: nullBug.columns, rows: nullBug.rows }) < 3, "NULL exclusion must leave a bug unfixed")
  const grainBug = await runNorthwindSql(`SELECT city AS region, COUNT(*) AS orders, SUM(units) AS units
FROM retail_sales WHERE returned = 'no' AND units > 0 AND unit_price > 0
GROUP BY city`)
  assert(!resultMatchesExpected({ columns: grainBug.columns, rows: grainBug.rows }), "city grain must fail")
  assert(countBugsCaught({ columns: grainBug.columns, rows: grainBug.rows }) < 3, "wrong grain must leave a bug unfixed")
  const returnsBug = await runNorthwindSql(`SELECT region, COUNT(*) AS orders, SUM(units) AS units
FROM retail_sales WHERE units > 0 AND unit_price > 0
GROUP BY region`)
  assert(!resultMatchesExpected({ columns: returnsBug.columns, rows: returnsBug.rows }), "keeping returns must fail")
  assert(countBugsCaught({ columns: returnsBug.columns, rows: returnsBug.rows }) < 3, "returned-order inflation must leave a bug unfixed")

  console.log("5. Part A and Part B accept the clean regional query")
  const partA = await gradePartA(CORRECT_REGION_SQL)
  const partB = await gradePartB(CORRECT_REGION_SQL)
  assert(partA.passed, partA.message)
  assert(partB.passed && partB.bugsCaught === 3, partB.message)

  console.log("6. A full submission needs both queries and a 3-line decision note")
  const failedNote = await gradeWorkplaceSubmission({
    partASql: CORRECT_REGION_SQL,
    partBSql: CORRECT_REGION_SQL,
    decisionNote: "Only one line.",
  })
  assert(!failedNote.passed, "a one-line note must fail")
  const passed = await gradeWorkplaceSubmission({
    partASql: CORRECT_REGION_SQL,
    partBSql: CORRECT_REGION_SQL,
    decisionNote: "Valid sales keep 166 orders.\nThe AI query hid NULL regions, grouped by city, and kept returns.\nPublish the regional report and do not coach cities from the bad grain.",
  })
  assert(passed.passed && passed.bugsCaught === 3, passed.message)

  console.log("7. The public receipt serializer omits private telemetry")
  const publicReceipt = toPublicWorkReceipt({
    receiptId: "WR-2026-A1B2C3D4",
    learnerName: "Test Learner",
    track: "Data Analytics",
    challenge: "Fundamentals + AI Audit",
    outputSummary: "Valid regional sales after removing returned orders and invalid rows: 166 orders. Two orders with no region stay in the report.",
    bugsCaught: 3,
    completedAt: new Date("2026-12-25T12:00:00Z"),
  })
  assert(!publicReceiptLeaksPrivateTelemetry(publicReceipt), "public receipt leaked telemetry keys")
  assert(!("timeTakenSec" in publicReceipt) && !("attempts" in publicReceipt), "public receipt object still has private fields")

  console.log("Workplace grading checks passed")
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
