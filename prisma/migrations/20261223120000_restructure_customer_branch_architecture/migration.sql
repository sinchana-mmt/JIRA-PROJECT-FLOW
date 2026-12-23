-- Restructure Customer, Branch, Project, Task & Issue Architecture
-- Safe additive migration preserving all existing records and history.

-- 1. Extend CustomerBranch with unique branchCode, location, contact info, and status
ALTER TABLE "CustomerBranch"
ADD COLUMN IF NOT EXISTS "branchCode" TEXT,
ADD COLUMN IF NOT EXISTS "address" TEXT,
ADD COLUMN IF NOT EXISTS "city" TEXT,
ADD COLUMN IF NOT EXISTS "state" TEXT,
ADD COLUMN IF NOT EXISTS "country" TEXT,
ADD COLUMN IF NOT EXISTS "contactPerson" TEXT,
ADD COLUMN IF NOT EXISTS "email" TEXT,
ADD COLUMN IF NOT EXISTS "phone" TEXT,
ADD COLUMN IF NOT EXISTS "status" "CustomerStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);

-- Backfill unique BRN-XXX codes for any existing CustomerBranch rows
WITH numbered_branches AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, "id" ASC) AS rn
  FROM "CustomerBranch"
  WHERE "branchCode" IS NULL
)
UPDATE "CustomerBranch" AS cb
SET "branchCode" = 'BRN-' || LPAD(nb.rn::TEXT, 3, '0')
FROM numbered_branches AS nb
WHERE cb."id" = nb."id";

ALTER TABLE "CustomerBranch"
ALTER COLUMN "branchCode" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "CustomerBranch_branchCode_key" ON "CustomerBranch"("branchCode");
CREATE INDEX IF NOT EXISTS "CustomerBranch_customerId_status_idx" ON "CustomerBranch"("customerId", "status");
CREATE INDEX IF NOT EXISTS "CustomerBranch_city_idx" ON "CustomerBranch"("city");
CREATE INDEX IF NOT EXISTS "CustomerBranch_state_idx" ON "CustomerBranch"("state");
CREATE INDEX IF NOT EXISTS "CustomerBranch_country_idx" ON "CustomerBranch"("country");
CREATE INDEX IF NOT EXISTS "CustomerBranch_status_idx" ON "CustomerBranch"("status");

-- 2. Extend Issue with customerId and branchId and backfill from linked Project/Task
ALTER TABLE "Issue"
ADD COLUMN IF NOT EXISTS "customerId" TEXT,
ADD COLUMN IF NOT EXISTS "branchId" TEXT;

UPDATE "Issue" AS i
SET "branchId" = COALESCE(i."branchId", t."branchId")
FROM "Task" AS t
WHERE i."taskId" = t."id"
  AND t."branchId" IS NOT NULL;

UPDATE "Issue" AS i
SET
  "customerId" = COALESCE(i."customerId", p."customerId"),
  "branchId" = COALESCE(i."branchId", p."branchId")
FROM "Project" AS p
WHERE i."projectId" = p."id";

CREATE INDEX IF NOT EXISTS "Issue_kind_customerId_idx" ON "Issue"("kind", "customerId");
CREATE INDEX IF NOT EXISTS "Issue_customerId_idx" ON "Issue"("customerId");
CREATE INDEX IF NOT EXISTS "Issue_branchId_idx" ON "Issue"("branchId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Issue_customerId_fkey'
  ) THEN
    ALTER TABLE "Issue"
    ADD CONSTRAINT "Issue_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Issue_branchId_fkey'
  ) THEN
    ALTER TABLE "Issue"
    ADD CONSTRAINT "Issue_branchId_fkey"
    FOREIGN KEY ("branchId") REFERENCES "CustomerBranch"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 3. Extend Activity with customerId and branchId
ALTER TABLE "Activity"
ADD COLUMN IF NOT EXISTS "customerId" TEXT,
ADD COLUMN IF NOT EXISTS "branchId" TEXT;

CREATE INDEX IF NOT EXISTS "Activity_customerId_createdAt_idx" ON "Activity"("customerId", "createdAt");
CREATE INDEX IF NOT EXISTS "Activity_branchId_createdAt_idx" ON "Activity"("branchId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Activity_customerId_fkey'
  ) THEN
    ALTER TABLE "Activity"
    ADD CONSTRAINT "Activity_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Activity_branchId_fkey'
  ) THEN
    ALTER TABLE "Activity"
    ADD CONSTRAINT "Activity_branchId_fkey"
    FOREIGN KEY ("branchId") REFERENCES "CustomerBranch"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 4. Extend WorkspaceSettings with configurable issue/bug notification recipient rules
ALTER TABLE "WorkspaceSettings"
ADD COLUMN IF NOT EXISTS "ticketNotifyAdmins" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "ticketNotifyDepartment" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "ticketNotifyProjectMembers" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "bugNotifyAdmins" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "bugNotifyProjectMembers" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "bugNotifyDepartment" BOOLEAN NOT NULL DEFAULT false;
