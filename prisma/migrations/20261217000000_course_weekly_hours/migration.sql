-- Existing courses keep an unspecified weekly effort until an author sets it.
ALTER TABLE "Course"
  ADD COLUMN "weekly_hours" DOUBLE PRECISION
  CHECK ("weekly_hours" > 0 AND "weekly_hours" <= 168);
