-- Reopen the January workshop checkout. INSERT/UPSERT only; no destructive rewrite.
INSERT INTO "Event" (
  "id", "slug", "title", "description", "eventType", "status", "hostName",
  "startTime", "endTime", "timezone", "capacity", "isOnline", "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(),
  'founding-applied-work-sprint',
  '2-Day Live Weekend Workshop',
  'Live online workshop on Saturday and Sunday, 3–4 January 2027. Fifteen seats.',
  'WORKSHOP',
  'PUBLISHED',
  'Tarini Prasad Tripathy',
  TIMESTAMP '2027-01-03 04:30:00',
  TIMESTAMP '2027-01-04 11:30:00',
  'Asia/Kolkata',
  15,
  true,
  NOW(),
  NOW()
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "description" = EXCLUDED."description",
  "eventType" = EXCLUDED."eventType",
  "status" = EXCLUDED."status",
  "hostName" = EXCLUDED."hostName",
  "startTime" = EXCLUDED."startTime",
  "endTime" = EXCLUDED."endTime",
  "timezone" = EXCLUDED."timezone",
  "capacity" = EXCLUDED."capacity",
  "isOnline" = EXCLUDED."isOnline",
  "updatedAt" = NOW();
