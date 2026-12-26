// Hostinger production start. Apply pending migrations with the local Prisma CLI,
// then start the API even if migrate deploy fails. Never invoke npx here.
import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { resolve } from "node:path"

process.env.DIRECT_URL = process.env.DIRECT_URL || process.env.DATABASE_URL

const prismaBin = resolve("node_modules/.bin/prisma")
const prismaCli = resolve("node_modules/prisma/build/index.js")

function migrateDeploy() {
  if (existsSync(prismaCli)) {
    return spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], {
      stdio: "inherit",
      env: process.env,
    })
  }
  if (existsSync(prismaBin)) {
    return spawnSync(prismaBin, ["migrate", "deploy"], {
      stdio: "inherit",
      env: process.env,
    })
  }
  return { status: 1, error: new Error("Local Prisma CLI was not found") }
}

const migrate = migrateDeploy()
if (migrate.error) {
  console.error("Hostinger migrate deploy could not start:", migrate.error.message)
}
if (migrate.status !== 0) {
  console.error("Hostinger migrate deploy failed with status", migrate.status ?? "unknown", "- starting server.js anyway")
} else {
  console.log("Hostinger migrate deploy finished")
}

await import("../server.js")
