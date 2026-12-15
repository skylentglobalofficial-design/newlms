import { Router } from "express"
import { requireAuth, requireCsrf, type AuthenticatedRequest } from "../../lib/auth.js"
import { CAREER_OS_LOCKED, CAREER_OS_UNAVAILABLE, readCareerOsAccess, requireCareerOsAccess } from "../../lib/career-os-access.js"
import { profileRouter } from "./profile.js"
import { employerJobsRouter } from "./employer-jobs.js"
import { jobsRouter } from "./jobs.js"
import { savedJobsRouter } from "./saved-jobs.js"
import { applicationsRouter } from "./applications.js"
import { interviewsRouter } from "./interviews.js"
import { questionsRouter } from "./questions.js"
import { practiceRouter } from "./practice.js"
import { supportRouter } from "./support.js"
import { careerProjectsRouter } from "./projects.js"

export const careerRouter = Router()

careerRouter.get("/access", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const state = await readCareerOsAccess(req.auth!.user.id)
    if (state === "unavailable") return res.status(503).json(CAREER_OS_UNAVAILABLE)
    const entitled = state === "entitled"
    res.json({
      data: {
        locked: !entitled,
        entitled,
        note: entitled
          ? "This account has an explicit Career Prep entitlement."
          : "Career Prep is locked. Signing in, finishing a course, or joining Career Rise does not unlock it.",
      },
    })
  } catch (error) {
    console.error("Career Prep access check failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json(CAREER_OS_UNAVAILABLE)
  }
})

// Kept for older clients, but never creates an entitlement from a learner request.
careerRouter.post("/activate", requireAuth, requireCsrf, async (req: AuthenticatedRequest, res) => {
  try {
    const state = await readCareerOsAccess(req.auth!.user.id)
    if (state === "unavailable") return res.status(503).json(CAREER_OS_UNAVAILABLE)
    if (state !== "entitled") return res.status(403).json(CAREER_OS_LOCKED)
    return res.json({ data: { entitled: true, locked: false } })
  } catch (error) {
    console.error("Career Prep activation check failed:", error instanceof Error ? error.name : "unknown")
    return res.status(500).json(CAREER_OS_UNAVAILABLE)
  }
})

careerRouter.use("/profile", requireCareerOsAccess, profileRouter)
careerRouter.use("/projects", requireCareerOsAccess, careerProjectsRouter)
careerRouter.use("/employer", employerJobsRouter)
careerRouter.use("/jobs", jobsRouter)
careerRouter.use("/saved-jobs", requireCareerOsAccess, savedJobsRouter)
careerRouter.use("/applications", requireCareerOsAccess, applicationsRouter)
careerRouter.use("/interviews", requireCareerOsAccess, interviewsRouter)
careerRouter.use("/questions", requireCareerOsAccess, questionsRouter)
careerRouter.use("/practice", requireCareerOsAccess, practiceRouter)
careerRouter.use("/support", requireCareerOsAccess, supportRouter)
