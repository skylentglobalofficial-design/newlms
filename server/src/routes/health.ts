import { Router, type Request, type Response } from "express"
import { prisma } from "../lib/prisma.js"
import { checkMigrationState } from "../lib/migration-guard.js"
import { redactSecrets } from "../lib/env.js"
import { publicAiHealth } from "../lib/skylent-ai/health.js"
import { webRelease } from "../lib/web-release.js"

const router = Router()

export const DEPLOYED_APP_VERSION = "9.3.0"
export const DEPLOYED_BUILD_ID = "v94-202612161500"

function readinessFields() {
  return {
    ai: publicAiHealth(),
    release: webRelease,
  }
}

async function handleReadiness(_request: Request, response: Response) {
  response.set("Cache-Control", "no-store")
  const exposeDetail = process.env.NODE_ENV !== "production"
  try {
    await prisma.$queryRaw`SELECT 1`
  } catch (error) {
    const detail = redactSecrets(error instanceof Error ? error.message : String(error))
    console.error("Health check database failure:", detail)
    response.status(503).json({ status: "error", db: "error", ...readinessFields(), ...(exposeDetail ? { detail } : {}) })
    return
  }

  const migrations = await checkMigrationState()
  if (migrations.status === "unknown") {
    console.error("Health check migration history unreadable:", redactSecrets(migrations.reason))
    response.status(503).json({
      status: "error",
      db: "ok",
      migrations: "unknown",
      ...readinessFields(),
    })
    return
  }
  if (migrations.status === "pending") {
    response.status(503).json({
      status: "error",
      db: "ok",
      migrations: "pending",
      pendingMigrations: migrations.pending.length,
      failedMigrations: migrations.failed.length,
      ...readinessFields(),
      ...(exposeDetail ? { pending: migrations.pending, failed: migrations.failed } : {}),
    })
    return
  }

  response.json({ status: "ok", db: "ok", migrations: "ok", ...readinessFields() })
}

router.get("/live", (_request, response) => {
  response.json({ status: "ok", live: true, ...readinessFields() })
})

/**
 * YouTube/Facebook-Style Seamless Auto-Update Config for Skylent Native APK builds.
 * Uses a stable DEPLOYED_BUILD_ID (plus optional Admin DB override) so installed APKs
 * sync once per deployment and never get trapped in an infinite reload loop.
 */
router.get("/app-config", async (request, response) => {
  response.setHeader("Cache-Control", "no-store, no-cache, must-revalidate")
  let dynamicVersion = DEPLOYED_APP_VERSION
  let dynamicBuildId = DEPLOYED_BUILD_ID
  let dynamicNotes = "New learning dashboards, code reviews and live class schedules."
  let dynamicAnnouncement: string | null = process.env.SKYLENT_APP_BANNER?.trim() || null

  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ value: string }>>(
      `SELECT "value" FROM "_skylent_runtime_config" WHERE "key" = 'app_update_config' LIMIT 1`,
    )
    if (rows[0]?.value) {
      const parsed = JSON.parse(rows[0].value) as {
        appVersion?: string
        buildId?: string
        releaseNotes?: string
        announcement?: string
      }
      // An old announcement must never roll the installed build back.
      const newerApp = parsed.appVersion && parsed.appVersion.localeCompare(DEPLOYED_APP_VERSION, "en", { numeric: true }) > 0
      const newerBuild = parsed.buildId && parsed.buildId.localeCompare(DEPLOYED_BUILD_ID, "en", { numeric: true }) > 0
      if (newerApp && parsed.appVersion) dynamicVersion = parsed.appVersion
      if (newerBuild && parsed.buildId) dynamicBuildId = parsed.buildId
      if ((newerApp || newerBuild) && parsed.releaseNotes) dynamicNotes = parsed.releaseNotes
      if (parsed.announcement) dynamicAnnouncement = parsed.announcement
    }
  } catch {
    // Fallback to static constants
  }

  const currentStamp = `${dynamicVersion}:${dynamicBuildId}`
  const clientInstalledStamp = typeof request.query.installedBuild === "string" ? request.query.installedBuild.trim() : ""
  const isUpToDate =
    Boolean(clientInstalledStamp) &&
    (clientInstalledStamp === currentStamp || clientInstalledStamp === dynamicBuildId)

  response.json({
    appVersion: dynamicVersion,
    minSupportedAppVersion: "1.0.0",
    autoSyncUpdate: Boolean(clientInstalledStamp) && !isUpToDate,
    buildId: dynamicBuildId,
    releaseNotes: dynamicNotes,
    updateTitle: "Updating Skylent to the latest version…",
    apkDownloadUrl: "https://skylent.live/skylent-latest.apk",
    playStoreUrl:
      process.env.SKYLENT_PLAY_STORE_URL?.trim() ||
      "https://play.google.com/store/apps/details?id=live.skylent.app",
    announcement: dynamicAnnouncement,
    maintenanceMode: process.env.SKYLENT_MAINTENANCE_MODE === "true",
    ...readinessFields(),
  })
})

router.get("/ready", handleReadiness)
router.get("/", handleReadiness)

export default router
