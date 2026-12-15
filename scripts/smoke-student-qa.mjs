// Enrol one disposable learner in the release gate's freshly migrated database.
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcrypt"

const db = new URL(process.env.DATABASE_URL)
assert.equal(db.host, "127.0.0.1:5432")
assert.equal(db.pathname, "/skylent_qa")
assert.equal(process.env.STUDENT_SMOKE_ORIGIN, "http://127.0.0.1:3099")
const email = `student-${randomUUID()}@skylent.invalid`
const password = randomUUID()
const prisma = new PrismaClient()
try {
  await prisma.user.create({
    data: {
      email, displayName: "QA Student", passwordHash: await bcrypt.hash(password, 12),
      roles: { create: { role: { connectOrCreate: { where: { name: "STUDENT" }, create: { name: "STUDENT" } } } } },
      enrollments: { create: { course: { connect: { slug: "data-analytics" } } } },
    },
  })
} finally {
  await prisma.$disconnect()
}

process.env.STUDENT_SMOKE_EMAIL = email
process.env.STUDENT_SMOKE_PASSWORD = password
await import("./smoke-student.mjs")
