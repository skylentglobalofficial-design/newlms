import { institutionReport, exportReport } from "../lib/institution-report.js"
import { memberCsv, memberRows, type Member, type Enrolment } from "../lib/institution-rows.js"
import { Router } from "express"
import { z } from "zod"
import { prisma } from "../lib/prisma.js"
import { requireAuth, requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import { hasApiRole, requireRoles } from "../lib/roles.js"
import { capabilityAvailable, isDatabaseUnavailableError, isMissingSchemaError, UNAVAILABLE_MESSAGES, unavailableBody } from "../lib/schema-capabilities.js"

export const collegeRouter = Router()


export function formatCollegeCohortCsv(collegeName: string, members: Member[], enrolments: Enrolment[]): string {
  return memberCsv("College", collegeName, memberRows(members, enrolments, true))
}

export function computeCollegeCohortSummary(
  totalMembers: number,
  enrolments: ReadonlyArray<{ status?: string | null }>,
) {
  const totalEnrolments = enrolments.length
  const completedEnrolments = enrolments.filter((e) => e.status === "completed").length
  const activeEnrolments = enrolments.filter((e) => e.status === "active").length
  const completionRatePercent = totalEnrolments > 0 ? Math.round((completedEnrolments / totalEnrolments) * 100) : 0
  return {
    totalMembers,
    totalEnrolments,
    activeEnrolments,
    completedEnrolments,
    completionRatePercent,
  }
}


collegeRouter.use(requireAuth, requireRoles("college", "superadmin"), async (_req, res, next) => {
  if (!(await capabilityAvailable("collegeMembership"))) {
    res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.college))
    return
  }
  next()
})

async function membershipFor(userId: string) {
  return prisma.collegeMembership.findFirst({
    where: { userId },
    include: { college: true },
    orderBy: { createdAt: "asc" },
  })
}


const onboardCollegeSchema = z.object({
  name: z.string().trim().min(2).max(120),
})

collegeRouter.post("/onboarding", requireAuth, requireRoles("college", "superadmin"), requireCsrf, async (req: AuthenticatedRequest, res) => {
  const parsed = onboardCollegeSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: "Validation failed" })
  try {
    const userId = req.auth!.user.id
    const baseSlug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 56) || "partner-college"
    const slug = `${baseSlug}-${Date.now().toString(36)}`
    const college = await prisma.college.create({
      data: { name: parsed.data.name, slug, memberships: { create: { userId } } },
    })
    res.status(201).json({ data: { id: college.id, slug: college.slug, name: college.name } })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.college))
    }
    console.error("Failed to onboard college:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to onboard college" })
  }
})

collegeRouter.get(["/dashboard", "/dashboard/export.csv"], async (req: AuthenticatedRequest, res) => {
  const requested = z.string().uuid().optional().safeParse(req.query.collegeId)
  if (!requested.success) return res.status(400).json({ error: "Invalid college" })

  try {
    const own = await membershipFor(req.auth!.user.id)
    const superadmin = hasApiRole(req, "superadmin")
    let collegeId = superadmin && requested.data ? requested.data : own?.collegeId
    if (!collegeId && superadmin) {
      const fallback = await prisma.college.findFirst({ orderBy: { createdAt: "asc" } })
      collegeId = fallback?.id
    }
    if (!collegeId) {
      return res.status(403).json({ code: "COLLEGE_MEMBERSHIP_REQUIRED", error: "No college membership found" })
    }
    if (!superadmin && requested.data && requested.data !== own?.collegeId) {
      return res.status(403).json({ error: "That college is outside your membership" })
    }

    const college = await prisma.college.findUnique({
      where: { id: collegeId },
      include: {
        memberships: {
          select: { user: { select: { id: true, displayName: true, email: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    })
    if (!college) return res.status(404).json({ error: "College not found" })

    res.set("Cache-Control", "private, no-store")
    const members = college.memberships.map(({ user }) => ({ id: user.id, name: user.displayName || user.email }))
    const report = await institutionReport(college.name, members)
    if (req.path.endsWith(".csv")) return exportReport(res, req.query.view, "College", college, report)
    res.json({
      data: {
        college: { id: college.id, slug: college.slug, name: college.name, sample: college.slug.startsWith("demo-") },
        ...report,
        cohortSummary: computeCollegeCohortSummary(members.length, report.enrolments),
        note: "This view includes only people who belong to this college. It is not a platform directory.",
      },
    })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.college))
    }
    console.error("Failed to load college dashboard:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to load college dashboard" })
  }
})
