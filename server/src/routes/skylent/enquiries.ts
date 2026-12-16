import { Router } from "express"
import rateLimit from "express-rate-limit"
import { z } from "zod"
import { FOUNDING_DIAGNOSTIC_VERSION, FOUNDING_QUESTIONS, gradeFoundingDiagnostic } from "../../lib/founding-diagnostic.js"
import { prisma } from "../../lib/prisma.js"
import { requireAuth, type AuthenticatedRequest } from "../../lib/auth.js"
import { readConsent, recordPolicyAcceptance } from "../../lib/policy.js"
import { capabilityAvailable, isDatabaseUnavailableError, isMissingSchemaError, UNAVAILABLE_MESSAGES, unavailableBody } from "../../lib/schema-capabilities.js"

export const skylentEnquiriesRouter = Router()

const limit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_request, response) {
    response.status(429).json({ error: "Too many enquiries. Try again later." })
  },
})

const schema = z.object({
  kind: z.enum(["enquiry", "counselling", "degree", "institution"]).default("enquiry"),
  institutionName:z.string().trim().min(2).max(120).optional(), workspaceType:z.enum(["college","organisation"]).optional(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(20).optional(),
  programSlug: z.string().max(120).optional(),
  preferredDate: z.string().datetime().optional(),
  preferredSlot: z.string().max(40).optional(),
  message: z.string().max(2000).optional(),
  diagnostic: z.object({version:z.literal(FOUNDING_DIAGNOSTIC_VERSION),attemptId:z.string().uuid(),role:z.string().trim().min(1).max(120),answers:z.array(z.number().int().min(0).max(2)).length(FOUNDING_QUESTIONS.length)}).optional(),
})

/** Public: anyone can send an enquiry or book a counselling call. */
skylentEnquiriesRouter.post("/", limit, async (req, res) => {
  const body = schema.safeParse(req.body ?? {})
  if (!body.success) return void res.status(400).json({ error: "Please check your details." })
  const consent = readConsent(req.body)
  if (!consent.ok) return void res.status(consent.status).json(consent.body)
  if (!(await capabilityAvailable("skylentEnquiries")) || !(await capabilityAvailable("policyAcceptance"))) {
    return void res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.enquiries))
  }
  const policyVersion=consent.policyVersion
  const { preferredDate, diagnostic, ...rest } = body.data
  if(diagnostic&&rest.kind!=="enquiry")return void res.status(400).json({error:"Choose the skill diagnostic enquiry type."})
  const grade=diagnostic?gradeFoundingDiagnostic(diagnostic.answers):undefined
  const message=diagnostic&&grade ? ["Completed skill diagnostic (practice only)", "Version: "+grade.version, "College / role: "+diagnostic.role, "Result: "+grade.correct+"/"+grade.total, ...grade.domains.map(d=>d.domain+": "+d.correct+"/"+d.total), "Responses (option indices): "+diagnostic.answers.join(",")].join("\n") : rest.message
  const data={...rest,message,preferredDate:preferredDate?new Date(preferredDate):null}
  async function matchingReplay(){if(!diagnostic)return null;const existing=await prisma.skylentEnquiry.findUnique({where:{id:diagnostic.attemptId},select:{id:true,kind:true,name:true,email:true,phone:true,message:true,policyAcceptances:{select:{policyVersion:true}}}});if(!existing)return null;return existing.kind===data.kind&&existing.name===data.name&&existing.email===data.email&&existing.phone===(data.phone??null)&&existing.message===message&&existing.policyAcceptances.some(row=>row.policyVersion===policyVersion)?existing.id:false}
  try {
    const replay=await matchingReplay();if(replay===false)return void res.status(409).json({error:"This diagnostic reference is already in use."});if(replay)return void res.json({data:{id:replay,diagnostic:grade}})
    // The enquiry and the record of what was accepted are written together or not at all.
    const row = await prisma.$transaction(async (tx) => {
      const created = await tx.skylentEnquiry.create({ data: { ...data,...(diagnostic?{id:diagnostic.attemptId}:{}) } })
      await recordPolicyAcceptance(tx, { context: "enquiry", policyVersion: consent.policyVersion, enquiryId: created.id })
      return created
    })
    res.status(201).json({ data: { id: row.id,...(grade?{diagnostic:grade}:{}) } })
  } catch (error) {
    if(diagnostic&&typeof error==="object"&&error!==null&&"code" in error&&error.code==="P2002"){try{const replay=await matchingReplay();if(replay)return void res.json({data:{id:replay,diagnostic:grade}});return void res.status(409).json({error:"This diagnostic reference is already in use."})}catch{/* fall through to unavailable handling */}}
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return void res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.enquiries))
    }
    console.error("Failed to create enquiry:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Could not submit your enquiry right now. Try again later." })
  }
})

/** Admin only: list enquiries. */
skylentEnquiriesRouter.get("/", requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.auth!.roles.some((r) => r.name === "ADMIN")) return void res.status(403).json({ error: "Admins only" })
  if (!(await capabilityAvailable("skylentEnquiries"))) {
    return void res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.enquiries))
  }
  try {
    const rows = await prisma.skylentEnquiry.findMany({ orderBy: { createdAt: "desc" }, take: 200 })
    res.json({ data: rows })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return void res.status(503).json(unavailableBody(UNAVAILABLE_MESSAGES.enquiries))
    }
    console.error("Failed to list enquiries:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to load enquiries" })
  }
})
