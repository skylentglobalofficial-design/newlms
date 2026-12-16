-- AlterTable
ALTER TABLE "CurriculumNode" ADD COLUMN     "dueAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "AssignmentProgress" ADD COLUMN     "decision" TEXT;

-- AlterTable
ALTER TABLE "SkylentCertificate" ADD COLUMN     "cohortCode" TEXT,
ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "institution" TEXT;

-- AlterTable
ALTER TABLE "SkylentEnquiry" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedProgrammeId" UUID,
ADD COLUMN     "institutionName" TEXT,
ADD COLUMN     "proposedTitle" TEXT,
ADD COLUMN     "workspaceId" UUID,
ADD COLUMN     "workspaceType" TEXT;

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "cohortId" UUID;

-- AlterTable
ALTER TABLE "programmes" ADD COLUMN     "checkout_enabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "courseId" UUID,
ADD COLUMN     "interview_slots" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "offering" TEXT NOT NULL DEFAULT 'workshop',
ADD COLUMN     "outcomes_working" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "portal" TEXT NOT NULL DEFAULT 'individuals',
ADD COLUMN     "schedule_label" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "PortalSettings" (
    "id" TEXT NOT NULL DEFAULT 'site',
    "announcement" TEXT NOT NULL DEFAULT '',
    "collegeAnnouncement" TEXT NOT NULL DEFAULT '',
    "whatsappLabel" TEXT NOT NULL DEFAULT 'WhatsApp enquiry',
    "workshop" BOOLEAN NOT NULL DEFAULT true,
    "sprint" BOOLEAN NOT NULL DEFAULT true,
    "partners" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortalSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeachingCohort" (
    "id" UUID NOT NULL,
    "scope" TEXT NOT NULL,
    "workspaceId" UUID,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "invite" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "programmeId" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "mentorId" UUID,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeachingCohort_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CohortSeat" (
    "cohortId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "department" TEXT NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CohortSeat_pkey" PRIMARY KEY ("cohortId","userId")
);

-- CreateTable
CREATE TABLE "MockBooking" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "programmeId" UUID NOT NULL,
    "requested" TIMESTAMP(3) NOT NULL,
    "link" TEXT,
    "status" TEXT NOT NULL DEFAULT 'requested',

    CONSTRAINT "MockBooking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TeachingCohort_code_key" ON "TeachingCohort"("code");

-- CreateIndex
CREATE UNIQUE INDEX "TeachingCohort_invite_key" ON "TeachingCohort"("invite");

-- CreateIndex
CREATE INDEX "TeachingCohort_scope_workspaceId_archived_idx" ON "TeachingCohort"("scope", "workspaceId", "archived");

-- CreateIndex
CREATE INDEX "TeachingCohort_mentorId_archived_idx" ON "TeachingCohort"("mentorId", "archived");

-- CreateIndex
CREATE INDEX "CohortSeat_userId_idx" ON "CohortSeat"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "MockBooking_userId_requested_key" ON "MockBooking"("userId", "requested");

-- CreateIndex
CREATE INDEX "Event_cohortId_startTime_idx" ON "Event"("cohortId", "startTime");

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "TeachingCohort"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programmes" ADD CONSTRAINT "programmes_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachingCohort" ADD CONSTRAINT "TeachingCohort_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachingCohort" ADD CONSTRAINT "TeachingCohort_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeachingCohort" ADD CONSTRAINT "TeachingCohort_mentorId_fkey" FOREIGN KEY ("mentorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CohortSeat" ADD CONSTRAINT "CohortSeat_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "TeachingCohort"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CohortSeat" ADD CONSTRAINT "CohortSeat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CohortSeat" ADD CONSTRAINT "CohortSeat_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "UserEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockBooking" ADD CONSTRAINT "MockBooking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockBooking" ADD CONSTRAINT "MockBooking_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Keep the original fee and tuition constraints for backwards compatibility.
ALTER TABLE programmes
  ADD COLUMN "price_inr" INTEGER CHECK ("price_inr" BETWEEN 0 AND 1000000),
  ADD CHECK (portal IN ('individuals','colleges','both')),
  ADD CHECK (offering IN ('workshop','sprint','career_track','campus_bootcamp')),
  ADD CHECK (interview_slots BETWEEN 0 AND 12);
ALTER TABLE "TeachingCohort" ADD CHECK (capacity BETWEEN 1 AND 5000);
ALTER TABLE "AssignmentProgress" ADD CHECK (decision IN ('approved','changes'));
CREATE INDEX "SkylentEnquiry_workspaceType_workspaceId_idx" ON "SkylentEnquiry" ("workspaceType","workspaceId");
CREATE INDEX "SkylentCertificate_cohortCode_idx" ON "SkylentCertificate" ("cohortCode");
INSERT INTO "PortalSettings" (id,"updatedAt") VALUES ('site',NOW()) ON CONFLICT DO NOTHING;
ALTER TABLE "PortalSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeachingCohort" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CohortSeat" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MockBooking" ENABLE ROW LEVEL SECURITY;
