import type { Prisma } from "@prisma/client"
import { PRODUCT_MANAGEMENT_SLUG } from "./authored-courses.js"
import { courseIsEnrolable } from "./course-publication.js"
import { FOUNDING_OFFERS, foundingOfferForSlug } from "./founding-offers.js"
import { prisma } from "./prisma.js"

// Public catalogue IDs and LMS IDs are separate namespaces. A specialisation
// buys its own event registration. Never grant a similarly named legacy course.
export const programmeFees = new Map([
  ["analytics-sql", 4999],
  ["analytics-generative-ai", 4999],
  ["full-stack-engineering", 4999],
  ["product-management-foundations", 4999],
  ["full-career-track", 11999],
])
export const reservedEvents = FOUNDING_OFFERS.map((offer) => offer.slug)
type Client = Prisma.TransactionClient
type Product = {
  id: string
  slug: string
  title: string
  price: number
  source: "catalogue" | "builder"
  date: string | null
}
type Candidate = { slug: string; courseSlug: string | null; programSlug: string | null; eventType: string }
function courseEvent(event: Candidate) {
  return (
    event.eventType === "WORKSHOP" &&
    !!event.courseSlug &&
    !event.programSlug &&
    !foundingOfferForSlug(event.slug)
  )
}

// A workshop may also carry a reference to a free lesson. Preserve its original
// registration path unless it belongs to one of the paid products.
export async function paidCourseEvents(db: Client, events: Candidate[]) {
  const candidates = events.filter(courseEvent)
  const slugs = candidates.map((e) => e.courseSlug!).filter((s) => !programmeFees.has(s))
  const builder = slugs.length
    ? await db.course.findMany({
        where: { slug: { in: slugs }, authoredInApp: true, price: { gt: 0 } },
        select: { slug: true },
      })
    : []
  const paid = new Set([...programmeFees.keys(), ...builder.map((c) => c.slug)])
  return new Set(candidates.filter((e) => paid.has(e.courseSlug!)).map((e) => e.slug))
}
export async function paidCourseEvent(db: Client, event: Candidate) {
  return (await paidCourseEvents(db, [event])).has(event.slug)
}

// Never allow a linked batch to be bought through the unbatched course path,
// even when the linked event is still in draft or has closed.
function linkFilter(slugs: string[]): Prisma.EventWhereInput {
  return {
    courseSlug: { in: slugs },
    slug: { notIn: reservedEvents },
    programSlug: null,
    eventType: "WORKSHOP",
  }
}

// A past workshop can reference the standalone self-paced course. It must
// neither suppress its paid offer nor grant access via direct LMS enrolment.
function checkoutLinks(courses: { slug: string; mode: string }[]): Prisma.EventWhereInput {
  const where = linkFilter(courses.map(c => c.slug))
  if (courses.some(c => c.slug === PRODUCT_MANAGEMENT_SLUG && /^self-paced$/i.test(c.mode.trim()))) {
    const now = new Date()
    where.NOT = {
      courseSlug: PRODUCT_MANAGEMENT_SLUG,
      status: { in: ["PUBLISHED", "COMPLETED"] },
      startTime: { lt: now },
      endTime: { lte: now },
    }
  }
  return where
}

export async function requiresBatch(
  db: Client,
  course: { slug: string; mode: string; authoredInApp: boolean; price: number },
  purpose: "enrolment" | "checkout" = "enrolment",
) {
  if (!course.authoredInApp || course.price <= 0) return false
  if (/live/i.test(course.mode)) return true
  const where = purpose === "checkout" ? checkoutLinks([course]) : linkFilter([course.slug])
  return Boolean(await db.event.findFirst({ where, select: { id: true } }))
}

export async function batchProducts(db: Client, slug?: string): Promise<Product[]> {
  const [catalogue, courses] = await Promise.all([
    db.publicProgramme.findMany({
      where: { slug: slug ?? { in: [...programmeFees.keys()] }, status: "published" },
      select: { id: true, slug: true, title: true, fee_inr: true, next_batch_date: true },
    }),
    db.course.findMany({
      where: {
        slug,
        authoredInApp: true,
        publicationStatus: "PUBLISHED",
        price: { gt: 0 },
        curriculum: { some: { nodes: { some: {} } } },
      },
      select: {
        id: true,
        slug: true,
        title: true,
        price: true,
        authoredInApp: true,
        publicationStatus: true,
        desc: true,
      },
    }),
  ])
  const result: Product[] = []
  for (const row of catalogue) {
    if (programmeFees.get(row.slug) !== row.fee_inr) continue
    result.push({
      id: row.id,
      slug: row.slug,
      title: row.title,
      price: row.fee_inr,
      source: "catalogue",
      date: row.next_batch_date,
    })
  }
  for (const row of courses) {
    if (programmeFees.has(row.slug) || catalogue.some((p) => p.slug === row.slug) || !courseIsEnrolable(row))
      continue
    result.push({
      id: row.id,
      slug: row.slug,
      title: row.title,
      price: row.price,
      source: "builder",
      date: null,
    })
  }
  return result
}

const selectBatch = {
  id: true,
  slug: true,
  courseSlug: true,
  startTime: true,
  endTime: true,
  hostName: true,
  description: true,
  capacity: true,
  _count: { select: { registrations: { where: { status: "REGISTERED" } } } },
} satisfies Prisma.EventSelect
type Batch = Prisma.EventGetPayload<{ select: typeof selectBatch }>
function eligibleWhere(slugs: string[]): Prisma.EventWhereInput {
  return {
    ...linkFilter(slugs),
    status: "PUBLISHED",
    isOnline: true,
    startTime: { gt: new Date() },
    capacity: { gt: 0 },
  }
}
function ready(event: Batch, date: string | null) {
  return (
    !!event.hostName?.trim() &&
    !!event.description.trim() &&
    event.endTime > event.startTime &&
    !!event.capacity &&
    event._count.registrations < event.capacity &&
    (!date || event.startTime.toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" }) === date)
  )
}
function binding(product: { id: string; slug: string }, event: Batch) {
  return {
    courseId: product.id,
    courseSlug: product.slug,
    batchId: event.id,
    startTime: event.startTime.toISOString(),
    endTime: event.endTime.toISOString(),
  }
}

// Discovery may suggest the next eligible batch. Quotes, initiation and
// settlement always require the exact same course and event IDs.
export async function withBatchTargets<
  T extends {
    id: string
    slug: string
    fee_inr: number
    next_batch_date: string | null
    course?: { mode: string }
  },
>(rows: T[]) {
  const isBatchOffer = (item: T) => programmeFees.has(item.slug) || !!(item.course && item.fee_inr > 0)
  const slugs = rows.filter(isBatchOffer).map((x) => x.slug)
  if (!slugs.length) return rows
  const standalone = rows.flatMap(({ slug, course, fee_inr }) =>
    course && fee_inr > 0 && !/live/i.test(course.mode) ? [{ slug, mode: course.mode }] : [],
  )
  const linked = new Set(
    standalone.length
      ? (
          await prisma.event.findMany({
            where: checkoutLinks(standalone),
            select: { courseSlug: true },
            distinct: ["courseSlug"],
          })
        ).map((e) => e.courseSlug)
      : [],
  )
  const events = await prisma.event.findMany({
    where: eligibleWhere(slugs),
    select: selectBatch,
    orderBy: [{ startTime: "asc" }, { id: "asc" }],
  })
  return rows.map((item) => {
    if (!isBatchOffer(item) || (standalone.some(c => c.slug === item.slug) && !linked.has(item.slug))) return item
    const event = events.find((e) => e.courseSlug === item.slug && ready(e, item.next_batch_date))
    const fee = programmeFees.get(item.slug)
    const open = event && (!fee || item.fee_inr === fee)
    return {
      ...item,
      checkout_kind: null,
      checkout_slug: null,
      checkoutBatch: open ? binding(item, event) : null,
    }
  })
}

export async function resolveCourseBatch(
  db: Client,
  slug: string,
  courseId: string,
  batchId: string,
  userId?: string,
) {
  const [product] = await batchProducts(db, slug)
  if (!product || product.id !== courseId) return null
  const event = await db.event.findFirst({
    where: { ...eligibleWhere([slug]), id: batchId },
    select: selectBatch,
  })
  if (!event || !ready(event, product.date)) return null
  if (
    userId &&
    (await db.eventRegistration.findFirst({
      where: { eventId: batchId, userId, status: "REGISTERED" },
      select: { id: true },
    }))
  )
    return null
  const { id, title, price, source } = product
  return {
    title,
    price,
    tier: slug === "full-career-track" ? ("flagship" as const) : ("certificate" as const),
    courses: source === "builder" ? [{ id, slug, title, price }] : [],
    eventId: event.id,
    batch: binding(product, event),
  }
}

// Keep productinfo printable and preserve the complete IDs in the signed UDFs.
export function payuBatchFields(batch: { courseSlug: string; courseId: string; batchId: string }) {
  return {
    productinfo: batch.courseSlug + ":" + batch.batchId,
    udf1: batch.courseSlug,
    udf2: batch.batchId,
    udf3: batch.courseId,
  }
}
