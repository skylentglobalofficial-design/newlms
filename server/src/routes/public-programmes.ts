import { withBatchTargets } from "../lib/course-batches.js"
import { builderCatalogue } from "../lib/builder-catalogue.js"
import { Router, type Response } from "express"
import { Prisma } from "@prisma/client"
import { z } from "zod"
import { prisma } from "../lib/prisma.js"
import { programmeInput, programmeSlug } from "../lib/programme-schema.js"
import { requireAuth, requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import { requireRoles } from "../lib/roles.js"
import { recordAdminAudit } from "../lib/admin-audit.js"
import { foundingOfferForSlug } from "../lib/founding-offers.js"

export const publicProgrammes = Router()
export const programmeAdmin = Router()
const orderBy = [{display_order:"asc"},{slug:"asc"}] satisfies Prisma.PublicProgrammeOrderByWithRelationInput[]
const published = {status:"published"}
const guards = [requireAuth,requireRoles("superadmin")] as const

for (const router of [publicProgrammes,programmeAdmin]) {
  router.use((_req,res,next) => {
    res.set("Cache-Control","private, no-store")
    next()
  })
}
function unavailable(res: Response) {
  return res.status(503).json({error:"Programme catalogue temporarily unavailable."})
}
// Share publication rules and CMS precedence with page previews and the sitemap.
// Resolving availability belongs only to the public API.
export async function publishedProgrammes() {
  const [rows, builder] = await Promise.all([
    prisma.publicProgramme.findMany({where:published, orderBy}),
    builderCatalogue(),
  ])
  const slugs = new Set(rows.map(row => row.slug))
  return [...rows, ...builder.filter(row => !slugs.has(row.slug))]
}

export async function publishedProgramme(slug:string) {
  return await prisma.publicProgramme.findFirst({where:{...published, slug}}) ?? (await builderCatalogue(slug))[0]
}

publicProgrammes.get("/",async (_req,res) => {
  try {
    res.json({data:await withBatchTargets(await publishedProgrammes())})
  } catch { unavailable(res) }
})
publicProgrammes.get("/:slug",async (req,res) => {
  const slug = programmeSlug.safeParse(req.params.slug)
  if (!slug.success) return res.status(404).json({error:"Programme not found."})
  try {
    const data = await publishedProgramme(slug.data)
    if (!data) return res.status(404).json({error:"Programme not found."})
    res.json({data:(await withBatchTargets([data]))[0]})
  } catch { unavailable(res) }
})
programmeAdmin.get("/",...guards,async (_req,res) => {
  try {
    res.json({data:await prisma.publicProgramme.findMany({orderBy})})
  } catch { unavailable(res) }
})
const edit = z.strictObject({revision:z.int().positive(),programme:programmeInput})
async function save(req:AuthenticatedRequest,res:Response) {
  const id = typeof req.params.id === "string" ? req.params.id : undefined
  if (id && !z.uuid().safeParse(id).success) return res.status(400).json({error:"Invalid programme ID."})
  const parsed = id ? edit.safeParse(req.body) : programmeInput.safeParse(req.body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return res.status(400).json({error:issue.path.join(".")+" — "+issue.message})
  }
  const input = "programme" in parsed.data ? parsed.data.programme : parsed.data
  const revision = "revision" in parsed.data ? parsed.data.revision : 0
  if (input.checkout_kind === "workshop" && input.checkout_slug) {
    const offer = foundingOfferForSlug(input.checkout_slug)
    if (!offer || offer.fee !== input.fee_inr) return res.status(400).json({error:"Workshop target and fee must match a founding offer."})
  }
  try {
    const existing = id ? await prisma.publicProgramme.findUnique({where:{id}}) : null
    if (id && !existing) return res.status(404).json({error:"Programme not found."})
    if (existing?.tuition_slot && (existing.type !== input.type || existing.fee_inr !== input.fee_inr ||
      (["workshop","builder"].includes(existing.tuition_slot) &&
       (existing.checkout_slug !== input.checkout_slug || existing.checkout_kind !== input.checkout_kind)))) {
      return res.status(400).json({error:"Keep the approved tuition type, fee and founding checkout mapping."})
    }
    const data = id
      ? await prisma.publicProgramme.update({where:{id,revision},data:{...input,revision:{increment:1}}})
      : await prisma.publicProgramme.create({data:input})
    await recordAdminAudit({actorId:req.auth!.user.id,action:id?"programme.updated":"programme.created",
      targetType:"public_programme",targetId:data.id,summary:data.slug+" / "+data.status+" / revision "+data.revision})
    res.status(id?200:201).json({data})
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code==="P2002") return res.status(409).json({error:"That slug is already in use."})
      if (e.code==="P2025") return res.status(409).json({error:"This programme changed in another session. Reload before saving."})
    }
    unavailable(res)
  }
}
programmeAdmin.post("/",...guards,requireCsrf,save)
programmeAdmin.put("/:id",...guards,requireCsrf,save)
