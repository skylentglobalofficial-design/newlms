import { catalogueRecord } from "../lib/catalogue-record.js"
import { settings } from "../lib/portal-settings.js"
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

function withdrawnSelfPaced(row: { slug: string; fee_inr: number; course?: unknown }) {
  const mode = row.course && typeof row.course === "object" && "mode" in row.course ? String((row.course as { mode?: string }).mode ?? "") : ""
  return row.fee_inr === 6999 && (row.slug === "product-management" || /self-paced/i.test(mode))
}

export async function publishedProgramme(slug:string) {
  const row = await prisma.publicProgramme.findUnique({where:{slug}})
  // null blocks legacy links. undefined allows resolution of a non-CMS slug.
  if (row) return publishable(row) && !withdrawnSelfPaced(row) ? row : null
  const built = (await builderCatalogue(slug)).at(0)
  return built && !withdrawnSelfPaced(built) ? built : undefined
}

// ProgrammeDetail also resolves historical programme links and public LMS courses.
async function legacyDetail(slug: string) {
  if (!programmeSlug.safeParse(slug).success) return false
  if (slug === "product-management") return false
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

export const catalogRouter = Router()
catalogRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store")
  next()
})
catalogRouter.get("/site-config", async (_req, res) => res.json({ data: await settings() }))
catalogRouter.get(["/catalog", "/catalog/:slug"], async (req, res) => {
  const slug = req.params.slug?.toString()
  if (slug && !programmeSlug.safeParse(slug).success)
    return res.status(400).json({ error: "Invalid listing" })
  const [listed, config] = await Promise.all([
    prisma.publicProgramme.findMany({ where: { ...published, ...(slug ? { slug } : {}) }, orderBy }),
    settings(),
  ])
  const rows = listed.filter((row) => !withdrawnSelfPaced(row))
  if (slug && !rows.length) return res.status(404).json({ error: "Programme not found." })
  const [events, batches] = await Promise.all([
    prisma.event.findMany({
      where: {
        slug: {
          in: rows.flatMap((p) =>
            p.checkout_kind === "workshop" && p.checkout_slug ? [p.checkout_slug] : ["batch-" + p.id],
          ),
        },
        status: "PUBLISHED",
        endTime: { gt: new Date() },
      },
      select: {
        slug: true,
        capacity: true,
        _count: { select: { registrations: { where: { status: { in: ["REGISTERED", "ATTENDED"] } } } } },
      },
    }),
    prisma.teachingCohort.findMany({
      where: { programmeId: { in: rows.map((r) => r.id) }, archived: false, scope: "public" },
      select: { programmeId: true, capacity: true, _count: { select: { seats: true } } },
    }),
  ])
  const data = rows.map(catalogueRecord).map((row) => {
    const event = events.find(
      (e) => e.slug === (row.checkout_kind === "workshop" ? row.checkout_slug : "batch-" + row.id),
    )
    const linked = batches.filter((b) => b.programmeId === row.id)
    const count = event ? event._count.registrations : linked.reduce((n, b) => n + b._count.seats, 0)
    const cap =
      event?.capacity ?? (linked.length ? linked.reduce((n, b) => n + b.capacity, 0) : row.seat_limit)
    return {
      ...row,
      courseId: undefined,
      audience_labels: row.audience,
      audience: row.portal,
      subject: row.category,
      category: row.offering,
      price_inr: row.fee_inr,
      seat_cap: cap,
      seats_enrolled: count,
      outcomes_grad: row.key_outcomes,
      modules: row.curriculum_modules,
      checkout_enabled:
        row.checkout_enabled &&
        (row.tuition_slot === "builder"
          ? config.sprint
          : row.tuition_slot === "workshop"
            ? config.workshop
            : true),
      sort_order: row.display_order,
      is_published: true,
    }
  })
  res.json({ data: slug ? data[0] : data, config })
})
programmeAdmin.post("/:id/action", ...guards, requireCsrf, async (req: AuthenticatedRequest, res) => {
  const data = z
    .strictObject({
      action: z.enum(["duplicate", "delete", "publish", "unpublish", "up", "down"]),
      revision: z.int().positive(),
    })
    .safeParse(req.body)
  const id = z.uuid().safeParse(req.params.id)
  if (!data.success || !id.success)
    return res.status(400).json({ error: "Choose a valid listing and action." })
  const { action, revision } = data.data
  try {
    await prisma.$transaction(
      async (tx) => {
        const all = await tx.publicProgramme.findMany({ orderBy })
        const index = all.findIndex((r) => r.id === id.data && r.revision === revision)
        const row = all[index]
        if (!row) throw Error()
        if (action === "duplicate") {
          const { id: _, revision: _r, updated_at: _u, ...rest } = catalogueRecord(row)
          await tx.publicProgramme.create({
            data: {
              ...rest,
              fee_inr: row.fee_inr,
              price_inr: rest.fee_inr,
              slug: row.slug.slice(0, 78) + "-copy-" + crypto.randomUUID().slice(0, 8),
              title: row.title.slice(0, 172) + " copy",
              status: "draft",
              checkout_kind: null,
              checkout_slug: null,
              courseId: null,
              checkout_enabled: false,
              tuition_slot: null,
              is_featured: false,
              curriculum_modules: row.curriculum_modules as Prisma.InputJsonValue,
              faqs: row.faqs as Prisma.InputJsonValue,
              capstone_project: row.capstone_project as Prisma.InputJsonValue,
            },
          })
        } else if (action === "delete") {
          if (row.tuition_slot || row.status !== "draft") throw Error()
          await tx.publicProgramme.delete({ where: { id: row.id, revision } })
        } else if (action === "up" || action === "down") {
          const dest = index + (action === "up" ? -1 : 1)
          if (!all[dest]) throw Error()
          all.splice(index, 1)
          all.splice(dest, 0, row)
          for (const [i, r] of all.entries())
            if (r.display_order !== i + 1)
              await tx.publicProgramme.update({
                where: { id: r.id, revision: r.revision },
                data: { display_order: i + 1, revision: { increment: 1 } },
              })
        } else {
          const { id, revision, updated_at, tuition_slot, ...fields } = catalogueRecord(row)
          const status = action === "publish" ? "published" : "draft"
          if (status === "published") {
            programmeInput.parse({ ...fields, status })
            if (
              fields.checkout_slug &&
              all.some(
                (p) =>
                  p.id !== id &&
                  p.status === "published" &&
                  p.checkout_slug === fields.checkout_slug &&
                  p.checkout_kind === fields.checkout_kind,
              )
            )
              throw Error()
          }
          await tx.publicProgramme.update({
            where: { id, revision },
            data: { status, revision: { increment: 1 } },
          })
        }
      },
      { isolationLevel: "Serializable" },
    )
    await recordAdminAudit({
      actorId: req.auth!.user.id,
      action: "programme." + action,
      targetType: "public_programme",
      targetId: id.data,
      summary: action,
    })
    res.json({ data: (await prisma.publicProgramme.findMany({ orderBy })).map(catalogueRecord) })
  } catch (e) {
    res
      .status(409)
      .json({
        error:
          e instanceof z.ZodError
            ? e.issues[0]?.message
            : "Refresh and try again. Only unlinked drafts outside the founding offers can be deleted.",
      })
  }
})
