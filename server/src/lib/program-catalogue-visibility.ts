import type { Prisma } from "@prisma/client"

// Keep this optional metadata out of Program's scalar columns so older catalogue
// databases remain readable before a schema deployment. Keys contain IDs only.
export const PROGRAM_CATALOGUE_VISIBILITY_PREFIX = "program_catalog_visibility_v1:"
type RuntimeDatabase = Pick<Prisma.TransactionClient, "$executeRawUnsafe" | "$queryRawUnsafe">
export class ProgramCatalogueVisibilityUnavailable extends Error {}

/** One bounded query for only the programmes being returned; no other settings are read. */
export async function readProgramCatalogueVisibility(database: RuntimeDatabase, programIds: readonly string[]) {
  const visibility = new Map([...new Set(programIds)].map((id) => [id, true]))
  if (!visibility.size) return visibility
  const table = await database.$queryRawUnsafe<Array<{ present: boolean }>>(
    'SELECT to_regclass(\'"_skylent_runtime_config"\') IS NOT NULL AS "present"',
  )
  // Existing programmes keep their current visibility on older installations.
  if (!table[0]?.present) return visibility
  const keys = [...visibility.keys()].map((id) => PROGRAM_CATALOGUE_VISIBILITY_PREFIX + id)
  const rows = await database.$queryRawUnsafe<Array<{ key: string; value: string }>>(
    'SELECT "key", "value" FROM "_skylent_runtime_config" WHERE "key" = ANY($1::text[])', keys,
  )
  const requestedKeys = new Set(keys)
  for (const row of rows) {
    if (!requestedKeys.has(row.key)) continue
    let stored: unknown
    try { stored = JSON.parse(row.value) } catch { throw new ProgramCatalogueVisibilityUnavailable("Programme visibility could not be read") }
    if (!stored || typeof stored !== "object" || !("visible" in stored) || typeof stored.visible !== "boolean") {
      // Do not accidentally reopen a withdrawn offer when settings are corrupt.
      throw new ProgramCatalogueVisibilityUnavailable("Programme visibility could not be read")
    }
    visibility.set(row.key.slice(PROGRAM_CATALOGUE_VISIBILITY_PREFIX.length), stored.visible)
  }
  return visibility
}

export async function programIsCatalogueVisible(database: RuntimeDatabase, programId: string) {
  return (await readProgramCatalogueVisibility(database, [programId])).get(programId) === true
}

/** Must be called inside the programme edit transaction alongside its revision. */
export async function saveProgramCatalogueVisibility(database: RuntimeDatabase, programId: string, visible: boolean) {
  await database.$executeRawUnsafe(
    'CREATE TABLE IF NOT EXISTS "_skylent_runtime_config" ("key" TEXT PRIMARY KEY, "value" TEXT NOT NULL, "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW())',
  )
  await database.$executeRawUnsafe(
    'INSERT INTO "_skylent_runtime_config" ("key", "value", "updatedAt") VALUES ($1, $2, NOW()) ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()',
    PROGRAM_CATALOGUE_VISIBILITY_PREFIX + programId, JSON.stringify({ visible }),
  )
}
