import "dotenv/config"
import { prisma } from "../server/src/lib/prisma.ts"
import { savePayuConfigToDatabase } from "../server/src/lib/payu.ts"
async function main(){
  const key=process.env.PAYU_MERCHANT_KEY?.trim(),salt=process.env.PAYU_MERCHANT_SALT?.trim()
  if(!key||!salt)throw new Error("Set explicit rotated PayU merchant credentials before syncing")
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "_skylent_runtime_config" ("key" TEXT PRIMARY KEY,"value" TEXT NOT NULL,"updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW())`)
  await savePayuConfigToDatabase({key,salt,mode:process.env.PAYU_ENV,mid:process.env.PAYU_MERCHANT_ID})
  console.log("PayU configuration saved. Verify through the authorised merchant test flow; no live gateway probe was attempted.")
}
main().catch(()=>{console.error("PayU configuration could not be saved");process.exitCode=1}).finally(()=>prisma.$disconnect())
