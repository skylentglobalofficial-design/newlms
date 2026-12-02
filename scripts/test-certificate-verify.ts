/**
 * GET /certificates/verify/:code — status codes for each outcome, with the database stubbed.
 * No database is contacted: the lookup is replaced before any request is made, and DATABASE_URL
 * is set to an unusable local address first so nothing could connect even by mistake.
 */
process.env.DATABASE_URL = "postgresql://unused:unused@127.0.0.1:1/unused"
process.env.DIRECT_URL = process.env.DATABASE_URL

import type { AddressInfo } from "node:net"
import express from "express"

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

async function main() {
  const { prisma } = await import("../server/src/lib/prisma.ts")
  const { skylentCertificatesRouter } = await import("../server/src/routes/skylent/certificates.ts")
  const { clearSchemaCapabilityCache } = await import("../server/src/lib/schema-capabilities.ts")

  type Lookup = (args: { where: { code: string } }) => Promise<unknown>
  let lookup: Lookup = async () => null
  // The certificate row lookup is stubbed. The capability probe is stubbed only for the
  // lookup cases below; the unreachable-database case calls the real query.
  ;(prisma.skylentCertificate as unknown as { findUnique: Lookup }).findUnique = (args) => lookup(args)

  const originalQueryRaw = prisma.$queryRaw.bind(prisma)
  let capabilityQuery: "present" | "missing-table" | "real" = "present"
  ;(prisma as unknown as { $queryRaw: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown> }).$queryRaw =
    (strings, ...values) => {
      if (capabilityQuery === "real") return originalQueryRaw(strings, ...values)
      if (capabilityQuery === "missing-table") return Promise.resolve([{ table_name: "User", column_name: "id" }])
      return Promise.resolve([{ table_name: "SkylentCertificate", column_name: "id" }])
    }

  const app = express()
  app.use("/certificates", skylentCertificatesRouter)
  const server = app.listen(0, "127.0.0.1")
  await new Promise<void>((resolve) => server.once("listening", resolve))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/certificates/verify`
  const get = async (code: string) => {
    const response = await fetch(`${base}/${code}`)
    return { status: response.status, type: response.headers.get("content-type") ?? "", body: (await response.json()) as Record<string, unknown> }
  }

  try {
    console.log("1. A malformed ID is refused before any lookup")
    let called = false
    lookup = async () => {
      called = true
      return null
    }
    const malformed = await get("bad")
    assert(malformed.status === 400 && !called, `malformed should be 400 without a lookup, got ${malformed.status}`)

    console.log("2. An unknown certificate is 404 valid:false")
    clearSchemaCapabilityCache()
    capabilityQuery = "present"
    const unknown = await get("SKL-2026-DA-000000")
    assert(unknown.status === 404 && (unknown.body.data as { valid?: boolean })?.valid === false, `unknown should be 404, got ${unknown.status}`)

    for (const code of ["SKL-2026-DA-EXEMPLAR", "SKL-2026-DA-00142"]) {
      const result = await get(code)
      assert(result.status === 404, "Unissued teaching examples must not verify")
    }

    console.log("3. A revoked certificate is reported the same way as an unknown one")
    lookup = async () => ({ code: "SKL-2026-DA-AAAAAA", revoked: true, learnerName: "A", courseTitle: "B", issuedAt: new Date() })
    const revoked = await get("SKL-2026-DA-AAAAAA")
    assert(revoked.status === 404, `revoked should be 404, got ${revoked.status}`)

    console.log("4. A valid certificate is 200 valid:true and is looked up in upper case")
    let seen = ""
    lookup = async (args) => {
      seen = args.where.code
      return { userId: "certificate-holder", code: args.where.code, revoked: false, learnerName: "Test Learner", courseTitle: "Data Analytics", issuedAt: new Date("2026-10-01T00:00:00Z") }
    }
    const valid = await get("skl-2026-da-bbbbbb")
    assert(valid.status === 200 && (valid.body.data as { valid?: boolean })?.valid === true, `valid should be 200, got ${valid.status}`)
    assert(!("proofOfWork" in (valid.body.data as object)), "A completion certificate must not publish private projects or imply assessed skills")
    assert(!("evidenceSummary" in (valid.body.data as object)), "A completion certificate has no assessment summary")
    assert(seen === "SKL-2026-DA-BBBBBB", "the code should be normalised to upper case")

    console.log("5. A failed lookup is 503 JSON, never 404 and never an unhandled 500")
    lookup = async () => {
      throw new Error('The table "public.SkylentCertificate" does not exist in the current database.')
    }
    const down = await get("SKL-2026-DA-CCCCCC")
    assert(down.status === 503, `a failed lookup should be 503, got ${down.status}`)
    assert(down.type.includes("application/json") && down.body.code === "unavailable", "a failed lookup should answer JSON with code unavailable")
    assert(!JSON.stringify(down.body).includes("SkylentCertificate"), "the database error must not be sent to the client")

    console.log("6. A missing certificate table is 503 and is not reported as an invalid certificate")
    clearSchemaCapabilityCache()
    capabilityQuery = "missing-table"
    let missingLookup = false
    lookup = async () => {
      missingLookup = true
      return null
    }
    const missingTable = await get("SKL-2026-DA-DDDDDD")
    assert(missingTable.status === 503 && missingTable.body.code === "unavailable", `missing table should be 503, got ${missingTable.status}`)
    assert(missingTable.body.data === undefined, "a missing table must not be returned as an invalid certificate")
    assert(!missingLookup, "the certificate lookup must not run when the table is absent")

    console.log("7. An unreachable database probe is 503 JSON and leaks nothing")
    clearSchemaCapabilityCache()
    capabilityQuery = "real"
    let probeLookup = false
    lookup = async () => {
      probeLookup = true
      return null
    }
    const unreachable = await get("SKL-2026-DA-EEEEEE")
    const leaked = JSON.stringify(unreachable.body)
    assert(unreachable.status === 503 && unreachable.type.includes("application/json") && unreachable.body.code === "unavailable", `unreachable probe should be 503 JSON, got ${unreachable.status}`)
    assert(unreachable.body.data === undefined && !probeLookup, "a failed probe must not be treated as an invalid certificate")
    assert(!/127\.0\.0\.1|unused|password|SkylentCertificate|Can't reach|prisma/i.test(leaked), "the probe error must not be sent to the client")

    console.log("Certificate verification checks passed")
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await prisma.$disconnect().catch(() => {})
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
