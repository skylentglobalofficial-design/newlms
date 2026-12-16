import { catalogueRecord } from "../lib/catalogue-record.js"
import { settings } from "../lib/portal-settings.js"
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
const orderBy = [
  { display_order: "asc" },
  { slug: "asc" },
] satisfies Prisma.PublicProgrammeOrderByWithRelationInput[]
const published = { status: "published" }
const guards = [requireAuth, requireRoles("superadmin", "admin")] as const

for (const router of [publicProgrammes, programmeAdmin]) {
  router.use((_req, res, next) => {
    res.set("Cache-Control", "private, no-store")
    next()
  })
}
function unavailable(res: Response) {
  return res.status(503).json({ error: "Programme catalogue temporarily unavailable." })
}
publicProgrammes.get("/", async (_req, res) => {
  try {
    res.json({
      data: (await prisma.publicProgramme.findMany({ where: published, orderBy })).map(catalogueRecord),
    })
  } catch {
    unavailable(res)
  }
})
publicProgrammes.get("/:slug", async (req, res) => {
  const slug = programmeSlug.safeParse(req.params.slug)
  if (!slug.success) return res.status(404).json({ error: "Programme not found." })
  try {
    const data = await prisma.publicProgramme.findFirst({ where: { ...published, slug: slug.data } })
    if (!data) return res.status(404).json({ error: "Programme not found." })
    res.json({ data: catalogueRecord(data) })
  } catch {
    unavailable(res)
  }
})
programmeAdmin.get("/", ...guards, async (_req, res) => {
  try {
    res.json({ data: (await prisma.publicProgramme.findMany({ orderBy })).map(catalogueRecord) })
  } catch {
    unavailable(res)
  }
})
const edit = z.strictObject({ revision: z.int().positive(), programme: programmeInput })
async function save(req: AuthenticatedRequest, res: Response) {
  const id = typeof req.params.id === "string" ? req.params.id : undefined
  if (id && !z.uuid().safeParse(id).success) return res.status(400).json({ error: "Invalid programme ID." })
  const parsed = id ? edit.safeParse(req.body) : programmeInput.safeParse(req.body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return res.status(400).json({ error: issue.path.join(".") + " — " + issue.message })
  }
  const input = "programme" in parsed.data ? parsed.data.programme : parsed.data
  const revision = "revision" in parsed.data ? parsed.data.revision : 0
  if (input.checkout_kind === "workshop" && input.checkout_slug) {
    const offer = foundingOfferForSlug(input.checkout_slug)
    if (!offer) return res.status(400).json({ error: "Choose a supported founding offer." })
  }
  try {
    if (
      input.checkout_slug &&
      input.status === "published" &&
      (await prisma.publicProgramme.findFirst({
        where: {
          checkout_kind: input.checkout_kind,
          checkout_slug: input.checkout_slug,
          status: "published",
          ...(id ? { id: { not: id } } : {}),
        },
      }))
    )
      return res.status(409).json({ error: "A published listing already uses that checkout." })
    const existing = id ? await prisma.publicProgramme.findUnique({ where: { id } }) : null
    if (id && !existing) return res.status(404).json({ error: "Programme not found." })
    if (
      existing?.tuition_slot &&
      (existing.type !== input.type ||
        (["workshop", "builder"].includes(existing.tuition_slot) &&
          (existing.checkout_slug !== input.checkout_slug || existing.checkout_kind !== input.checkout_kind)))
    ) {
      return res.status(400).json({ error: "Keep the approved tuition type and founding checkout mapping." })
    }
    if (input.checkout_kind === "workshop" && !existing?.tuition_slot)
      return res.status(400).json({ error: "Use the original founding listing for this checkout." })
    if (existing?.tuition_slot === "builder" && (input.seat_limit ?? 21) > 20)
      return res.status(400).json({ error: "Sprint capacity cannot exceed 20." })
    if (input.courseId && !(await prisma.course.findUnique({ where: { id: input.courseId } })))
      return res.status(400).json({ error: "Unknown teaching course." })
    const fields = {
      ...input,
      price_inr: input.fee_inr,
      fee_inr: existing?.fee_inr ?? ([499, 4999, 11999].includes(input.fee_inr) ? input.fee_inr : 499),
    }
    const data = id
      ? await prisma.publicProgramme.update({
          where: { id, revision },
          data: { ...fields, revision: { increment: 1 } },
        })
      : await prisma.publicProgramme.create({ data: fields })
    await recordAdminAudit({
      actorId: req.auth!.user.id,
      action: id ? "programme.updated" : "programme.created",
      targetType: "public_programme",
      targetId: data.id,
      summary: data.slug + " / " + data.status + " / revision " + data.revision,
    })
    res.status(id ? 200 : 201).json({ data: catalogueRecord(data) })
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002") return res.status(409).json({ error: "That slug is already in use." })
      if (e.code === "P2025")
        return res
          .status(409)
          .json({ error: "This programme changed in another session. Reload before saving." })
    }
    unavailable(res)
  }
}
programmeAdmin.post("/", ...guards, requireCsrf, save)
programmeAdmin.put("/:id", ...guards, requireCsrf, save)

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
  const [rows, config] = await Promise.all([
    prisma.publicProgramme.findMany({ where: { ...published, ...(slug ? { slug } : {}) }, orderBy }),
    settings(),
  ])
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
