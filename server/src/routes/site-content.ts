import { Router } from "express"
import { z } from "zod"
import { requireAuth, requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import { requireRoles } from "../lib/roles.js"
import { recordAdminAudit } from "../lib/admin-audit.js"
import { prisma } from "../lib/prisma.js"
import {
  PUBLIC_SITE_CONTENT_KEY, SiteContentConflictError, publicSiteContentSnapshot, readSiteContent, siteContentSchema, writeSiteContent,
} from "../lib/public-site-content.js"

export const siteContentRouter = Router()
const readGuards = [requireAuth, requireRoles("superadmin")] as const
const writeGuards = [...readGuards, requireCsrf] as const
const publishSchema = z.object({
  content: siteContentSchema,
  expectedUpdatedAt: z.string().datetime({ offset: true }).nullable(),
}).strict()

siteContentRouter.get("/", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store")
  try {
    return res.json({ data: publicSiteContentSnapshot(await readSiteContent(prisma)) })
  } catch {
    return res.status(503).json({ error: "Website content is temporarily unavailable.", code: "SITE_CONTENT_UNAVAILABLE" })
  }
})

siteContentRouter.get("/admin", ...readGuards, async (_req, res) => {
  res.setHeader("Cache-Control", "no-store")
  try {
    return res.json({ data: await readSiteContent(prisma) })
  } catch {
    return res.status(503).json({ error: "Website content could not be loaded. Try again before editing.", code: "SITE_CONTENT_UNAVAILABLE" })
  }
})

siteContentRouter.put("/admin", ...writeGuards, async (req: AuthenticatedRequest, res) => {
  res.setHeader("Cache-Control", "no-store")
  const parsed = publishSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({
      error: "Check the highlighted content fields before publishing.",
      code: "INVALID_SITE_CONTENT",
      issues: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    })
  }
  try {
    const data = await writeSiteContent(prisma, parsed.data.content, parsed.data.expectedUpdatedAt)
    await recordAdminAudit({
      actorId: req.auth!.user.id, action: "site_content.published", targetType: "site_content",
      targetId: PUBLIC_SITE_CONTENT_KEY, summary: "Published public website content.",
    })
    return res.json({ data })
  } catch (error) {
    if (error instanceof SiteContentConflictError) {
      return res.status(409).json({ error: error.message, code: "SITE_CONTENT_CONFLICT" })
    }
    return res.status(503).json({
      error: "Content was not published. Storage is unavailable; your edits remain in this form.",
      code: "SITE_CONTENT_WRITE_FAILED",
    })
  }
})
