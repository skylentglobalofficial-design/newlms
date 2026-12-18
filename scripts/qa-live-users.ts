import { randomBytes } from "node:crypto"
import bcrypt from "bcrypt"
import dotenv from "dotenv"
import { Prisma, PrismaClient, RoleName } from "@prisma/client"

// Reserved IDs are ownership markers, never credentials. A matching email or slug alone
// must not let a prior signup become a superadmin or a real tenant become disposable.
const accounts = [
  { id: "dab9b6f9-a554-49ba-88cb-89bedab39e71", email: "qa-live-admin@skylent.test", role: RoleName.ADMIN },
  { id: "98fe1932-ac05-46aa-81e8-61ea8a888258", email: "qa-live-teacher@skylent.test", role: RoleName.FACULTY },
  { id: "f01361c4-c777-4afc-b290-708246bbe931", email: "qa-live-recruiter@skylent.test", role: RoleName.RECRUITER },
  { id: "bbf1f4c2-63ac-44fd-b3d8-fc7198d12314", email: "qa-live-student@skylent.test", role: RoleName.STUDENT },
  { id: "a3aeab91-bd1b-4244-be9b-7e054dc5aa04", email: "qa-live-org@skylent.test", role: RoleName.COLLEGE_ADMIN },
]
const college = { id: "57794316-45be-4b29-a2b7-496844b00c0b", slug: "qa-live-college", name: "QA Live Test College" }
const employer = { id: "69016d84-eeca-44af-bbec-2ff0be8e5340", slug: "qa-live-employer", name: "QA Live Test Employer" }
const ids = accounts.map(a => a.id)
const emails = accounts.map(a => a.email)
const ownedUsers = { OR: accounts.map(({ id, email }) => ({ id, email })) }
class SafetyError extends Error {}

async function checkScope(tx: Prisma.TransactionClient) {
  const users = await tx.user.findMany({
    where: { OR: [{ id: { in: ids } }, { email: { in: emails, mode: "insensitive" } }] },
    select: { id: true, email: true },
  })
  if (users.some(u => !accounts.some(a => a.id === u.id && a.email === u.email))) {
    throw new SafetyError("Reserved user identity collision. No changes made.")
  }
  const campus = await tx.college.findMany({ where: { OR: [{ id: college.id }, { slug: college.slug }] } })
  const companies = await tx.employer.findMany({ where: { OR: [{ id: employer.id }, { slug: employer.slug }] } })
  if (campus.some(c => c.id !== college.id || c.slug !== college.slug) ||
      companies.some(e => e.id !== employer.id || e.slug !== employer.slug)) {
    throw new SafetyError("Reserved tenant identity collision. No changes made.")
  }

  // Protect both sides of foreign keys, including cascading deletes and SET NULL.
  const outside = { notIn: ids }
  const mixed = await tx.collegeMembership.findFirst({ where: { collegeId: college.id, userId: outside } })
    || await tx.employerMembership.findFirst({ where: { employerId: employer.id, userId: outside } })
    || await tx.capabilityConsent.findFirst({ where: { employerId: employer.id, learnerUserId: outside } })
    || await tx.jobApplication.findFirst({ where: { userId: outside, OR: [{ employerId: employer.id }, { job: { employerId: employer.id } }] } })
    || await tx.savedJob.findFirst({ where: { userId: outside, job: { employerId: employer.id } } })
    || await tx.user.findFirst({ where: { id: { in: ids }, OR: [
      { verifiedPayments: { some: {} } }, { identities: { some: {} } },
      { memberships: { some: {} } }, { practiceApprovals: { some: {} } },
      { employerMemberships: { some: { employerId: { not: employer.id } } } },
      { collegeMemberships: { some: { collegeId: { not: college.id } } } },
      { elixirAdjustments: { some: { userId: outside } } },
    ] }, select: { id: true } })
    || await tx.lessonMaterial.findFirst({ where: { uploadedById: { in: ids } }, select: { id: true } })
  if (mixed) throw new SafetyError("QA records have protected or shared links. No changes made.")
}

async function create(tx: Prisma.TransactionClient, hashes: string[]) {
  const course = await tx.course.findUnique({ where: { slug: "data-analytics" }, select: { id: true } })
  if (!course) throw new SafetyError("The data-analytics course must already exist. No changes made.")
  await tx.college.upsert({ where: { id: college.id, slug: college.slug }, create: college, update: {} })
  await tx.employer.upsert({
    where: { id: employer.id, slug: employer.slug },
    create: { ...employer, verificationStatus: "PENDING" }, update: { verificationStatus: "PENDING" },
  })
  for (const [index, { id, email, role }] of accounts.entries()) {
    const credentials = { passwordHash: hashes[index], mustChangePassword: false }
    await tx.user.upsert({
      where: { id, email },
      create: { id, email, displayName: "QA Live " + role, ...credentials },
      update: { ...credentials, sessions: { deleteMany: {} }, passwordResetTokens: { deleteMany: {} } },
    })
    await tx.userRole.deleteMany({ where: { userId: id } })
    await tx.userRole.create({ data: {
      user: { connect: { id } },
      role: { connectOrCreate: { where: { name: role }, create: { name: role } } },
    } })
    if (role === RoleName.FACULTY) {
      const link = { userId: id, courseId: course.id }
      await tx.facultyCourseAssignment.upsert({ where: { userId_courseId: link }, create: link, update: {} })
    }
    if (role === RoleName.STUDENT) {
      const link = { userId: id, courseId: course.id }
      await tx.userEnrollment.upsert({ where: { userId_courseId: link }, create: link, update: { status: "active" } })
    }
    if (role === RoleName.RECRUITER) {
      const link = { userId: id, employerId: employer.id }
      await tx.employerMembership.upsert({ where: { userId_employerId: link }, create: link, update: {} })
    }
    if (role === RoleName.COLLEGE_ADMIN) {
      const link = { userId: id, collegeId: college.id }
      await tx.collegeMembership.upsert({ where: { collegeId_userId: link }, create: link, update: {} })
    }
  }
}

async function main() {
  const [command, flag, ...extra] = process.argv.slice(2)
  if ((command !== "create" && command !== "cleanup") || flag !== "--confirm" || extra.length) {
    throw new SafetyError("Usage: npx tsx scripts/qa-live-users.ts <create|cleanup> --confirm")
  }
  dotenv.config({ quiet: true })
  if (!process.env.DATABASE_URL) throw new SafetyError("Set DATABASE_URL for the intended database.")
  const db = new PrismaClient({ log: [] })
  try {
    const secrets = command === "create" ? accounts.map(() => randomBytes(30).toString("base64url")) : []
    const hashes = await Promise.all(secrets.map(secret => bcrypt.hash(secret, 12)))
    await db.$transaction(async tx => {
      await checkScope(tx)
      if (command === "create") return create(tx, hashes)
      // User-owned enrolments, assignments, sessions and memberships cascade.
      await tx.user.deleteMany({ where: ownedUsers })
      await tx.college.deleteMany({ where: { id: college.id, slug: college.slug } })
      await tx.employer.deleteMany({ where: { id: employer.id, slug: employer.slug } })
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 })
    if (command === "create") {
      accounts.forEach(({ email }, i) => process.stdout.write(email + "\t" + secrets[i] + "\n"))
    } else {
      process.stdout.write("QA Live cleanup complete.\n")
    }
  } finally {
    await db.$disconnect()
  }
}

main().catch(error => {
  // Never echo Prisma errors, connection strings, request data or credentials.
  console.error(error instanceof SafetyError ? error.message : "QA operation failed. Check the database and schema.")
  process.exitCode = 1
})
