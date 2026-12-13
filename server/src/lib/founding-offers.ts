/** Reserved, founder-approved founding pilot offers. No automatic publication or payment. */
export const FOUNDING_OFFERS = [
  { key: "applied", slug: "founding-applied-work-sprint", title: "Applied Work Sprint", fee: 499, duration: "2 days", flag: "SKYLENT_APPLIED_SPRINT_CHECKOUT", description: "Guided problem solving, a practical task and reviewed work." },
  { key: "deployment", slug: "founding-live-business-deployment", title: "Live Business Deployment", fee: 4999, duration: "6 weeks", flag: "SKYLENT_DEPLOYMENT_CHECKOUT", description: "Supervised team delivery against an agreed business brief." },
] as const
export type FoundingOffer = (typeof FOUNDING_OFFERS)[number]
export function foundingOfferForSlug(slug: string): FoundingOffer | undefined {
  return FOUNDING_OFFERS.find(offer => offer.slug === slug)
}
export function foundingOfferForKey(key: string | null): FoundingOffer {
  return FOUNDING_OFFERS.find(offer => offer.key === key) ?? FOUNDING_OFFERS[0]
}
/** Publication and explicit operator approval are separate requirements. No fabricated batch. */
export function foundingCheckoutReady(offer: FoundingOffer, event: {
  status: string; startTime: Date | string; endTime: Date | string; hostName: string | null;
  capacity: number | null; description: string; isOnline: boolean; location: string | null;
  _count: { registrations: number };
}, env: Record<string,string | undefined>, now = new Date()): boolean {
  return env[offer.flag] === "1" && event.status === "PUBLISHED"
    && new Date(event.startTime).getTime() > now.getTime()
    && new Date(event.endTime).getTime() > new Date(event.startTime).getTime()
    && Boolean(event.hostName?.trim()) && Boolean(event.description.trim())
    && event.capacity !== null && event.capacity > event._count.registrations
    && (event.isOnline || Boolean(event.location?.trim()))
}
