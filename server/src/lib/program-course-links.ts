import type { Prisma } from "@prisma/client"
import { prisma } from "./prisma.js"

/** Legacy catalogue links used before the programme editor existed. */
const PROGRAM_COURSE_LINKS: { programSlug: string; courseSlug: string; sortOrder: number }[] = [
  { programSlug: "data-analytics-pro", courseSlug: "data-analytics", sortOrder: 0 },
  { programSlug: "data-science-ai", courseSlug: "data-analytics", sortOrder: 0 },
  { programSlug: "data-science-ai", courseSlug: "python-programming", sortOrder: 1 },
  { programSlug: "full-stack", courseSlug: "full-stack-web", sortOrder: 0 },
  { programSlug: "generative-ai-program", courseSlug: "generative-ai", sortOrder: 0 },
  { programSlug: "product-management", courseSlug: "product-management", sortOrder: 0 },
]

export const PROGRAM_CATALOG_MANAGED_PREFIX = "program_catalog_managed_v1:"
type RuntimeDatabase = Pick<Prisma.TransactionClient, "$executeRawUnsafe" | "$queryRawUnsafe">

export async function markProgramCatalogueManaged(database: RuntimeDatabase, programId: string) {
  await database.$executeRawUnsafe(
    'CREATE TABLE IF NOT EXISTS "_skylent_runtime_config" ("key" TEXT PRIMARY KEY, "value" TEXT NOT NULL, "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW())',
  )
  await database.$executeRawUnsafe(
    'INSERT INTO "_skylent_runtime_config" ("key", "value", "updatedAt") VALUES ($1, $2, NOW()) ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()',
    PROGRAM_CATALOG_MANAGED_PREFIX + programId, JSON.stringify({ managed: true }),
  )
}

async function isProgramCatalogueManaged(database: RuntimeDatabase, programId: string) {
  // to_regclass works on older installations without the optional settings table.
  const table = await database.$queryRawUnsafe<Array<{ present: boolean }>>(
    'SELECT to_regclass(\'"_skylent_runtime_config"\') IS NOT NULL AS "present"',
  )
  if (!table[0]?.present) return false
  const rows = await database.$queryRawUnsafe<Array<{ key: string }>>(
    'SELECT "key" FROM "_skylent_runtime_config" WHERE "key" = $1 LIMIT 1',
    PROGRAM_CATALOG_MANAGED_PREFIX + programId,
  )
  return rows.length > 0
}

/** Exported for regression tests; calling again simulates a fresh API process. */
export async function backfillProgramCourseLinks(database: typeof prisma = prisma): Promise<void> {
  for (const programSlug of new Set(PROGRAM_COURSE_LINKS.map((link) => link.programSlug))) {
    await database.$transaction(async (tx) => {
      const program = await tx.program.findUnique({ where: { slug: programSlug }, select: { id: true } })
      if (!program) return
      // Use the same row lock as editor updates, so a concurrent save cannot be undone by backfill.
      const locked = await tx.$queryRawUnsafe<Array<{ id: string }>>(
        'SELECT "id" FROM "Program" WHERE "id" = $1::uuid FOR UPDATE', program.id,
      )
      if (!locked.length || await isProgramCatalogueManaged(tx, program.id)) return
      for (const link of PROGRAM_COURSE_LINKS.filter((entry) => entry.programSlug === programSlug)) {
        const course = await tx.course.findUnique({ where: { slug: link.courseSlug }, select: { id: true } })
        if (!course) continue
        await tx.programCourse.upsert({
          where: { programId_courseId: { programId: program.id, courseId: course.id } },
          update: { sortOrder: link.sortOrder },
          create: { programId: program.id, courseId: course.id, sortOrder: link.sortOrder },
        })
      }
    })
  }
}

let linksReady = false
let pending: Promise<void> | null = null
export async function ensureProgramCourseLinks(): Promise<void> {
  if (linksReady) return
  if (!pending) {
    pending = backfillProgramCourseLinks().then(() => { linksReady = true }).finally(() => { pending = null })
  }
  await pending
}
