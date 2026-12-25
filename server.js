// Hostinger loads this file as the Node entry. Keep startup free of top-level await.
// Apply pending Prisma migrations before the API listens. A failed migrate exits
// so Hostinger does not serve a process that refused the new schema.
// Prisma's schema reads DIRECT_URL even when only DATABASE_URL is configured.
if (!process.env.DIRECT_URL && process.env.DATABASE_URL) {
  process.env.DIRECT_URL = process.env.DATABASE_URL
}

// Offer availability still requires a published batch. Host overrides can pause sales.
process.env.SKYLENT_APPLIED_SPRINT_CHECKOUT ??= "1"
process.env.SKYLENT_DEPLOYMENT_CHECKOUT ??= "1"

void (async () => {
  const { spawnSync } = await import("node:child_process")
  const migrate = spawnSync(process.execPath, ["./node_modules/prisma/build/index.js", "migrate", "deploy"], {
    stdio: "inherit",
    env: process.env,
  })
  if (migrate.status !== 0) {
    console.error("prisma migrate deploy failed; refusing to start")
    process.exit(migrate.status ?? 1)
  }
  await import("./server/dist/index.js")
})().catch((error) => {
  console.error("Failed to start compiled Skylent API:", error instanceof Error ? error.name : "unknown")
  process.exit(1)
})
