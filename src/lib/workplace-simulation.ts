/** Browser helpers for the SkyLab workplace simulation. Server grading remains authoritative. */

export const WORKPLACE_RECEIPT_PATTERN = /^WR-\d{4}-[A-Z0-9]{8}$/

export const EXPECTED_REGION_ROWS: ReadonlyArray<readonly [string, string, string]> = [
  ["South", "43", "207"],
  ["West", "46", "203"],
  ["North", "39", "170"],
  ["East", "36", "163"],
  ["", "2", "12"],
]

export const BUGGY_AI_SQL = `SELECT city AS region,
       COUNT(*) AS orders,
       SUM(units) AS units
FROM retail_sales
WHERE units > 0
  AND unit_price > 0
  AND region IS NOT NULL
GROUP BY city
ORDER BY units DESC`

export const INSPECT_QUERIES = [
  { id: "count", label: "Count all orders", sql: "SELECT COUNT(*) AS orders FROM retail_sales" },
  { id: "returns", label: "Count returned orders", sql: "SELECT returned, COUNT(*) AS orders FROM retail_sales GROUP BY returned" },
  { id: "null-region", label: "Find orders with no region", sql: "SELECT order_id, region, city, returned, units, unit_price FROM retail_sales WHERE region IS NULL" },
  { id: "invalid", label: "Find invalid units or prices", sql: "SELECT order_id, units, unit_price, returned FROM retail_sales WHERE units <= 0 OR unit_price <= 0" },
] as const

export type QueryOutput = { headers: string[]; rows: string[][]; truncated: boolean }

function cellKey(value: string | undefined): string {
  const text = (value ?? "").trim()
  if (!text || text.toUpperCase() === "NULL") return ""
  const numeric = Number(text)
  if (Number.isFinite(numeric) && /^-?\d+(\.\d+)?$/.test(text)) return String(numeric)
  return text
}

export function outputMatchesExpected(output: QueryOutput): boolean {
  const headers = output.headers.map((header) => header.trim().toLowerCase())
  if (headers.length !== 3) return false
  const regionIndex = headers.indexOf("region")
  const ordersIndex = headers.indexOf("orders")
  const unitsIndex = headers.indexOf("units")
  if (regionIndex < 0 || ordersIndex < 0 || unitsIndex < 0) return false
  if (output.rows.length !== EXPECTED_REGION_ROWS.length) return false
  const got = output.rows
    .map((row) => [cellKey(row[regionIndex]), cellKey(row[ordersIndex]), cellKey(row[unitsIndex])].join("|"))
    .sort()
  const want = EXPECTED_REGION_ROWS.map((row) => row.map(cellKey).join("|")).sort()
  return got.every((row, index) => row === want[index])
}

export function countBugsCaught(output: QueryOutput | null): number {
  if (!output) return 0
  const headers = output.headers.map((header) => header.trim().toLowerCase())
  const regionIndex = headers.indexOf("region")
  const ordersIndex = headers.indexOf("orders")
  const unitsIndex = headers.indexOf("units")
  if (regionIndex < 0 || ordersIndex < 0 || unitsIndex < 0) return 0
  const regions = output.rows.map((row) => cellKey(row[regionIndex]))
  const named = new Set(["South", "West", "North", "East"])
  const hasNullRegion = regions.some((region) => region === "")
  const grainOk =
    output.rows.length === 5 &&
    regions.filter((region) => named.has(region)).length === 4 &&
    hasNullRegion
  const orderTotal = output.rows.reduce((sum, row) => sum + Number(row[ordersIndex] ?? 0), 0)
  const unitTotal = output.rows.reduce((sum, row) => sum + Number(row[unitsIndex] ?? 0), 0)
  return Number(hasNullRegion) + Number(grainOk) + Number(orderTotal === 166 && unitTotal === 755)
}

export function decisionNoteReady(note: string): boolean {
  const lines = note.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  return lines.length === 3 && note.trim().length >= 24 && note.trim().length <= 600
}
