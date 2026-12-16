import { launchDefaults } from "../server/src/lib/catalogue-record.js"
import { PrismaClient } from "@prisma/client"
import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { programmeInput } from "../server/src/lib/programme-schema.js"

// Reuse the versioned launch records. Never restore a listing intentionally removed by an editor.
export async function seedCatalogue(client: PrismaClient) {
  await client.$transaction(async (tx) => {
    await tx.portalSettings.upsert({ where: { id: "site" }, update: {}, create: { id: "site" } })
    if (await tx.publicProgramme.count()) {
      const initial = await tx.publicProgramme.findMany({ where: { price_inr: null } })
      for (const row of initial) {
        await tx.publicProgramme.updateMany({
          where: { id: row.id, revision: row.revision, price_inr: null },
          data: launchDefaults(row),
        })
      }
      return
    }
    const sql = readFileSync(
      new URL("./migrations/20261215000000_public_programmes/migration.sql", import.meta.url),
      "utf8",
    )
    const initial: Array<{ tuition_slot: string | null }> = JSON.parse(sql.split("$launch$")[1])
    const data = initial.map(({ tuition_slot, ...input }) => {
      const row = programmeInput.parse(input)
      return { ...row, tuition_slot, ...launchDefaults({ ...row, tuition_slot, revision: 1 }) }
    })
    await tx.publicProgramme.createMany({ data, skipDuplicates: true })
  })
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const db = new PrismaClient()
  await seedCatalogue(db).finally(() => db.$disconnect())
}
