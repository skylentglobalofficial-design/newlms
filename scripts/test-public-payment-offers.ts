import assert from "node:assert/strict"
import { createHash, randomUUID } from "node:crypto"
import { TEST_CONSENT } from "./test-consent-payload.ts"

const api = process.env.API_BASE ?? "http://localhost:3099/api/v1"

async function quote(targetKind: string, targetSlug: string) {
  const query = new URLSearchParams({ targetKind, targetSlug })
  return fetch(`${api}/payments/offer?${query}`)
}

assert.ok(["127.0.0.1", "localhost"].includes(new URL(api).hostname), "Payment fixture requires a local API")

const standalone = await quote("course", "product-management")
assert.equal(standalone.status, 200)
assert.equal((await standalone.json()).data.price, 6999, "Recorded Product Management keeps its standalone fee")
const analytics = await quote("program", "data-analytics-pro")
assert.equal(analytics.status, 200)
const { data } = await analytics.json()
assert.equal(data.price, 11999, "The published Pro programme uses the flagship price rather than the short skill-course fee")
assert.equal(data.title, "Data Analytics")
assert.equal(data.tier, "flagship")
assert.equal((await quote("program", "sql-certificate")).status, 404)
assert.equal((await quote("program", "data-science-ai")).status, 404)
assert.equal((await quote("course", "python-programming")).status, 404)
assert.equal((await quote("workshop", "unpublished-qa-workshop")).status, 404)

const upcoming = await fetch(`${api}/events?upcoming=true`)
assert.equal(upcoming.status, 200)
const schedule = await upcoming.json()
assert.ok(Array.isArray(schedule.data))
assert.ok(!schedule.data.some((event: { slug: string }) => event.slug === "northwind-sql-margin-audit-bootcamp"))
console.log("public payment offers and event schedule ok")

const merchantKey = process.env.PAYU_MERCHANT_KEY
const fixtureSalt = process.env.PAYU_MERCHANT_SALT
assert.equal(process.env.NODE_ENV, "test")
assert.equal(process.env.PAYU_ENV, "test")
assert.equal(merchantKey, "skylent-qa-key")
assert.equal(fixtureSalt, "skylent-qa-local-fixture-only")

const cookies = new Map<string, string>()
async function sessionRequest(path: string, body?: unknown) {
  const headers = new Headers()
  if (body !== undefined) {
    headers.set("Content-Type", "application/json")
    headers.set("X-CSRF-Token", cookies.get("csrf") ?? "")
  }
  headers.set("Cookie", [...cookies].map(([name, value]) => `${name}=${value}`).join("; "))
  const response = await fetch(`${api}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  })
  for (const raw of response.headers.getSetCookie()) {
    const pair = raw.split(";", 1)[0]
    const separator = pair.indexOf("=")
    if (separator > 0) cookies.set(pair.slice(0, separator), pair.slice(separator + 1))
  }
  return response
}

await sessionRequest("/auth/csrf")
const email = `payment-qa-${randomUUID()}@example.com`
const signup = await sessionRequest("/auth/signup", {
  email,
  displayName: "Payment QA Learner",
  password: "skylent-qa-test-password",
  consent: TEST_CONSENT,
})
assert.equal(signup.status, 201, "QA account signup")
const initiation = await sessionRequest("/payments/payu/initiate", {
  targetKind: "program", targetSlug: "data-analytics-pro", amount: data.price,
  phone: "5555550100", consent: TEST_CONSENT,
})
assert.equal(initiation.status, 200, "Save the sandbox order and accepted policy")
const checkout = await initiation.json()
assert.equal(new URL(checkout.actionUrl).hostname, "test.payu.in")
const { key, txnid, amount, productinfo, firstname } = checkout.params
assert.equal(key, merchantKey)
assert.equal(amount, "11999.00")

async function gatewayResponse(status: "failure" | "pending" | "success") {
  // Simulate the sandbox provider's signed return without posting to PayU or charging money.
  const hash = createHash("sha512")
    .update([fixtureSalt, status, ...Array<string>(10).fill(""), email, firstname, productinfo, amount, txnid, key].join("|"))
    .digest("hex")
  return sessionRequest("/payments/payu/response", { status, txnid, amount, productinfo, firstname, email, key, hash })
}

const cancelled = await gatewayResponse("failure")
assert.equal(cancelled.status, 303)
assert.match(cancelled.headers.get("location") ?? "", /payment=cancelled/)
const pending = await gatewayResponse("pending")
assert.equal(pending.status, 303)
assert.match(pending.headers.get("location") ?? "", /payment=pending&reference=SKL/)
assert.equal((await sessionRequest("/lms/programs/data-analytics-pro")).status, 403, "A pending return cannot grant LMS access")
const success = await gatewayResponse("success")
assert.equal(success.status, 303)
assert.match(success.headers.get("location") ?? "", /^\/learn\/data-analytics\?enrolled=true/)
const replay = await gatewayResponse("success")
assert.equal(replay.headers.get("location"), success.headers.get("location"))
assert.equal((await sessionRequest("/lms/programs/data-analytics-pro")).status, 200)
console.log("sandbox response, repeat delivery and learner access ok")

 
// Guest checkout is explicitly restricted to the reserved founding offers. Run only against
// the throwaway QA database and local signed sandbox fixture, never a live merchant.
const database = new URL(process.env.DATABASE_URL ?? "")
assert.ok(["localhost","127.0.0.1"].includes(database.hostname) && database.pathname === "/skylent_qa","Guest fixture requires isolated QA database")
assert.equal(process.env.SKYLENT_APPLIED_SPRINT_CHECKOUT,"1")
assert.equal(process.env.SKYLENT_DEPLOYMENT_CHECKOUT,"1")
assert.equal(process.env.EMAIL_PROVIDER,"console")
const { PrismaClient } = await import("@prisma/client")
const prisma = new PrismaClient()
const guestEmail = "founding-qa-"+randomUUID()+"@example.test"
const reserved = [
  {slug:"founding-applied-work-sprint",fee:499,days:2},
  {slug:"founding-live-business-deployment",fee:4999,days:42},
]
const created:string[]=[]
const anonymous=new Map<string,string>()
async function guestRequest(path:string,body?:unknown){
  const headers=new Headers()
  headers.set("Cookie",[...anonymous].map(([k,v])=>k+"="+v).join("; "))
  if(body!==undefined){headers.set("Content-Type","application/json");headers.set("X-CSRF-Token",anonymous.get("csrf")??"")}
  const response=await fetch(api+path,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body),redirect:"manual"})
  for(const raw of response.headers.getSetCookie()){const pair=raw.split(";",1)[0];const i=pair.indexOf("=");if(i>0)anonymous.set(pair.slice(0,i),pair.slice(i+1))}
  return response
}
try{
  // A historical workshop must not turn the self-paced product into a batch-only sale.
  const { requiresBatch } = await import("../server/src/lib/course-batches.ts")
  await prisma.$transaction(async tx => {
    const course = { slug: "product-management", mode: "Self-paced", authoredInApp: true, price: 6999 }
    const event = await tx.event.create({ data: {
      slug: "qa-past-" + randomUUID(), title: "Past workshop", description: "Local fixture",
      courseSlug: course.slug, eventType: "WORKSHOP", status: "PUBLISHED",
      startTime: new Date(Date.now() - 7200000), endTime: new Date(Date.now() - 3600000),
    } })
    assert.equal(await requiresBatch(tx, course, "checkout"), false)
    assert.equal(await requiresBatch(tx, course), true, "Direct enrolment must still be blocked")
    assert.equal(await requiresBatch(tx, { ...course, mode: "Live online" }, "checkout"), true)
    await tx.event.update({ where: { id: event.id }, data: { status: "DRAFT" } })
    assert.equal(await requiresBatch(tx, course, "checkout"), true, "A draft still blocks standalone checkout")
    await tx.event.delete({ where: { id: event.id } })
  })
  await guestRequest("/auth/csrf")
  const blocked=await guestRequest("/payments/payu/guest-initiate",{targetKind:"program",targetSlug:"data-analytics-pro",amount:11999,guestName:"QA Guest",guestEmail,phone:"5555550100",consent:TEST_CONSENT})
  assert.equal(blocked.status,400,"Guest endpoint must not open other programme checkout")
  for(const offer of reserved){
    assert.equal((await quote("workshop",offer.slug)).status,404,"No public quote until a real batch is published")
    const availability = await fetch(api+"/payments/offer?"+new URLSearchParams({targetKind:"workshop",targetSlug:offer.slug,availability:"1"}))
    assert.equal(availability.status, 200)
    assert.equal(availability.headers.get("x-skylent-checkout"),"enabled")
    assert.deepEqual(await availability.json(), { data: null })
    const start=new Date(Date.now()+86400000)
    const event=await prisma.event.create({data:{slug:offer.slug,title:"QA founding fixture",description:"QA-only agreed scope",status:"PUBLISHED",eventType:"WORKSHOP",hostName:"QA mentor",startTime:start,endTime:new Date(start.getTime()+offer.days*86400000),capacity:20,isOnline:true}})
    created.push(event.id)
    const q=await quote("workshop",offer.slug)
    assert.equal(q.status,200)
    assert.equal((await q.json()).data.price,offer.fee)
    const payload={targetKind:"workshop",targetSlug:offer.slug,amount:offer.fee,guestName:"QA Guest",guestEmail,phone:"5555550100",consent:TEST_CONSENT}
    const underpay=await guestRequest("/payments/payu/guest-initiate",{...payload,amount:99})
    assert.equal(underpay.status,409,"Legacy workshop price cannot purchase a founding sprint")
    const started=await guestRequest("/payments/payu/guest-initiate",payload)
    assert.equal(started.status,200,"Guest proceeds without login")
    const {actionUrl,params}=await started.json()
    assert.equal(actionUrl,"https://test.payu.in/_payment")
    assert.equal(params.amount,offer.fee.toFixed(2))
    if(offer.fee===499)assert.equal(await prisma.user.findUnique({where:{email:guestEmail}}),null,"No account before confirmed payment")
    const callback=async(status:string,alterAmount?:string)=>{
      const paid=alterAmount??params.amount
      const hash=createHash("sha512").update([fixtureSalt,status,...Array<string>(10).fill(""),guestEmail,params.firstname,params.productinfo,paid,params.txnid,params.key].join("|")).digest("hex")
      return guestRequest("/payments/payu/response",{status,txnid:params.txnid,amount:paid,productinfo:params.productinfo,firstname:params.firstname,email:guestEmail,key:params.key,hash})
    }
    const pending=await callback("pending")
    assert.match(pending.headers.get("location")??"",/payment=pending/)
    assert.equal(await prisma.eventRegistration.count({where:{eventId:event.id}}),0)
    const wrongAmount=await callback("success","99.00")
    assert.match(wrongAmount.headers.get("location")??"",/payment=pending/)
    assert.equal(await prisma.eventRegistration.count({where:{eventId:event.id}}),0)
    const success=await callback("success")
    assert.equal(success.status,303)
    assert.match(success.headers.get("location")??"",/payment=received&reference=SKL/)
    const user=await prisma.user.findUniqueOrThrow({where:{email:guestEmail},include:{roles:{include:{role:true}}}})
    assert.equal(user.passwordHash,null,"Guest account must require email-based password setup")
    assert(user.roles.some(r=>r.role.name==="STUDENT"))
    assert.equal(await prisma.eventRegistration.count({where:{eventId:event.id,userId:user.id,status:"REGISTERED"}}),1)
    const repeated=await callback("success")
    assert.equal(repeated.headers.get("location"),success.headers.get("location"))
    assert.equal(await prisma.eventRegistration.count({where:{eventId:event.id,userId:user.id}}),1,"Signed return replay cannot duplicate registration")
    assert.equal((await guestRequest("/auth/me")).status,401,"Payment must never grant a session for an unverified email")
    assert.equal((await guestRequest("/payments/payu/guest-initiate",payload)).status,409,"No repeat purchase of an already registered seat")
  }
  assert.equal(await prisma.user.count({where:{email:guestEmail}}),1,"Second founding payment links existing account")
  console.log("Founding guest checkout, both exact fees, pending/tampered callbacks, email claim and replay: OK (local sandbox fixtures only)")
}finally{
  if(created.length)await prisma.event.deleteMany({where:{id:{in:created}}})
  await prisma.$disconnect()
}
