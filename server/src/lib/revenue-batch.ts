import { prisma } from "./prisma.js"
import {
  WORKSHOP_BATCH_DATE,
  WORKSHOP_SEAT_LIMIT,
} from "./revenue-offers.js"

const WORKSHOP_EVENT_SLUG = "founding-applied-work-sprint"

/** Reopen the approved January workshop batch without rewriting unrelated catalogue rows. */
export async function ensureRevenueCheckout(): Promise<void> {
  await prisma.publicProgramme.updateMany({
    where: { slug: "weekend-workshop" },
    data: { next_batch_date: WORKSHOP_BATCH_DATE, seat_limit: WORKSHOP_SEAT_LIMIT },
  })
  const startTime = new Date("2027-01-03T04:30:00.000Z")
  const endTime = new Date("2027-01-04T11:30:00.000Z")
  await prisma.event.upsert({
    where: { slug: WORKSHOP_EVENT_SLUG },
    create: {
      slug: WORKSHOP_EVENT_SLUG,
      title: "2-Day Live Weekend Workshop",
      description: "Live online workshop on Saturday and Sunday, 3–4 January 2027. Fifteen seats.",
      eventType: "WORKSHOP",
      status: "PUBLISHED",
      hostName: "Tarini Prasad Tripathy",
      startTime,
      endTime,
      timezone: "Asia/Kolkata",
      capacity: WORKSHOP_SEAT_LIMIT,
      isOnline: true,
    },
    update: {
      title: "2-Day Live Weekend Workshop",
      description: "Live online workshop on Saturday and Sunday, 3–4 January 2027. Fifteen seats.",
      eventType: "WORKSHOP",
      status: "PUBLISHED",
      hostName: "Tarini Prasad Tripathy",
      startTime,
      endTime,
      timezone: "Asia/Kolkata",
      capacity: WORKSHOP_SEAT_LIMIT,
      isOnline: true,
    },
  })
}
