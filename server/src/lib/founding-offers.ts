/** Reserved, founder-approved founding pilot offers. No automatic publication or payment. */
export const FOUNDING_OFFERS = [
  { key: "applied", slug: "founding-applied-work-sprint", title: "2-Day Live Weekend Workshop", fee: 499, duration: "2 days", flag: "SKYLENT_APPLIED_SPRINT_CHECKOUT", description: "Guided problem solving, a practical task and reviewed work." },
  { key: "deployment", slug: "founding-live-business-deployment", title: "6-Week Live Builder Sprint", fee: 4999, duration: "6 weeks", flag: "SKYLENT_DEPLOYMENT_CHECKOUT", description: "Supervised team delivery against an agreed business brief." },
] as const
export type FoundingOffer = Omit<(typeof FOUNDING_OFFERS)[number],"fee"|"title">&{fee:number;title:string}
export function foundingOfferForSlug(slug: string): FoundingOffer | undefined {
  return FOUNDING_OFFERS.find(offer => offer.slug === slug)
}
export function foundingOfferForKey(key: string | null): FoundingOffer {
  return FOUNDING_OFFERS.find(offer => offer.key === key) ?? FOUNDING_OFFERS[0]
}
/** Publication and explicit operator approval are separate requirements. No fabricated batch. */
export function foundingBatchReady(offer: FoundingOffer, event: {
  status: string; startTime: Date | string; endTime: Date | string; hostName: string | null;
  capacity: number | null; description: string; isOnline: boolean; location: string | null;
  _count: { registrations: number };
}, now = new Date()): boolean {
  return event.status === "PUBLISHED"
    && new Date(event.startTime).getTime() > now.getTime()
    && new Date(event.endTime).getTime() > new Date(event.startTime).getTime()
    && Boolean(event.hostName?.trim()) && Boolean(event.description.trim())
    && event.capacity !== null && event.capacity > event._count.registrations
    && event.isOnline
    && (offer.key!=="deployment" || event.capacity<=20)
}

/** Single price policy for public offer, details and checkout. Admin override remains authoritative. */
export function learningOfferPrice(pro:boolean,override?:{flagshipPrice:number;certPrice:number}){
 const tier=pro?"flagship" as const:"certificate" as const
 const configured=pro?override?.flagshipPrice:override?.certPrice
 return {tier,price:typeof configured==="number"&&Number.isSafeInteger(configured)&&configured>0?configured:pro?11999:1499}
}

export function foundingCheckoutReady(offer: FoundingOffer, event: Parameters<typeof foundingBatchReady>[1],
  env: Record<string,string | undefined>, now = new Date()) {
  return /^(1|true)$/i.test(env[offer.flag]?.trim()??"true") && foundingBatchReady(offer,event,now)
}
