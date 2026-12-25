import { paidCourseEvent, requiresBatch, payuBatchFields, resolveCourseBatch, programmeFees } from "../lib/course-batches.js"
import { publicProgrammeName } from "../lib/public-catalogue-copy.js"
import { randomUUID } from "node:crypto"
import { Router, type Response } from "express"
import rateLimit from "express-rate-limit"
import { z } from "zod"
import { buildPayuCheckoutParams, ensurePayuConfigHydrated, getPayuConfig, savePayuConfigToDatabase, verifyPayuResponseHash } from "../lib/payu.js"
import { requireAuth, requireCsrf, type AuthenticatedRequest } from "../lib/auth.js"
import { requireRoles } from "../lib/roles.js"
import { prisma } from "../lib/prisma.js"
import { readConsent, recordPolicyAcceptance } from "../lib/policy.js"
import { isAuthoredProgramme } from "../lib/authored-courses.js"
import { courseIsEnrolable } from "../lib/course-publication.js"
import { programIsCatalogueVisible } from "../lib/program-catalogue-visibility.js"
import { foundingOfferForSlug, foundingCheckoutReady, learningOfferPrice } from "../lib/founding-offers.js"
import { BUILDER_SPRINT_NET_AFTER_PACK_INR, CAMPUS_PACK_CREDIT_INR, CAMPUS_PACK_OFFER, CAMPUS_PACK_SLUG, isCampusPackSlug, payuCaptured } from "../lib/revenue-offers.js"
import { DEFAULT_WORKSHOP_FEE_RUPEES, awardCourseEnrolmentElixir, awardWorkshopRegistrationCashback } from "../lib/elixir.js"
import { EventRegistrationStatus, RoleName } from "@prisma/client"
import { createPasswordResetToken } from "../lib/password-reset.js"
import { ensureEmailConfigHydrated, isEmailConfigured, sendEmail, buildPasswordResetEmail, buildPaymentReceiptEmail } from "../lib/email.js"
import { capabilityAvailable, isDatabaseUnavailableError, isMissingSchemaError } from "../lib/schema-capabilities.js"

export const paymentsRouter = Router()

export type AdminPriceOverride = {
  slug: string
  basePrice: number
  certPrice: number
  proPrice: number
  flagshipPrice: number
  mrp: number
  updatedAt: string
}

export type AdminCouponRecord = {
  code: string
  discountType: "FLAT" | "PERCENT"
  discountValue: number
  counselorName: string
  approvedBy: string
  applicableSlug: string
  showOnCheckout: boolean
  active: boolean
  createdAt: string
}

export type CounselorCouponRequest = {
  id: string
  counselorName: string
  counselorEmail: string
  studentEmail: string
  targetSlug: string
  requestedDiscountType: "FLAT" | "PERCENT"
  requestedDiscountValue: number
  reason: string
  status: "PENDING" | "APPROVED" | "REJECTED"
  approvedCode?: string
  createdAt: string
  reviewedAt?: string
}

export type AdminGatewaySettings = {
  payuEnabled: boolean
  upiEnabled: boolean
  cardsEnabled: boolean
  netbankingEnabled: boolean
  emiEnabled: boolean
  mode: "production" | "test"
  merchantKey: string
  mid: string
}

let cachedPriceOverrides: Record<string, AdminPriceOverride> = {}
let cachedCoupons: AdminCouponRecord[] = [
  {
    code: "SKYLENT10",
    discountType: "PERCENT",
    discountValue: 10,
    counselorName: "Admissions Team",
    approvedBy: "Superadmin (Official Platform Policy)",
    applicableSlug: "ALL",
    showOnCheckout: true,
    active: true,
    createdAt: new Date().toISOString(),
  },
]
let cachedCouponRequests: CounselorCouponRequest[] = []
let cachedGatewaySettings: AdminGatewaySettings = {
  payuEnabled: true,
  upiEnabled: true,
  cardsEnabled: true,
  netbankingEnabled: true,
  emiEnabled: true,
  mode: "production",
  merchantKey: "",
  mid: "",
}
export type AbandonedCheckoutLead = {
  id: string
  txnid: string
  email: string
  firstname: string
  phone: string
  targetSlug: string
  tier: string
  amount: number
  status: "INITIATED" | "CANCELLED"
  updatedAt: string
}

let cachedAbandonedLeads: AbandonedCheckoutLead[] = []
let configLoadedFromDb = false

async function ensureRuntimeTable() {
  await prisma.$executeRawUnsafe(
    `CREATE TABLE IF NOT EXISTS "_skylent_runtime_config" (
      "key" TEXT PRIMARY KEY,
      "value" TEXT NOT NULL,
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
  )
}

async function hydratePaymentsAdminConfig() {
  if (configLoadedFromDb) return
  try {
    await ensureRuntimeTable()
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT "key", "value" FROM "_skylent_runtime_config" WHERE "key" IN ('price_overrides', 'admin_coupons', 'gateway_settings', 'counselor_coupon_requests', 'abandoned_checkout_leads')`,
    )) as Array<{ key?: string; value?: string }>
    for (const row of rows) {
      if (!row.key || !row.value) continue
      if (row.key === "price_overrides") {
        const parsed = JSON.parse(row.value)
        if (parsed && typeof parsed === "object") cachedPriceOverrides = parsed
      } else if (row.key === "admin_coupons") {
        const parsed = JSON.parse(row.value)
        if (Array.isArray(parsed)) cachedCoupons = parsed
      } else if (row.key === "counselor_coupon_requests") {
        const parsed = JSON.parse(row.value)
        if (Array.isArray(parsed)) cachedCouponRequests = parsed
      } else if (row.key === "abandoned_checkout_leads") {
        const parsed = JSON.parse(row.value)
        if (Array.isArray(parsed)) cachedAbandonedLeads = parsed
      } else if (row.key === "gateway_settings") {
        const parsed = JSON.parse(row.value)
        if (parsed && typeof parsed === "object") {
          cachedGatewaySettings = { ...cachedGatewaySettings, ...parsed }
        }
      }
    }
    configLoadedFromDb = true
  } catch {
    // non-fatal fallback to memory cache
  }
}

async function saveRuntimeKey(key: string, data: unknown) {
  await ensureRuntimeTable()
  await prisma.$executeRawUnsafe(
    `INSERT INTO "_skylent_runtime_config" ("key", "value", "updatedAt")
     VALUES ($1, $2, NOW())
     ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()`,
    key,
    JSON.stringify(data),
  )
}

async function verifiedCampusPackBuyer(email: string): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ value: string }>>`
    SELECT "value" FROM "_skylent_runtime_config" WHERE starts_with("key", 'payu_txn_')
  `
  return rows.some(row => {
    try {
      const order = JSON.parse(row.value) as { email?: string; targetSlug?: string; status?: string }
      return order.status === "fulfilled" && order.targetSlug === CAMPUS_PACK_SLUG && order.email?.toLowerCase() === email.toLowerCase()
    } catch {
      return false
    }
  })
}

function computeCouponDiscount(coupon: AdminCouponRecord, subtotal: number): number {
  if (!coupon.active || subtotal <= 0) return 0
  if (coupon.discountType === "PERCENT") {
    const pct = Math.min(99, Math.max(1, coupon.discountValue))
    return Math.round((subtotal * pct) / 100)
  }
  return Math.min(Math.max(0, subtotal - 1), Math.round(coupon.discountValue))
}

// 1. Public Endpoint: Read Live Price Overrides, Payment Methods & Checkout-Visible Coupons
paymentsRouter.get("/catalog-config", async (_req, res) => {
  try {
    await hydratePaymentsAdminConfig()
    await ensurePayuConfigHydrated()
    const payu = getPayuConfig()
    res.json({
      data: {
        priceOverrides: cachedPriceOverrides,
        gatewaySettings: {
          ...cachedGatewaySettings,
          mode: payu.mode,
          merchantKey: payu.key,
          mid: payu.mid,
        },
        publicCoupons: cachedCoupons.filter((c) => c.active && c.showOnCheckout),
      },
    })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Payment configuration service temporarily unavailable" })
    }
    console.error("[Payments Config] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Unable to load payment configuration" })
  }
})

// 2. Public Endpoint: Validate Admin-Approved Coupon Code on Checkout
const validateCouponSchema = z.object({
  code: z.string().trim().min(1).max(40),
  slug: z.string().trim().min(1).max(120),
  targetKind: z.enum(["course", "program"]).optional(),
})

paymentsRouter.post("/coupons/validate", async (req, res) => {
  try {
    await hydratePaymentsAdminConfig()
    const parsed = validateCouponSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: "Please enter a valid coupon code" })
    }
    const cleanCode = parsed.data.code.toUpperCase()
    const match = cachedCoupons.find(
      (c) =>
        c.active &&
        c.code.toUpperCase() === cleanCode &&
        (c.applicableSlug === "ALL" || c.applicableSlug === parsed.data.slug),
    )
    if (!match) {
      return res.status(404).json({ error: "Invalid or expired coupon code. (Codes must be authorized and issued by Skylent Admin)." })
    }
    const targetSlug = parsed.data.slug
    const offer = parsed.data.targetKind
      ? await resolvePaymentOffer({ targetKind: parsed.data.targetKind, targetSlug })
      : await resolvePaymentOffer({ targetKind: "program", targetSlug }) ?? await resolvePaymentOffer({ targetKind: "course", targetSlug })
    if (!offer) return res.status(404).json({ error: "This offer is not open for purchase." })
    const discountAmount = computeCouponDiscount(match, offer.price)
    const finalPayable = Math.max(1, offer.price - discountAmount)
    res.json({
      data: {
        valid: true,
        code: match.code,
        discountType: match.discountType,
        discountValue: match.discountValue,
        discountAmount,
        finalPayable,
        counselorName: match.counselorName,
        approvedBy: match.approvedBy || "Superadmin",
      },
    })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Coupon validation temporarily unavailable" })
    }
    console.error("[Coupon Validate] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Unable to validate coupon right now" })
  }
})

// 3. Counselor Endpoint: Submit a Coupon Request to Admin (Counselors CANNOT generate codes directly)
const requestCouponSchema = z.object({
  counselorName: z.string().trim().min(2).max(80),
  counselorEmail: z.string().trim().email().optional(),
  studentEmail: z.string().trim().email().optional(),
  targetSlug: z.string().trim().min(1).max(80).default("ALL"),
  requestedDiscountType: z.enum(["FLAT", "PERCENT"]).default("FLAT"),
  requestedDiscountValue: z.coerce.number().min(1).max(500000),
  reason: z.string().trim().min(5).max(1000),
})

paymentsRouter.post("/counselor/request-coupon", async (req: AuthenticatedRequest, res) => {
  try {
    await hydratePaymentsAdminConfig()
    const parsed = requestCouponSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid request payload", details: parsed.error.flatten().fieldErrors })
    }
    const id = `req-${Date.now()}`
    const record: CounselorCouponRequest = {
      id,
      counselorName: parsed.data.counselorName,
      counselorEmail: parsed.data.counselorEmail || "counselor@skylent.in",
      studentEmail: parsed.data.studentEmail || "student@lead.skylent.in",
      targetSlug: parsed.data.targetSlug,
      requestedDiscountType: parsed.data.requestedDiscountType,
      requestedDiscountValue: parsed.data.requestedDiscountValue,
      reason: parsed.data.reason,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    }
    cachedCouponRequests = [record, ...cachedCouponRequests]
    await saveRuntimeKey("counselor_coupon_requests", cachedCouponRequests).catch(() => undefined)
    res.status(201).json({
      data: record,
      message: "Coupon request submitted to Admin! Admin approval is required before the code can be used.",
    })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Database temporarily unavailable" })
    }
    console.error("[Counselor Request Coupon] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Unable to submit coupon request right now" })
  }
})

// 4. Admin Endpoints: Manage Coupons, Review Requests, Course Prices & Payment Gateway Methods
const adminGuards = [requireAuth, requireRoles("superadmin", "admin")] as const
const adminWriteGuards = [requireAuth, requireRoles("superadmin", "admin"), requireCsrf] as const

paymentsRouter.get("/admin/coupons", ...adminGuards, async (_req: AuthenticatedRequest, res) => {
  try {
    await hydratePaymentsAdminConfig()
    res.json({
      data: {
        coupons: cachedCoupons,
        couponRequests: cachedCouponRequests,
        abandonedLeads: cachedAbandonedLeads,
        priceOverrides: cachedPriceOverrides,
        gatewaySettings: cachedGatewaySettings,
      },
    })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Admin payment config temporarily unavailable" })
    }
    console.error("[Admin Coupons Get] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to load admin coupons and pricing" })
  }
})

// Admin Approves Counselor Request and Issues Code
paymentsRouter.post("/admin/coupon-requests/:id/approve", ...adminWriteGuards, async (req: AuthenticatedRequest, res) => {
  try {
    await hydratePaymentsAdminConfig()
    const id = String(req.params.id)
    const target = cachedCouponRequests.find((r) => r.id === id)
    if (!target) return res.status(404).json({ error: "Coupon request not found" })

    const counselorClean = target.counselorName.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 8) || "CNSLR"
    const generatedCode = `ADM-${counselorClean}-${target.requestedDiscountValue}`.toUpperCase()

    const coupon: AdminCouponRecord = {
      code: generatedCode,
      discountType: target.requestedDiscountType,
      discountValue: target.requestedDiscountValue,
      counselorName: target.counselorName,
      approvedBy: req.auth?.user?.displayName ? `Superadmin (${req.auth.user.displayName})` : "Superadmin",
      applicableSlug: target.targetSlug,
      showOnCheckout: false,
      active: true,
      createdAt: new Date().toISOString(),
    }

    cachedCoupons = [coupon, ...cachedCoupons.filter((c) => c.code !== generatedCode)]
    cachedCouponRequests = cachedCouponRequests.map((r) =>
      r.id === id
        ? {
            ...r,
            status: "APPROVED",
            approvedCode: generatedCode,
            reviewedAt: new Date().toISOString(),
          }
        : r,
    )

    await Promise.allSettled([
      saveRuntimeKey("admin_coupons", cachedCoupons),
      saveRuntimeKey("counselor_coupon_requests", cachedCouponRequests),
    ])

    res.json({
      data: {
        approved: true,
        coupon,
        couponRequests: cachedCouponRequests,
        coupons: cachedCoupons,
      },
    })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Database temporarily unavailable" })
    }
    console.error("[Admin Approve Coupon] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to approve coupon request" })
  }
})

// Admin Rejects Counselor Request
paymentsRouter.post("/admin/coupon-requests/:id/reject", ...adminWriteGuards, async (req: AuthenticatedRequest, res) => {
  try {
    await hydratePaymentsAdminConfig()
    const id = String(req.params.id)
    cachedCouponRequests = cachedCouponRequests.map((r) =>
      r.id === id
        ? {
            ...r,
            status: "REJECTED",
            reviewedAt: new Date().toISOString(),
          }
        : r,
    )
    await saveRuntimeKey("counselor_coupon_requests", cachedCouponRequests).catch(() => undefined)
    res.json({ data: { rejected: true, couponRequests: cachedCouponRequests } })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Database temporarily unavailable" })
    }
    console.error("[Admin Reject Coupon] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to reject coupon request" })
  }
})

const createCouponSchema = z.object({
  code: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9_-]+$/),
  discountType: z.enum(["FLAT", "PERCENT"]),
  discountValue: z.coerce.number().min(1).max(500000),
  counselorName: z.string().trim().min(1).max(80).default("Admin Master"),
  applicableSlug: z.string().trim().min(1).max(80).default("ALL"),
  showOnCheckout: z.boolean().optional().default(false),
})

paymentsRouter.post("/admin/coupons", ...adminWriteGuards, async (req: AuthenticatedRequest, res) => {
  try {
    await hydratePaymentsAdminConfig()
    const parsed = createCouponSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid coupon details", details: parsed.error.flatten().fieldErrors })
    }
    const cleanCode = parsed.data.code.toUpperCase()
    const record: AdminCouponRecord = {
      code: cleanCode,
      discountType: parsed.data.discountType,
      discountValue: parsed.data.discountValue,
      counselorName: parsed.data.counselorName,
      approvedBy: req.auth?.user?.displayName ? `Superadmin (${req.auth.user.displayName})` : "Superadmin",
      applicableSlug: parsed.data.applicableSlug,
      showOnCheckout: Boolean(parsed.data.showOnCheckout),
      active: true,
      createdAt: new Date().toISOString(),
    }
    cachedCoupons = [record, ...cachedCoupons.filter((c) => c.code.toUpperCase() !== cleanCode)]
    await saveRuntimeKey("admin_coupons", cachedCoupons).catch(() => undefined)
    res.status(201).json({ data: record, coupons: cachedCoupons })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Database temporarily unavailable" })
    }
    console.error("[Admin Coupon Create] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to create coupon" })
  }
})

paymentsRouter.delete("/admin/coupons/:code", ...adminWriteGuards, async (req: AuthenticatedRequest, res) => {
  try {
    await hydratePaymentsAdminConfig()
    const code = String(req.params.code || "").trim().toUpperCase()
    cachedCoupons = cachedCoupons.filter((c) => c.code.toUpperCase() !== code)
    await saveRuntimeKey("admin_coupons", cachedCoupons).catch(() => undefined)
    res.json({ data: { deleted: code, coupons: cachedCoupons } })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Database temporarily unavailable" })
    }
    console.error("[Admin Coupon Delete] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to delete coupon" })
  }
})

const priceOverrideSchema = z.object({
  slug: z.string().trim().min(2).max(80),
  basePrice: z.coerce.number().int().min(1).max(1000000),
  certPrice: z.coerce.number().int().min(1).max(1000000).optional(),
  proPrice: z.coerce.number().int().min(1).max(1000000).optional(),
  flagshipPrice: z.coerce.number().int().min(1).max(1000000).optional(),
  mrp: z.coerce.number().int().min(1).max(2000000).optional(),
})

paymentsRouter.post("/admin/price-override", ...adminWriteGuards, async (req: AuthenticatedRequest, res) => {
  try {
    await hydratePaymentsAdminConfig()
    const parsed = priceOverrideSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid price override payload" })
    }
    const { slug, basePrice } = parsed.data
    const proPrice = parsed.data.proPrice ?? basePrice
    const certPrice = parsed.data.certPrice ?? Math.max(499, Math.round((proPrice * 0.45) / 100) * 100)
    const flagshipPrice = parsed.data.flagshipPrice ?? proPrice + 2500
    const mrp = parsed.data.mrp ?? proPrice * 2

    const override: AdminPriceOverride = {
      slug,
      basePrice: proPrice,
      certPrice,
      proPrice,
      flagshipPrice,
      mrp,
      updatedAt: new Date().toISOString(),
    }
    cachedPriceOverrides = {
      ...cachedPriceOverrides,
      [slug]: override,
    }
    await saveRuntimeKey("price_overrides", cachedPriceOverrides).catch(() => undefined)
    await prisma.course
      .updateMany({
        where: { slug },
        data: { price: proPrice, originalPrice: mrp },
      })
      .catch(() => undefined)

    res.json({ data: override, priceOverrides: cachedPriceOverrides })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Database temporarily unavailable" })
    }
    console.error("[Admin Price Override] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to save course price" })
  }
})

const gatewaySettingsSchema = z.object({
  payuEnabled: z.boolean().optional(),
  upiEnabled: z.boolean().optional(),
  cardsEnabled: z.boolean().optional(),
  netbankingEnabled: z.boolean().optional(),
  emiEnabled: z.boolean().optional(),
  mode: z.enum(["production", "test"]).optional(),
  merchantKey: z.string().trim().optional(),
  merchantSalt: z.string().trim().optional(),
  mid: z.string().trim().optional(),
})

paymentsRouter.post("/admin/gateway-settings", ...adminWriteGuards, async (req: AuthenticatedRequest, res) => {
  try {
    await hydratePaymentsAdminConfig()
    const parsed = gatewaySettingsSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid gateway settings" })
    }
    cachedGatewaySettings = {
      ...cachedGatewaySettings,
      ...(parsed.data.payuEnabled !== undefined ? { payuEnabled: parsed.data.payuEnabled } : {}),
      ...(parsed.data.upiEnabled !== undefined ? { upiEnabled: parsed.data.upiEnabled } : {}),
      ...(parsed.data.cardsEnabled !== undefined ? { cardsEnabled: parsed.data.cardsEnabled } : {}),
      ...(parsed.data.netbankingEnabled !== undefined ? { netbankingEnabled: parsed.data.netbankingEnabled } : {}),
      ...(parsed.data.emiEnabled !== undefined ? { emiEnabled: parsed.data.emiEnabled } : {}),
      ...(parsed.data.mode ? { mode: parsed.data.mode } : {}),
      ...(parsed.data.merchantKey ? { merchantKey: parsed.data.merchantKey } : {}),
      ...(parsed.data.mid ? { mid: parsed.data.mid } : {}),
    }
    await saveRuntimeKey("gateway_settings", cachedGatewaySettings).catch(() => undefined)
    if (parsed.data.merchantKey && parsed.data.merchantSalt) {
      await savePayuConfigToDatabase({
        key: parsed.data.merchantKey,
        salt: parsed.data.merchantSalt,
        mid: parsed.data.mid || cachedGatewaySettings.mid,
        mode: parsed.data.mode || cachedGatewaySettings.mode,
      })
    }
    res.json({ data: cachedGatewaySettings })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Database temporarily unavailable" })
    }
    console.error("[Admin Gateway Settings] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to save payment gateway settings" })
  }
})

const paymentTargetSchema = z.object({
  targetKind: z.enum(["course", "program", "workshop", "batch"]),
  batchId: z.uuid().optional(),
  courseId: z.uuid().optional(),
  targetSlug: z.string().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
})
const initiateSchema = paymentTargetSchema.extend({
  amount: z.number().min(1),
  couponCode: z.string().trim().max(40).optional(),
  phone: z.string().max(24).optional(),
  guestName: z.string().trim().min(1).max(120).optional(),
  guestEmail: z.string().trim().email().max(200).optional(),
  collegeName: z.string().trim().min(2).max(160).optional(),
})

const orderCourse = z.object({ id: z.string().uuid(), slug: z.string(), title: z.string(), price: z.number() })
const orderOffer = z.object({
  title: z.string(),
  tier: z.enum(["certificate", "flagship"]),
  price: z.number().int().positive(),
  courses: z.array(orderCourse),
  programId: z.string().uuid().optional(),
  eventId: z.string().uuid().optional(),
  batch: z.object({
    courseSlug:z.string(),courseId:z.uuid(),batchId:z.uuid(),
    startTime:z.string().datetime(),endTime:z.string().datetime()
  }).optional(),
})

type PaymentTarget = z.infer<typeof paymentTargetSchema>
type OrderOffer = z.infer<typeof orderOffer>
const courseFields = { id: true, slug: true, title: true, price: true, mode:true, desc: true, publicationStatus: true, authoredInApp: true } as const
export const PRO_COURSE_SLUGS = new Set(["full-stack-web", "data-science-ai", "generative-ai"])

async function resolvePaymentOffer(target: PaymentTarget, userId?: string): Promise<OrderOffer | null> {
  const { targetKind, targetSlug } = target
  if (targetKind === "batch") {
    if (!target.courseId || !target.batchId) return null
    return resolveCourseBatch(prisma,targetSlug,target.courseId,target.batchId,userId)
  }
  if (target.batchId || target.courseId || programmeFees.has(targetSlug)) return null
  if (targetKind === "workshop" && isCampusPackSlug(targetSlug)) {
    return { title: CAMPUS_PACK_OFFER.title, tier: "certificate", price: CAMPUS_PACK_OFFER.fee, courses: [] }
  }
  if (targetKind === "workshop") {
    const event = await prisma.event.findFirst({
      where: { slug: targetSlug, cohortId: null, status: "PUBLISHED", startTime: { gt: new Date() } },
      select: { id: true, slug:true, courseSlug:true, programSlug:true,eventType:true, title: true, capacity: true, status: true, startTime: true, endTime: true, hostName: true, description: true, isOnline: true, location: true, _count: { select: { registrations: { where: { status: "REGISTERED" } } } } },
    })
    if (!event || await paidCourseEvent(prisma,event) || (event.capacity !== null && event._count.registrations >= event.capacity)) return null
    if (userId && await prisma.eventRegistration.findFirst({ where: { eventId: event.id, userId, status: "REGISTERED" }, select: { id: true } })) return null
    const founding = foundingOfferForSlug(targetSlug)
    if (founding && !foundingCheckoutReady(founding, event, process.env)) return null
    return { title: event.title, tier: "certificate", price: founding?.fee ?? DEFAULT_WORKSHOP_FEE_RUPEES, courses: [], eventId: event.id }
  }

  const override = Object.hasOwn(cachedPriceOverrides, targetSlug) ? cachedPriceOverrides[targetSlug] : undefined
  if (targetKind === "course") {
    const course = await prisma.course.findUnique({ where: { slug: targetSlug }, select: courseFields })
    if (!course || !courseIsEnrolable(course) || await requiresBatch(prisma, course, "checkout")) return null
    const policy = learningOfferPrice(PRO_COURSE_SLUGS.has(targetSlug), override)
    // Published standalone Builder courses and the recorded Product Management
    // course carry their own fee. Never replace it with the generic certificate fee.
    // An explicit admin override still takes precedence. Linked batches exited above.
    const standalone = course.authoredInApp || course.slug === "product-management"
    if (standalone && course.price <= 0) return null
    const price = standalone && !override ? course.price : policy.price
    return { title: course.title, tier: policy.tier, price, courses: [course] }
  }

  if (!isAuthoredProgramme(targetSlug)) return null
  const program = await prisma.program.findUnique({
    where: { slug: targetSlug },
    select: { id: true, name: true, programType: true, enrollmentStatus: true, programCourses: {
      orderBy: { sortOrder: "asc" }, select: { course: { select: courseFields } },
    } },
  })
  if (!program || program.enrollmentStatus !== "OPEN" || !program.programCourses.length) return null
  if (!await programIsCatalogueVisible(prisma, program.id)) return null
  const courses = program.programCourses.map(({ course }) => course)
  if (!courses.every(courseIsEnrolable)) return null
  const {tier,price}=learningOfferPrice(String(program.programType)==="PROFESSIONAL" || targetSlug==="data-analytics-pro",override)
  return { title: publicProgrammeName(targetSlug, program.name), tier, price, courses, programId: program.id }
}

paymentsRouter.get("/receipt", async (req, res) => {
  const reference = typeof req.query.reference === "string" ? req.query.reference : ""
  if (!/^[a-zA-Z0-9-]{1,64}$/.test(reference)) return res.status(400).json({ error: "Invalid payment reference." })
  try {
    const [row] = await prisma.$queryRaw<Array<{ value: string }>>`
      SELECT "value" FROM "_skylent_runtime_config" WHERE "key" = ${`payu_txn_${reference}`} LIMIT 1
    `
    const order = row ? JSON.parse(row.value) as { txnid?: string; amount?: number; status?: string; offer?: { title?: string } } : null
    if (!order || order.txnid !== reference) return res.status(404).json({ error: "Receipt not found." })
    const captured = order.status === "fulfilled"
    res.set("Cache-Control", "no-store").json({ data: { reference, title: order.offer?.title ?? "Skylent order", amount: order.amount ?? 0, status: order.status ?? "unknown", captured } })
  } catch {
    res.status(503).json({ error: "Receipt could not be loaded." })
  }
})

paymentsRouter.get("/career-pack-credit", async (req, res) => {
  const email = typeof req.query.email === "string" ? req.query.email.trim().toLowerCase() : ""
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: "Enter a valid email." })
  try {
    const eligible = await verifiedCampusPackBuyer(email)
    res.set("Cache-Control", "no-store").json({ data: { eligible, credit: eligible ? CAMPUS_PACK_CREDIT_INR : 0, net: eligible ? BUILDER_SPRINT_NET_AFTER_PACK_INR : 4999 } })
  } catch {
    res.status(503).json({ error: "Credit could not be checked." })
  }
})

paymentsRouter.get("/offer", async (req, res) => {
  const target = paymentTargetSchema.safeParse(req.query)
  if (!target.success) return res.status(400).json({ error: "Choose a course or event from the catalogue." })
  try {
    await hydratePaymentsAdminConfig()
    const offer = await resolvePaymentOffer(target.data)
    if (target.data.targetKind==="batch") {
      res.set("Cache-Control","no-store")
      await ensurePayuConfigHydrated()
      const config=getPayuConfig()
      if (!offer || !cachedGatewaySettings.payuEnabled || !config.key || !config.salt) {
        if(req.query.availability==="1")return res.json({data:null})
        return res.status(409).json({error:"This batch is closed."})
      }
      await ensureEmailConfigHydrated()
      const guestAvailable=isEmailConfigured() && await capabilityAvailable("passwordReset")
      return res.json({data:{title:offer.title,price:offer.price,tier:offer.tier,batch:offer.batch,guestAvailable}})
    }
    const founding = target.data.targetKind === "workshop" && foundingOfferForSlug(target.data.targetSlug)
    if (founding && req.query.availability === "1") {
      res.set("X-Skylent-Checkout", process.env[founding.flag] === "1" ? "enabled" : "disabled")
    }
    // A closed batch is a normal state for public availability checks. Quotes remain strict.
    if (!offer && req.query.availability === "1" && target.data.targetKind === "workshop" && foundingOfferForSlug(target.data.targetSlug)) {
      return res.set("Cache-Control", "no-store").json({ data: null })
    }
    if (!offer) return res.status(404).json({ error: "This offer is not open for purchase." })
    if(target.data.targetKind==="workshop"&&(foundingOfferForSlug(target.data.targetSlug)||isCampusPackSlug(target.data.targetSlug))){await ensurePayuConfigHydrated();await ensureEmailConfigHydrated();const config=getPayuConfig();if(!cachedGatewaySettings.payuEnabled||!config.key||!config.salt||!isEmailConfigured()||!(await capabilityAvailable("passwordReset")))return res.status(503).json({error:"Founding checkout is not available. Request a place."})}
    res.set("Cache-Control", "no-store").json({ data: { title: offer.title, tier: offer.tier, price: offer.price } })
  } catch {
    res.status(503).json({ error: "Purchase availability could not be checked. Try again shortly." })
  }
})

function cleanProductInfo(targetKind: string, targetSlug: string): string {
  const cleanSlug = targetSlug.replace(/[^a-zA-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim()
  if (targetKind === "workshop") return `Skylent Workshop ${cleanSlug}`.slice(0, 90)
  return `Skylent ${cleanSlug}`.slice(0, 90)
}

function cleanFirstName(raw: string): string {
  const first = raw.trim().split(/\s+/)[0] || "Learner"
  const cleaned = first.replace(/[^a-zA-Z]/g, "")
  return cleaned.length >= 2 ? cleaned.slice(0, 40) : "Learner"
}

async function initiatePayment(req: AuthenticatedRequest, res: Response, guestMode: boolean) {
  try {
    await hydratePaymentsAdminConfig()
    const parsed = initiateSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid payment request payload", details: parsed.error.issues })
    }

    const consent = readConsent(req.body)
    if (!consent.ok) return res.status(consent.status).json(consent.body)
    const { targetKind, targetSlug, couponCode } = parsed.data
    const user = guestMode ? undefined : req.auth?.user
    const founding = targetKind==="workshop" ? foundingOfferForSlug(targetSlug) : undefined
    const campusPack = targetKind==="workshop" && isCampusPackSlug(targetSlug)
    if(guestMode&&((!founding&&!campusPack&&targetKind!=="batch")||!parsed.data.guestName||!parsed.data.guestEmail))return res.status(400).json({error:"Choose an eligible batch and enter your name, phone and email."})
    if(campusPack&&(!parsed.data.collegeName||parsed.data.collegeName.trim().length<2))return res.status(400).json({error:"Enter your college name."})
    if(!guestMode&&!user)return res.status(401).json({error:"Sign in to continue."})
    const email=(user?.email??parsed.data.guestEmail!).trim().toLowerCase()
    const fullName=user?.displayName||parsed.data.guestName||email
    const firstname=cleanFirstName(fullName)
    const phone = (parsed.data.phone || "").replace(/\D/g, "").slice(-10)
    if (phone.length !== 10) return res.status(400).json({ error: "Enter a valid 10-digit mobile number." })

    const existingGuest=guestMode?await prisma.user.findUnique({where:{email},select:{id:true}}):null
    const offer = await resolvePaymentOffer(parsed.data, user?.id??existingGuest?.id)
    if (!offer) return res.status(409).json({ error: "This offer is not open for purchase." })
    const { tier } = offer
    const coupon = couponCode && targetKind !== "workshop" && targetKind !== "batch"
      ? cachedCoupons.find(c => c.active && c.code.toUpperCase() === couponCode.toUpperCase()
        && (c.applicableSlug === "ALL" || c.applicableSlug === targetSlug))
      : undefined
    if (couponCode && !coupon) return res.status(409).json({ error: "This discount is no longer available." })
    const packCredit = founding?.key === "deployment" && await verifiedCampusPackBuyer(email) ? CAMPUS_PACK_CREDIT_INR : 0
    const finalAmount = Math.max(1, offer.price - (coupon ? computeCouponDiscount(coupon, offer.price) : 0) - packCredit)
    if (packCredit && finalAmount !== BUILDER_SPRINT_NET_AFTER_PACK_INR) {
      return res.status(409).json({ error: "The Career Pack credit could not be applied. Reload checkout and review it before paying." })
    }
    if (parsed.data.amount !== finalAmount) {
      return res.status(409).json({ error: "The order total changed. Reload checkout and review it before paying." })
    }

    if (!cachedGatewaySettings.payuEnabled) return res.status(503).json({ error: "Payment is temporarily unavailable." })
    if(guestMode){await ensureEmailConfigHydrated();if(!isEmailConfigured()||!(await capabilityAvailable("passwordReset")))return res.status(503).json({error:"Guest payment is not available right now. Request a place or sign in."})}
    await ensurePayuConfigHydrated()
    const payu = getPayuConfig()
    if(!payu.key||!payu.salt)return res.status(503).json({error:"Payment configuration is not ready. Contact Skylent before paying."})
    const txnid = `SKL${randomUUID().replaceAll("-", "").slice(0, 20)}`
    const product = offer.batch ? payuBatchFields(offer.batch) : {productinfo:cleanProductInfo(targetKind,targetSlug)}

    const params = buildPayuCheckoutParams(payu, {
      txnid,
      amount: finalAmount,
      ...product,
      firstname,
      email,
      phone,
    })

    await ensureRuntimeTable()
    await prisma.$transaction(async tx => {
      await tx.$executeRaw`
        INSERT INTO "_skylent_runtime_config" ("key", "value", "updatedAt")
        VALUES (${`payu_txn_${txnid}`}, ${JSON.stringify({
          txnid, userId: user?.id??null, email, amount: finalAmount, targetKind, targetSlug, payuMode: payu.mode,
          ...(offer.batch ? {...offer.batch,...product} : {}),
          guest:guestMode, guestName:guestMode?fullName:undefined, collegeName:campusPack?parsed.data.collegeName:undefined, policyVersion:consent.policyVersion,
          tier, offer, status: "initiated", createdAt: new Date().toISOString(),
        })}, NOW())
      `
      await recordPolicyAcceptance(tx, { context: "enrolment", policyVersion: consent.policyVersion, userId: user?.id, reference: txnid })
    })
    const lead: AbandonedCheckoutLead = {
      id: `lead-${txnid}`, txnid, email, firstname, phone, targetSlug, tier,
      amount: finalAmount, status: "INITIATED", updatedAt: new Date().toISOString(),
    }
    cachedAbandonedLeads = [lead, ...cachedAbandonedLeads.filter(l => l.email !== email || l.targetSlug !== targetSlug)].slice(0, 50)
    await saveRuntimeKey("abandoned_checkout_leads", cachedAbandonedLeads).catch(() => undefined)

    res.json({
      actionUrl: payu.actionUrl,
      params,
    })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Payment service is temporarily unavailable" })
    }
    console.error("[PayU Initiate] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Unable to initiate payment right now" })
  }
}
paymentsRouter.post("/payu/initiate", requireAuth, requireCsrf, (req:AuthenticatedRequest,res)=>initiatePayment(req,res,false))
const guestPaymentLimit=rateLimit({windowMs:15*60*1000,max:10,standardHeaders:true,legacyHeaders:false,message:{error:"Too many payment attempts. Try again later."}})
paymentsRouter.post("/payu/guest-initiate",guestPaymentLimit,requireCsrf,(req:AuthenticatedRequest,res)=>initiatePayment(req,res,true))

const storedOrderSchema = paymentTargetSchema.extend({
  txnid: z.string(),
  userId: z.string().uuid().nullable().optional(),
  email: z.string().email(),
  amount: z.number().positive(),
  tier: z.string(),
  status: z.string(),
  offer: orderOffer.optional(),
  fulfilledPath: z.string().optional(),
  guest: z.boolean().optional(),
  guestName:z.string().trim().min(1).max(120).optional(),
  policyVersion:z.string().optional(),
}).passthrough()

paymentsRouter.post("/payu/response", async (req, res) => {
  const parsed = z.record(z.string(), z.string()).safeParse(req.body ?? {})
  if (!parsed.success) return res.status(400).send("Invalid payment response.")
  const body = parsed.data
  const txnid = body.txnid || ""
  if (!/^[a-zA-Z0-9-]{1,64}$/.test(txnid)) return res.status(400).send("Invalid payment reference.")
  const pendingPath = `/checkout?payment=pending&reference=${encodeURIComponent(txnid)}`

  try {
    await ensurePayuConfigHydrated()
    const payu = getPayuConfig()
    if(!payu.key||!payu.salt)return res.status(503).send("Payment verification is temporarily unavailable. Contact support with your payment reference.")
    if (body.key !== payu.key || !verifyPayuResponseHash(body, payu.salt)) {
      return res.status(400).send("Payment response could not be verified.")
    }
    const runtimeKey = `payu_txn_${txnid}`
    const result = await prisma.$transaction(async tx => {
      const [row] = await tx.$queryRaw<Array<{ value: string }>>`
        SELECT "value" FROM "_skylent_runtime_config" WHERE "key" = ${runtimeKey} FOR UPDATE
      `
      const parsedOrder = storedOrderSchema.safeParse(row ? JSON.parse(row.value) : null)
      if (!parsedOrder.success) return { path: pendingPath }
      const order = parsedOrder.data
      if (order.txnid !== txnid || !/^\d+(?:\.\d{1,2})?$/.test(body.amount || "")
        || Number(body.amount) !== order.amount || body.email?.trim().toLowerCase() !== order.email.toLowerCase()) {
        return { path: pendingPath }
      }
      if (order.targetKind==="batch") {
        const batch=order.offer?.batch
        if(!batch || batch.courseSlug!==order.targetSlug || batch.courseId!==order.courseId ||
          batch.batchId!==order.batchId || order.offer?.eventId!==batch.batchId ||
          order.amount!==order.offer.price || order.payuMode!==payu.mode ||
          Object.entries(payuBatchFields(batch)).some(([k,v])=>body[k]!==v))return {path:pendingPath}
      }
      if (order.status === "fulfilled" && order.fulfilledPath) return { path: order.fulfilledPath }
      if (order.status === "success") return { path: pendingPath } // Legacy records may need manual reconciliation.

      if (!payuCaptured(body)) {
        if (order.status === "paid_pending" || !["failure", "failed", "cancel", "cancelled"].includes(body.status)) return { path: pendingPath }
        const query = new URLSearchParams({ kind: order.targetKind, slug: order.targetSlug, tier: order.tier, payment: "cancelled" })
        if (order.targetKind==="batch" && order.batchId && order.courseId) {
          query.set("batchId",order.batchId)
          query.set("courseId",order.courseId)
        }
        return { path: isCampusPackSlug(order.targetSlug) ? `/campus-pack?payment=cancelled` : order.targetKind === "workshop" && !foundingOfferForSlug(order.targetSlug) ? `/events/${order.targetSlug}?payment=cancelled` : `/checkout?${query}` }
      }

      let userId = order.userId || (await tx.user.findUnique({ where: { email: order.email.toLowerCase() }, select: { id: true } }))?.id
      let newGuestEmail:string|undefined
      const offer = order.offer
      const markPending = async () => {
        await tx.$executeRaw`
          UPDATE "_skylent_runtime_config" SET "value" = ${JSON.stringify({
            ...order, status: "paid_pending", bankRefNum: body.bank_ref_num || null,
          })}, "updatedAt" = NOW() WHERE "key" = ${runtimeKey}
        `
        return { path: pendingPath }
      }
      const founding=order.targetKind==="workshop"?foundingOfferForSlug(order.targetSlug):undefined
      const campusPack=order.targetKind==="workshop"&&isCampusPackSlug(order.targetSlug)
      if(!offer||(!userId&&(!order.guest||!order.guestName||(!offer.eventId&&!campusPack))))return markPending()
      const linked=order.targetKind==="batch"
      let path = pendingPath
      if (campusPack) {
        if (order.amount !== CAMPUS_PACK_OFFER.fee || offer.price !== CAMPUS_PACK_OFFER.fee) return markPending()
        if(!userId){
          if(!order.guest||!order.guestName)return markPending()
          const student=await tx.role.upsert({where:{name:RoleName.STUDENT},create:{name:RoleName.STUDENT},update:{}})
          const account=await tx.user.create({data:{email:order.email.toLowerCase(),displayName:order.guestName,passwordHash:null,roles:{create:{roleId:student.id}}},select:{id:true}})
          userId=account.id;newGuestEmail=order.email.toLowerCase()
        }
        path = `/campus-pack?payment=received&reference=${encodeURIComponent(txnid)}`
      } else if (linked) {
        // Revalidate the snapshot inside the serializable fulfillment transaction.
        // A changed fee, reassigned event, closed seat or schedule needs reconciliation.
        const batch=offer.batch!
        const current=await resolveCourseBatch(tx,order.targetSlug,batch.courseId,batch.batchId,userId)
        if (!current || current.price!==order.amount || current.batch.startTime!==batch.startTime ||
            current.batch.endTime!==batch.endTime || current.courses[0]?.id!==offer.courses[0]?.id) return markPending()
      } else if(order.guest&&(!founding||!offer.eventId||offer.price!==founding.fee||order.amount!==founding.fee))return markPending()

      let courseReward: { enrollmentId: string; course: z.infer<typeof orderCourse> } | undefined
      let eventReward: { id: string; slug: string; title: string } | undefined
      if (campusPack) {
        // Receipt path was set after the captured PayU callback.
      } else if (offer.eventId) {
        const event = await tx.event.findUnique({ where: { id: offer.eventId }, select: { id: true, slug: true, courseSlug:true, programSlug:true, eventType:true, title: true, status: true, capacity: true, _count: { select: { registrations: { where: { status: "REGISTERED" } } } } } })
        if (!event || event.status !== "PUBLISHED" || (event.capacity !== null && event._count.registrations >= event.capacity)) {
          return markPending()
        }
        if(linked!==await paidCourseEvent(tx,event))return markPending()
        if(founding&&event.slug!==founding.slug)return markPending()
        if(founding&&founding.key==="deployment"&&(event.capacity===null||event.capacity>20))return markPending()
        if(!userId){
          if(!order.guest||!order.guestName||(!founding&&!linked))return markPending()
          const student=await tx.role.upsert({where:{name:RoleName.STUDENT},create:{name:RoleName.STUDENT},update:{}})
          const account=await tx.user.create({data:{email:order.email.toLowerCase(),displayName:order.guestName,passwordHash:null,roles:{create:{roleId:student.id}}},select:{id:true}})
          userId=account.id;newGuestEmail=order.email.toLowerCase()
        }
        if(founding&&await tx.eventRegistration.findFirst({where:{eventId:event.id,userId,status:"REGISTERED"},select:{id:true}}))return markPending()
        await tx.eventRegistration.upsert({
          where: { eventId_userId: { eventId: event.id, userId } },
          create: { eventId: event.id, userId, status: EventRegistrationStatus.REGISTERED },
          update: { status: EventRegistrationStatus.REGISTERED, cancelledAt: null },
        })
        // Founding offers have their own fixed fee and no legacy ₹99 workshop coin reward.
        if (linked && offer.courses.length) {
          const courseId=offer.courses[0].id
          await tx.userEnrollment.upsert({
            where:{userId_courseId:{userId,courseId}},
            create:{userId,courseId,status:"active"},update:{}
          })
          await tx.userEnrollment.updateMany({where:{userId,courseId,status:"withdrawn"},data:{status:"active"}})
        }
        if (!linked && !foundingOfferForSlug(event.slug)) eventReward = event
        path = order.guest ? `/checkout?payment=received&reference=${encodeURIComponent(txnid)}` : linked && offer.courses.length ? `/learn/${order.targetSlug}?enrolled=true` : `/events/${event.slug}?registered=true`
      } else if (!campusPack) {
        const firstCourse = offer.courses[0]
        if (!firstCourse||!userId) return markPending()
        await tx.userEnrollment.updateMany({
          where: { userId, status: "withdrawn", OR: [
            { courseId: { in: offer.courses.map(course => course.id) } },
            ...(offer.programId ? [{ programId: offer.programId }] : []),
          ] },
          data: { status: "active" },
        })
        if (offer.programId) {
          await tx.userEnrollment.upsert({
            where: { userId_programId: { userId, programId: offer.programId } },
            create: { userId, programId: offer.programId, status: "active" },
            update: {},
          })
        }
        for (const course of offer.courses) {
          const enrollment = await tx.userEnrollment.upsert({
            where: { userId_courseId: { userId, courseId: course.id } },
            create: { userId, courseId: course.id, status: "active" },
            update: {},
          })
          if (!offer.programId) courseReward = { enrollmentId: enrollment.id, course }
        }
        path = `/learn/${firstCourse.slug}?enrolled=true&tier=${offer.tier}`
      }
      await tx.$executeRaw`
        UPDATE "_skylent_runtime_config" SET "value" = ${JSON.stringify({
          ...order, userId, status: "fulfilled", fulfilledPath: path,
          bankRefNum: body.bank_ref_num || null, completedAt: new Date().toISOString(),
        })}, "updatedAt" = NOW() WHERE "key" = ${runtimeKey}
      `
      return { path, userId, courseReward, eventReward, newGuestEmail }
    }, { isolationLevel: "Serializable" })

    if (result.userId && result.courseReward) {
      const { course, enrollmentId } = result.courseReward
      await awardCourseEnrolmentElixir({ userId: result.userId, enrollmentId, slug: course.slug, title: course.title, listedPriceRupees: course.price }).catch(() => undefined)
    }
    if (result.userId && result.eventReward) {
      const event = result.eventReward
      await awardWorkshopRegistrationCashback({ userId: result.userId, eventId: event.id, eventSlug: event.slug, eventTitle: event.title }).catch(() => undefined)
    }
    if(result.newGuestEmail){try{await ensureEmailConfigHydrated();const reset=await createPasswordResetToken(result.newGuestEmail);if(reset&&isEmailConfigured())await sendEmail({to:result.newGuestEmail,...buildPasswordResetEmail("https://skylent.live/reset-password?token="+encodeURIComponent(reset.token))})}catch{console.error("[PayU] Account setup email could not be sent")}}
    if(result.userId){try{await ensureEmailConfigHydrated();if(isEmailConfigured()){const [row]=await prisma.$queryRaw<Array<{value:string}>>`SELECT "value" FROM "_skylent_runtime_config" WHERE "key" = ${runtimeKey} LIMIT 1`;const order=row?JSON.parse(row.value) as {email?:string;amount?:number;offer?:{title?:string};status?:string}:null;if(order?.status==="fulfilled"&&order.email&&order.amount&&order.offer?.title)await sendEmail({to:order.email,...buildPaymentReceiptEmail({title:order.offer.title,amount:order.amount,reference:txnid})})}}catch{console.error("[PayU] Payment receipt email could not be sent")}}
    return res.redirect(303, result.path)
  } catch (error) {
    console.error("[PayU Response] Could not complete order:", error instanceof Error ? error.name : "unknown")
    return res.redirect(303, pendingPath)
  }
})

// 9. Admin pushes 1-Click In-App Update notification to all mobile/web users
const appUpdateSchema = z.object({
  appVersion: z.string().min(1).max(32),
  minSupportedAppVersion: z.string().min(1).max(32).optional(),
  forceUpdate: z.boolean().optional(),
  releaseNotes: z.string().min(1).max(300).optional(),
  announcement: z.string().max(300).optional(),
})

paymentsRouter.post("/admin/app-update", ...adminWriteGuards, async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = appUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid app update payload", details: parsed.error.issues })
    }
    const updatePayload = {
      appVersion: parsed.data.appVersion.trim(),
      minSupportedAppVersion: (parsed.data.minSupportedAppVersion || "1.0.0").trim(),
      forceUpdate: Boolean(parsed.data.forceUpdate),
      releaseNotes:
        parsed.data.releaseNotes?.trim() ||
        `Skylent v${parsed.data.appVersion.trim()} — Faster loading, in-app PayU checkout & latest updates.`,
      announcement: parsed.data.announcement?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    }
    await saveRuntimeKey("app_update_config", updatePayload)
    res.json({ data: updatePayload })
  } catch (error) {
    if (isMissingSchemaError(error) || isDatabaseUnavailableError(error)) {
      return res.status(503).json({ error: "Database temporarily unavailable" })
    }
    console.error("[Admin App Update] Failed:", error instanceof Error ? error.name : "unknown")
    res.status(500).json({ error: "Failed to broadcast in-app update" })
  }
})

/** Read-only launch checks. No credentials or checkout URLs leave the API. */
export async function gatewayReadiness() {
  await Promise.all([hydratePaymentsAdminConfig(),ensurePayuConfigHydrated(),ensureEmailConfigHydrated()])
  const payu = getPayuConfig()
  const checks = {
    configuration: configLoadedFromDb,
    gateway: cachedGatewaySettings.payuEnabled,
    liveMode: payu.mode==="production",
    credentials: Boolean(payu.key && payu.salt),
    email: isEmailConfigured(),
    accountSetup: await capabilityAvailable("passwordReset"),
  }
  return {checks, ready:Object.values(checks).every(Boolean)}
}

// One record per transaction, even after a repeated callback. Gross receipts
// and manually verified net payments may overlap and must never be added.
// Older orders have no environment marker, so their mode cannot be inferred.
export async function livePayuReceipts() {
  try {
    const [result] = await prisma.$queryRaw<Array<{gross:string; orders:number}>>`
      WITH transactions AS MATERIALIZED (
        SELECT "value"::jsonb AS receipt
        FROM "_skylent_runtime_config"
        WHERE starts_with("key", 'payu_txn_')
      )
      SELECT COALESCE(SUM((receipt->>'amount')::numeric), 0)::text AS gross, COUNT(*)::int AS orders
      FROM transactions
      WHERE receipt->>'status' = 'fulfilled'
        AND receipt->>'payuMode' = 'production'
        AND jsonb_typeof(receipt->'amount') = 'number'
    `
    return {gross:Number(result.gross), orders:result.orders}
  } catch {
    // A missing store or unreadable legacy order is not evidence of zero revenue.
    console.error("PayU receipt summary unavailable")
    return null
  }
}
