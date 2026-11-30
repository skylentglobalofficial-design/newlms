-- AlterTable
ALTER TABLE "CollegeMembership" ADD COLUMN     "participantOnly" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CampusCohort" (
    "id" UUID NOT NULL,
    "collegeId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "facultyId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampusCohort_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampusWork" (
    "id" UUID NOT NULL,
    "collegeId" UUID NOT NULL,
    "cohortId" UUID NOT NULL,
    "studentId" UUID NOT NULL,

    CONSTRAINT "CampusWork_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampusAttempt" (
    "id" UUID NOT NULL,
    "workId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "sql" TEXT NOT NULL,
    "reasoning" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accuracy" INTEGER,
    "interpretation" INTEGER,
    "feedback" TEXT,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "CampusAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CampusCohort_collegeId_name_key" ON "CampusCohort"("collegeId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "CampusCohort_collegeId_id_key" ON "CampusCohort"("collegeId", "id");

-- CreateIndex
CREATE INDEX "CampusWork_studentId_idx" ON "CampusWork"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "CampusWork_cohortId_studentId_key" ON "CampusWork"("cohortId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "CampusAttempt_workId_number_key" ON "CampusAttempt"("workId", "number");

-- AddForeignKey
ALTER TABLE "CampusCohort" ADD CONSTRAINT "CampusCohort_collegeId_facultyId_fkey" FOREIGN KEY ("collegeId", "facultyId") REFERENCES "CollegeMembership"("collegeId", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusWork" ADD CONSTRAINT "CampusWork_collegeId_cohortId_fkey" FOREIGN KEY ("collegeId", "cohortId") REFERENCES "CampusCohort"("collegeId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusWork" ADD CONSTRAINT "CampusWork_collegeId_studentId_fkey" FOREIGN KEY ("collegeId", "studentId") REFERENCES "CollegeMembership"("collegeId", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusAttempt" ADD CONSTRAINT "CampusAttempt_workId_fkey" FOREIGN KEY ("workId") REFERENCES "CampusWork"("id") ON DELETE CASCADE ON UPDATE CASCADE;
