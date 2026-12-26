// Hostinger loads this file with require(). It must not use top-level await.
// Apply pending migrations with the local Prisma CLI before the API starts.
// Prisma's schema reads DIRECT_URL even when the API is not migrating.
if (process.env.DATABASE_URL) {
  process.env.DIRECT_URL = process.env.DIRECT_URL || process.env.DATABASE_URL
}

// Offer availability still requires a published batch. Host overrides can pause sales.
process.env.SKYLENT_APPLIED_SPRINT_CHECKOUT ??= "1"
process.env.SKYLENT_DEPLOYMENT_CHECKOUT ??= "1"

void (async () => {
  const { spawnSync } = await import("node:child_process")
  const { existsSync } = await import("node:fs")
  const { resolve } = await import("node:path")
  const prismaCli = resolve("node_modules/prisma/build/index.js")
  if (!existsSync(prismaCli)) {
    console.error("Hostinger migrate deploy skipped: node_modules/prisma/build/index.js was not found")
  } else {
    const migrate = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], {
      stdio: "inherit",
      env: process.env,
    })
    if (migrate.error) console.error("Hostinger migrate deploy could not start:", migrate.error.message)
    if (migrate.status === 0) console.log("Hostinger migrate deploy finished")
    else console.error("Hostinger migrate deploy failed with status", migrate.status ?? "unknown", "- starting the API anyway")
  }
  await import("./server/dist/index.js")
})().catch((error) => {
  console.error("Failed to start compiled Skylent API:", error instanceof Error ? error.name : "unknown")
  process.exit(1)
})
