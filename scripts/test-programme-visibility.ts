// Real routes and validation with an in-memory CMS row. No database or account required.
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { once } from "node:events"
import express from "express"
import { initialProgrammes } from "./fixtures/homepage/programmes"

process.env.DATABASE_URL = "postgresql://127.0.0.1:1/unused"
const { prisma } = await import("../server/src/lib/prisma")
const { programmeAdmin, publicProgrammes } = await import("../server/src/routes/public-programmes")
const slug = "product-management"
let row = { ...initialProgrammes()[1], slug, id:randomUUID() }
let role = "ADMIN"
const audit: string[] = []
const builder = {
  ...row, id:randomUUID(), title:"Product Management", desc:row.short_summary, updatedAt:new Date(),
  curriculum:[{title:"Product discovery",nodes:[{title:"Write a research note",nodeType:"NOTES"}]}],
  price:6999, duration:"5 modules", outcomes:row.key_outcomes, mode:"Self-paced",
}
prisma.$queryRaw = (async () => [{table_name:"Course", column_name:"publicationStatus"}]) as typeof prisma.$queryRaw
Object.assign(prisma.session, {findUnique:async () => ({
  expiresAt:new Date(Date.now()+60000), user:{id:"local",roles:[{role:{name:role}}]},
})})
Object.assign(prisma.course, {findMany:async () => [builder]})
Object.assign(prisma.adminAuditLog, {create:async ({data}:{data:{action:string}}) => audit.push(data.action)})
Object.assign(prisma.publicProgramme, {
  findMany:async () => [row],
  findUnique:async () => row,
  update:async ({where,data}:{where:unknown;data:{status:"draft"|"published";revision:{increment:number}}}) => {
    assert.deepEqual(where,{id:row.id,revision:row.revision})
    assert.deepEqual(data,{status:data.status,revision:{increment:1}})
    row = {...row,status:data.status,revision:row.revision+1}
    return row
  },
})

const app = express()
app.use(express.json())
app.use("/admin", programmeAdmin)
app.use("/public", publicProgrammes)
const server = app.listen(0,"127.0.0.1")
try {
  await once(server,"listening")
  const address = server.address()
  assert(address && typeof address !== "string")
  const base = "http://127.0.0.1:" + address.port
  const csrf = randomUUID()
  const change = (status:string, fields:object={}, token=csrf) => fetch(base+"/admin/"+row.id+"/status",{
    method:"PATCH",
    headers:{"Content-Type":"application/json",Cookie:"sid=local; csrf="+csrf,"X-CSRF-Token":token},
    body:JSON.stringify({status,revision:row.revision,...fields}),
  })
  const visible = async (live:boolean) => {
    const direct = await fetch(base+"/public/"+slug)
    assert.equal(direct.status,live?200:404)
    for(const query of ["","?resolve="+slug]) {
      const {data,fallback} = await (await fetch(base+"/public"+query)).json()
      assert.deepEqual(data.map((item:{id:string})=>item.id),live?[row.id]:[])
      assert(!fallback, "A CMS slug must never fall through to an alias or Builder course")
    }
  }
  await visible(true)
  role = "PLATFORM_ADMIN"
  assert.equal((await change("draft")).status,403)
  role = "ADMIN"
  assert.equal((await change("draft",{},"")).status,403)
  assert.equal((await change("draft",{fee_inr:1})).status,400)
  assert.equal((await change("draft")).status,200)
  await visible(false)
  assert.equal((await change("published",{revision:1})).status,409)
  const valid = row
  row = {...row,title:"xyz"}
  assert.equal((await change("published")).status,400)
  await visible(false)
  row = valid
  assert.equal((await change("published")).status,200)
  await visible(true)
  assert.deepEqual(audit,["programme.status","programme.status"])
  console.log("CMS visibility, slug precedence, publish guard, revisions and audit passed")
} finally {
  server.close()
  await prisma.$disconnect()
}
