-- Roll back only the workplace simulation receipt table introduced by this migration.
BEGIN;
DROP INDEX IF EXISTS "WorkplaceSimulationReceipt_completedAt_idx";
DROP TABLE IF EXISTS "WorkplaceSimulationReceipt";
COMMIT;
