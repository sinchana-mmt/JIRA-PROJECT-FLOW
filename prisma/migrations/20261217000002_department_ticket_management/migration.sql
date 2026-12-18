-- Rename IssueStatus value WAITING -> WAITING_FOR_EMPLOYEE cleanly
ALTER TYPE "IssueStatus" RENAME VALUE 'WAITING' TO 'WAITING_FOR_EMPLOYEE';

-- CreateTable Department
CREATE TABLE "Department" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");

-- AlterTable User: Add normalized departmentId FK while keeping existing department string intact
ALTER TABLE "User" ADD COLUMN "departmentId" TEXT;
CREATE INDEX "User_departmentId_idx" ON "User"("departmentId");

-- Populate Department from configured distinct User.department values
INSERT INTO "Department" ("id", "name", "isActive", "createdAt", "updatedAt")
SELECT
  'dept_' || substr(md5(d.dept_name), 1, 20),
  d.dept_name,
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT TRIM("department") AS dept_name
  FROM "User"
  WHERE "department" IS NOT NULL AND TRIM("department") <> ''
) d
ON CONFLICT ("name") DO NOTHING;

-- Backfill User.departmentId from Department
UPDATE "User" u
SET "departmentId" = d."id"
FROM "Department" d
WHERE u."department" IS NOT NULL
  AND TRIM(u."department") = d."name"
  AND u."departmentId" IS NULL;

-- AlterTable Issue: Add ticketKey, departmentId, resolutionDetails
ALTER TABLE "Issue"
  ADD COLUMN "ticketKey" TEXT,
  ADD COLUMN "departmentId" TEXT,
  ADD COLUMN "resolutionDetails" TEXT;

-- Backfill unique ticketKey (TCK-001, TCK-002, ...) for existing Issue records
WITH numbered AS (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, "id" ASC) AS rn
  FROM "Issue"
  WHERE "ticketKey" IS NULL
)
UPDATE "Issue" i
SET "ticketKey" = 'TCK-' || LPAD(n.rn::text, 3, '0')
FROM numbered n
WHERE i."id" = n."id";

-- Sync TaskCounter 'TCK' to current max Issue count
INSERT INTO "TaskCounter" ("id", "lastNumber")
SELECT 'TCK', COALESCE((SELECT COUNT(*) FROM "Issue"), 0)
ON CONFLICT ("id") DO UPDATE
SET "lastNumber" = GREATEST("TaskCounter"."lastNumber", EXCLUDED."lastNumber");

-- Backfill Issue.departmentId from assigned user's department or reporter's department if missing
UPDATE "Issue" i
SET "departmentId" = COALESCE(
  (SELECT "departmentId" FROM "User" WHERE "id" = i."assignedToId"),
  (SELECT "departmentId" FROM "User" WHERE "id" = i."reportedById")
)
WHERE i."departmentId" IS NULL;

CREATE UNIQUE INDEX "Issue_ticketKey_key" ON "Issue"("ticketKey");
CREATE INDEX "Issue_departmentId_status_idx" ON "Issue"("departmentId", "status");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
