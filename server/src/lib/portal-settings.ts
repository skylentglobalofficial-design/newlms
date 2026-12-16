import { prisma } from "./prisma.js"
import { CONTACT, FOUNDER_WHATSAPP } from "./portal-info.js"
import { FOUNDING_OFFERS, type FoundingOffer } from "./founding-offers.js"

export function flagAllowed(name: string, env: NodeJS.ProcessEnv = process.env) {
  return /^(1|true)$/i.test(env[name]?.trim() ?? "true")
}
export async function settings() {
  const row = await prisma.portalSettings.findUnique({ where: { id: "site" } })
  const {
    workshop = true,
    sprint = true,
    announcement = "",
    collegeAnnouncement = "",
    whatsappLabel = "WhatsApp enquiry",
    partners = [],
  } = row ?? {}
  return {
    announcement,
    collegeAnnouncement,
    whatsappLabel,
    partners,
    contact: CONTACT,
    whatsapp: FOUNDER_WHATSAPP,
    workshop: workshop && flagAllowed(FOUNDING_OFFERS[0].flag),
    sprint: sprint && flagAllowed(FOUNDING_OFFERS[1].flag),
  }
}
export async function listedOffer(offer: FoundingOffer) {
  const [config, row] = await Promise.all([
    settings(),
    prisma.publicProgramme.findUnique({
      where: { tuition_slot: offer.key === "applied" ? "workshop" : "builder" },
    }),
  ])
  const enabled = !!(
    row &&
    row.checkout_enabled &&
    row.status === "published" &&
    row.checkout_slug === offer.slug &&
    (offer.key === "applied" ? config.workshop : config.sprint)
  )
  return { enabled, fee: row?.price_inr ?? row?.fee_inr ?? offer.fee, programme: row }
}
