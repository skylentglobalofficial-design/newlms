-- Workplace simulation receipts. Public proof-of-work lives beside private telemetry.
-- Telemetry columns stay in this table and must never be selected by the public receipt API.
CREATE TABLE "WorkplaceSimulationReceipt" (
  "id" UUID PRIMARY KEY,
  "receiptId" TEXT NOT NULL UNIQUE,
  "learnerName" TEXT NOT NULL,
  "track" TEXT NOT NULL,
  "challenge" TEXT NOT NULL,
  "outputSummary" TEXT NOT NULL,
  "bugsCaught" INTEGER NOT NULL CHECK ("bugsCaught" >= 0 AND "bugsCaught" <= 3),
  "decisionNote" TEXT NOT NULL,
  "partASql" TEXT NOT NULL,
  "partBSql" TEXT NOT NULL,
  "timeTakenSec" INTEGER NOT NULL CHECK ("timeTakenSec" >= 0),
  "attempts" INTEGER NOT NULL CHECK ("attempts" >= 1),
  "completedAt" TIMESTAMPTZ NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX "WorkplaceSimulationReceipt_completedAt_idx"
  ON "WorkplaceSimulationReceipt" ("completedAt");
