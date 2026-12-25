// Hostinger loads this file as the Node entry. Keep startup free of top-level await
// and free of import.meta, so the file can start under either module mode.
// Apply pending Prisma migrations before the API listens. A failed or slow migrate
// must not leave Hostinger on a 503 page.
if (!process.env.DIRECT_URL && process.env.DATABASE_URL) {
  process.env.DIRECT_URL = process.env.DATABASE_URL
}

process.env.SKYLENT_APPLIED_SPRINT_CHECKOUT ??= "1"
process.env.SKYLENT_DEPLOYMENT_CHECKOUT ??= "1"

void (async () => {
  const { spawnSync } = await import("node:child_process")
  const { existsSync } = await import("node:fs")
  const { resolve } = await import("node:path")
  const root = process.cwd()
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
