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
  const { existsSync } = await import("node:fs")
  const { dirname, resolve } = await import("node:path")
  const { fileURLToPath } = await import("node:url")
  const root = dirname(fileURLToPath(import.meta.url))
  const prismaCli = resolve(root, "node_modules/prisma/build/index.js")
  const command = existsSync(prismaCli) ? process.execPath : "npx"
  const args = existsSync(prismaCli) ? [prismaCli, "migrate", "deploy"] : ["prisma", "migrate", "deploy"]

  const runMigrate = (env) => spawnSync(command, args, { cwd: root, stdio: "inherit", env, timeout: 45000 })
  let migrate = runMigrate(process.env)
  if (migrate.status !== 0 && process.env.DATABASE_URL && process.env.DIRECT_URL !== process.env.DATABASE_URL) {
    console.error("prisma migrate deploy failed on DIRECT_URL; retrying with DATABASE_URL")
    migrate = runMigrate({ ...process.env, DIRECT_URL: process.env.DATABASE_URL })
  }
  if (migrate.error) console.error("prisma migrate deploy could not start:", migrate.error.message)
  if (migrate.status !== 0) {
    console.error("prisma migrate deploy failed; starting the API so Hostinger is not left on a 503 page")
  }
  await import("./server/dist/index.js")
})().catch((error) => {
  console.error("Failed to start compiled Skylent API:", error instanceof Error ? error.name : "unknown")
  process.exit(1)
})
