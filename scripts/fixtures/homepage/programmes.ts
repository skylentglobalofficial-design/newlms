import { readFileSync } from "node:fs"
import { programmeInput, type Programme } from "../../../server/src/lib/programme-schema"

// Exercise the actual initial CMS records, without requiring PostgreSQL for the Vite suite.
export function initialProgrammes(): Programme[] {
  const sql = readFileSync(new URL("../../../prisma/migrations/20261215000000_public_programmes/migration.sql",import.meta.url),"utf8")
  const records = JSON.parse(sql.split("$launch$")[1])
  return records.map(({tuition_slot,...input}:Programme,i:number)=>({
    ...programmeInput.parse(input), tuition_slot, id:"fixture-"+i, revision:1, updated_at:"2026-12-15T00:00:00Z",
  }))
}
