import { withBatchTargets } from "../lib/course-batches.js"
import { programmePublicSlugs } from "../lib/portal-info.js"
import { programIsCatalogueVisible } from "../lib/program-catalogue-visibility.js"
import { hasPublicCourseDescription } from "../lib/course-publication.js"
import { builderCatalogue } from "../lib/builder-catalogue.js"
import { randomUUID } from "node:crypto"
import { downloadFile, isStorageConfigured, uploadFile } from "../lib/storage.js"
import { raw, Router, type Response } from "express"
import { Prisma, type PublicProgramme } from "@prisma/client"
import { z } from "zod"
import { prisma } from "../lib/prisma.js"
import { programmeInput, programmeSlug } from "../lib/programme-schema.js"
import { attachAuth, requireAuth, requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import { hasApiRole, requireRoles } from "../lib/roles.js"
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
// Database rows carry read-only metadata that the strict write schema must reject.
function validateListing({id, revision, updated_at, tuition_slot, ...input}: PublicProgramme) {
  return programmeInput.safeParse(input)
}

function publishable(row: PublicProgramme) {
  return row.status === "published" && validateListing(row).success
}

export async function publishedProgrammes() {
  const [rows, builder] = await Promise.all([
    // An unpublished CMS slug still owns its URL. Never substitute a Builder course.
    prisma.publicProgramme.findMany({orderBy}),
    builderCatalogue(),
  ])
  const slugs = new Set(rows.map(row => row.slug))
  const live = (row: { slug: string; fee_inr: number; course?: { mode?: string } | null }) =>
    !(row.fee_inr === 6999 && (row.slug === "product-management" || /self-paced/i.test(row.course?.mode ?? "")))
  return [...rows.filter(publishable), ...builder.filter(row => !slugs.has(row.slug))].filter(live)
}

export async function publishedProgramme(slug:string) {
  const row = await prisma.publicProgramme.findUnique({where:{slug}})
  // null blocks legacy links. undefined allows resolution of a non-CMS slug.
  if (row) return publishable(row) ? row : null
  return (await builderCatalogue(slug)).at(0)
}

// ProgrammeDetail also resolves historical programme links and public LMS courses.
async function legacyDetail(slug: string) {
  if (!programmeSlug.safeParse(slug).success) return false
  const alias = slug === "data-analytics" ? "analytics-sql" : programmePublicSlugs.get(slug)
  if (alias && await publishedProgramme(alias)) return alias
  const program = await prisma.program.findUnique({where:{slug},select:{id:true}})
  if (program && await programIsCatalogueVisible(prisma, program.id)) return true
  const course = await prisma.course.findUnique({
    where: {slug}, select: { publicationStatus:true, authoredInApp:true, desc:true },
  })
  return course?.publicationStatus === "PUBLISHED" && (!course.authoredInApp || hasPublicCourseDescription(course.desc))
}

// HTML and the SPA use the same resolution order, including for already-open tabs.
export async function resolveProgramme(slug: string) {
  const item = await publishedProgramme(slug)
  const fallback = item === undefined && await legacyDetail(slug)
  return { item, fallback }
}

publicProgrammes.get("/",async (req,res) => {
  try {
    // A lookup can legitimately return an empty collection after a withdrawal.
    // The canonical detail endpoint and HTML route still return HTTP 404.
    if (req.query.resolve !== undefined) {
      const slug = programmeSlug.safeParse(req.query.resolve)
      if (!slug.success) return res.json({data:[]})
      const {item, fallback} = await resolveProgramme(slug.data)
      return res.json({data:item ? await withBatchTargets([item]) : [], fallback})
    }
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
// Keep uploads in a dedicated namespace. No user-supplied storage paths or SVG.
const heroTypes = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const
function heroFormat(bytes: Buffer) {
  if (bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) return "jpg"
  if (bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "png"
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp"
}

programmeAdmin.post("/hero", ...guards, requireCsrf, raw({ type: Object.values(heroTypes), limit: "5mb" }), async (req, res) => {
  const format = Buffer.isBuffer(req.body) && heroFormat(req.body)
  if (!format || !req.is(heroTypes[format])) return res.status(400).json({ error: "Choose a JPEG, PNG or WebP image." })
  if (process.env.NODE_ENV === "production" && (!isStorageConfigured() || process.env.R2_IN_MEMORY_MODE === "1" || process.env.R2_ENDPOINT_URL === "memory://")) {
    return res.status(503).json({ error: "Image storage is unavailable. Use an HTTPS image URL." })
  }
  const file = randomUUID() + "." + format
  await uploadFile("programme-heroes/" + file, req.body, { contentType: heroTypes[format] })
  res.status(201).json({ url: "/api/public/programmes/hero/" + file })
})

publicProgrammes.get("/hero/:file", async (req: AuthenticatedRequest, res) => {
  const match = /^([a-f0-9-]{36})\.(jpg|png|webp)$/.exec(String(req.params.file))
  if (!match) return res.sendStatus(404)
  const url = "/api/public/programmes/hero/" + match[0]
  const listing = await prisma.publicProgramme.findFirst({
    where: { ...published, OR: [{ hero_image_url: url }, { capstone_project: { path: ["preview_image_url"], equals: url } }] },
  })
  if (!listing || !publishable(listing)) {
    const auth = await attachAuth(req)
    if (!auth || auth.user.mustChangePassword || !hasApiRole(req, "superadmin")) return res.sendStatus(404)
  }
  const data = await downloadFile("programme-heroes/" + match[0])
  res.set("X-Content-Type-Options", "nosniff").type(heroTypes[match[2] as keyof typeof heroTypes]).send(data)
})

programmeAdmin.get("/",...guards,async (_req,res) => {
  try {
    res.json({data:await prisma.publicProgramme.findMany({orderBy})})
  } catch { unavailable(res) }
})
const visibility = z.strictObject({revision:z.int().positive(), status:z.enum(["draft","published"])})
programmeAdmin.patch("/:id/status", ...guards, requireCsrf, async (req:AuthenticatedRequest, res) => {
  const id = z.uuid().safeParse(req.params.id)
  const change = visibility.safeParse(req.body)
  if (!id.success || !change.success) return res.status(400).json({error:"Invalid programme status or revision."})
  const {status, revision} = change.data
  try {
    const row = await prisma.publicProgramme.findUnique({where:{id:id.data}})
    if (!row) return res.status(404).json({error:"Programme not found."})
    if (row.revision !== revision) return conflict(res)
    // Always allow withdrawal, even for legacy rows that fail today's publish checks.
    if (status === "published") {
      const parsed = validateListing({...row,status})
      if (!parsed.success) {
        const issue = parsed.error.issues[0]
        return res.status(400).json({error:issue.path.join(".")+" — "+issue.message})
      }
      if (!validWorkshop(parsed.data)) return res.status(400).json({error:workshopError})
    }
    const data = await prisma.publicProgramme.update({
      where:{id:row.id, revision}, data:{status, revision:{increment:1}},
    })
    await recordAdminAudit({actorId:req.auth!.user.id,action:"programme.status",
      targetType:"public_programme",targetId:data.id,summary:data.slug+" / "+data.status+" / revision "+data.revision})
    res.json({data})
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code==="P2025") return conflict(res)
    unavailable(res)
  }
})

function conflict(res:Response) {
  return res.status(409).json({error:"This programme changed in another session. Reload before saving."})
}
const workshopError = "Workshop target and fee must match a founding offer."
function validWorkshop(input:z.infer<typeof programmeInput>) {
  return input.checkout_kind !== "workshop" || (input.checkout_slug && foundingOfferForSlug(input.checkout_slug)?.fee === input.fee_inr)
}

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
  if (!validWorkshop(input)) return res.status(400).json({error:workshopError})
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
      if (e.code==="P2025") return conflict(res)
    }
    unavailable(res)
  }
}
programmeAdmin.post("/",...guards,requireCsrf,save)
programmeAdmin.put("/:id",...guards,requireCsrf,save)
