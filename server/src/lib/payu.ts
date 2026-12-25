import crypto from "node:crypto"
import { prisma } from "./prisma.js"

export interface PayuConfig {
  key: string
  salt: string
  env: "production" | "test"
  mode: "production" | "test"
  actionUrl: string
  responseUrl: string
  mid: string
}

let dbPayuHydrationPromise: Promise<void> | null = null
let dbPayuHydratedAt = 0
export function getPayuConfig(): PayuConfig {
  const key = process.env.PAYU_MERCHANT_KEY?.trim() ?? ""
  const salt = process.env.PAYU_MERCHANT_SALT?.trim() ?? ""
  const env = process.env.PAYU_ENV?.trim() === "test" ? "test" : "production"
  const actionUrl = env === "test" ? "https://test.payu.in/_payment" : "https://secure.payu.in/_payment"
  const origin = process.env.PUBLIC_ORIGIN?.trim() || process.env.FRONTEND_URL?.trim() || "https://skylent.live"
  const responseUrl = origin.replace(/\/+$/, "") + "/api/v1/payments/payu/response"
  const mid = process.env.PAYU_MERCHANT_ID?.trim() ?? ""
  return { key: key && salt ? key : "", salt: key && salt ? salt : "", env, mode: env, actionUrl, responseUrl, mid }
}

type PayuHashFields = {
  key: string
  txnid: string
  amount: string
  productinfo: string
  firstname: string
  email: string
  udf1?: string
  udf2?: string
  udf3?: string
  udf4?: string
  udf5?: string
}

export function generatePayuHash(params: PayuHashFields & { salt: string }): string {
  const {
    key,
    txnid,
    amount,
    productinfo,
    firstname,
    email,
    udf1 = "",
    udf2 = "",
    udf3 = "",
    udf4 = "",
    udf5 = "",
    salt,
  } = params
  // Official PayU SHA-512 formula:
  // sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT)
  const hashString = `${key}|${txnid}|${amount}|${productinfo}|${firstname}|${email}|${udf1}|${udf2}|${udf3}|${udf4}|${udf5}||||||${salt}`
  return crypto.createHash("sha512").update(hashString, "utf8").digest("hex")
}

/** Materialize the exact form fields once, then sign those strings. Salt stays server-side. */
export function buildPayuCheckoutParams(
  config: Pick<PayuConfig, "key" | "salt" | "responseUrl">,
  fields: Omit<PayuHashFields, "key" | "amount"> & { amount: number; phone: string },
) {
  const params = {
    key: config.key,
    txnid: fields.txnid,
    amount: fields.amount.toFixed(2),
    productinfo: fields.productinfo.trim(),
    firstname: fields.firstname.trim(),
    email: fields.email,
    udf1: fields.udf1 ?? "",
    udf2: fields.udf2 ?? "",
    udf3: fields.udf3 ?? "",
    udf4: fields.udf4 ?? "",
    udf5: fields.udf5 ?? "",
    phone: fields.phone,
    surl: config.responseUrl,
    furl: config.responseUrl,
  }
  return { ...params, hash: generatePayuHash({ ...params, salt: config.salt }) }
}

/** Explicit environment credentials take priority; otherwise load a complete admin-saved pair.
 * Never guess a salt, probe a live payment endpoint, or silently mix credential sources. */
export async function ensurePayuConfigHydrated(): Promise<void> {
  if(getPayuConfig().key||process.env.NODE_ENV==="test")return
  // An explicitly incomplete environment configuration is an operator error, not permission to use another account.
  if(process.env.PAYU_MERCHANT_KEY?.trim()||process.env.PAYU_MERCHANT_SALT?.trim())return
  const now=Date.now()
  if(now-dbPayuHydratedAt<15000&&dbPayuHydrationPromise){await dbPayuHydrationPromise;return}
  dbPayuHydratedAt=now
  dbPayuHydrationPromise=(async()=>{
    try{
      const rows=await prisma.$queryRaw<Array<{value:string}>>`SELECT "value" FROM "_skylent_runtime_config" WHERE "key" = 'payu_config' LIMIT 1`
      const value=rows[0]?.value
      if(!value)return
      const config=JSON.parse(value) as {key?:string;salt?:string;env?:string;mid?:string}
      if(typeof config.key!=="string"||typeof config.salt!=="string"||!config.key.trim()||!config.salt.trim())return
      process.env.PAYU_MERCHANT_KEY=config.key.trim()
      process.env.PAYU_MERCHANT_SALT=config.salt.trim()
      process.env.PAYU_ENV=config.env==="test"?"test":"production"
      if(config.mid)process.env.PAYU_MERCHANT_ID=config.mid
    }catch{/* No credentials means payment stays unavailable. */}
  })()
  await dbPayuHydrationPromise
}

export function verifyPayuResponseHash(params: Record<string, string>, salt: string): boolean {
  const {
    status = "",
    txnid = "",
    amount = "",
    productinfo = "",
    firstname = "",
    email = "",
    udf1 = "",
    udf2 = "",
    udf3 = "",
    udf4 = "",
    udf5 = "",
    key = "",
    hash = "",
    additionalCharges,
    additional_charges,
  } = params

  if (!/^[a-f0-9]{128}$/i.test(hash) || !salt) return false
  const responseFields = `${salt}|${status}||||||${udf5}|${udf4}|${udf3}|${udf2}|${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${key}`
  // PayU documents additional_charges; retain the existing camelCase callback spelling.
  if (additionalCharges !== undefined && additional_charges !== undefined && additionalCharges !== additional_charges) return false
  const charges = additional_charges ?? additionalCharges
  const hashSequence = charges ? `${charges}|${responseFields}` : responseFields
  const expected = crypto.createHash("sha512").update(hashSequence, "utf8").digest()
  return crypto.timingSafeEqual(expected, Buffer.from(hash, "hex"))
}

export async function savePayuConfigToDatabase(config:{key:string;salt:string;mid?:string;mode?:string}):Promise<void>{
  const key=config.key.trim(),salt=config.salt.trim(),env=config.mode==="test"?"test":"production",mid=config.mid?.trim()??""
  if(!key||!salt)throw new Error("Both PayU key and salt are required")
  await prisma.$executeRaw`INSERT INTO "_skylent_runtime_config" ("key","value","updatedAt") VALUES ('payu_config', ${JSON.stringify({key,salt,env,mid})},NOW()) ON CONFLICT ("key") DO UPDATE SET "value"=EXCLUDED."value","updatedAt"=NOW()`
  process.env.PAYU_MERCHANT_KEY=key
  process.env.PAYU_MERCHANT_SALT=salt
  process.env.PAYU_ENV=env
  process.env.PAYU_MERCHANT_ID=mid
}
