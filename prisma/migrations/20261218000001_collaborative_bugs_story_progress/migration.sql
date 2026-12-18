-- Extend NotificationType with Story and Collaborative Bug events
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'STORY_UPDATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BUG_REPORTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BUG_ASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BUG_UPDATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BUG_SUBMITTED_FOR_REVIEW';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BUG_REVIEWER_ASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BUG_CHANGES_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BUG_VERIFIED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BUG_CLOSED';

-- Introduce IssueKind to differentiate Department Tickets vs Project Bugs inside Issue
CREATE TYPE "IssueKind" AS ENUM ('TICKET', 'BUG');

-- Extend IssueStatus with Bug review workflow states (preserving existing Ticket values)
ALTER TYPE "IssueStatus" ADD VALUE IF NOT EXISTS 'READY_FOR_REVIEW';
ALTER TYPE "IssueStatus" ADD VALUE IF NOT EXISTS 'CHANGES_REQUESTED';
ALTER TYPE "IssueStatus" ADD VALUE IF NOT EXISTS 'VERIFIED';

-- Extend Task (Story/Task work item) for manual progress, startDate, subtask linking & optional progress sync
ALTER TABLE "Task"
ADD COLUMN IF NOT EXISTS "startDate" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "progress" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "syncProgressWithSubtasks" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "parentTaskId" TEXT;

ALTER TABLE "Task"
DROP CONSTRAINT IF EXISTS "Task_parentTaskId_fkey";

ALTER TABLE "Task"
ADD CONSTRAINT "Task_parentTaskId_fkey"
FOREIGN KEY ("parentTaskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "Task_parentTaskId_idx" ON "Task"("parentTaskId");

-- Extend centralized Activity log for Issue tracking and immutable old/new value metadata
ALTER TABLE "Activity"
ADD COLUMN IF NOT EXISTS "oldValue" TEXT,
ADD COLUMN IF NOT EXISTS "newValue" TEXT,
ADD COLUMN IF NOT EXISTS "description" TEXT,
ADD COLUMN IF NOT EXISTS "issueId" TEXT;

ALTER TABLE "Activity"
DROP CONSTRAINT IF EXISTS "Activity_issueId_fkey";

ALTER TABLE "Activity"
ADD CONSTRAINT "Activity_issueId_fkey"
FOREIGN KEY ("issueId") REFERENCES "Issue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "Activity_issueId_createdAt_idx" ON "Activity"("issueId", "createdAt");

-- Extend Issue with kind & Collaborative Bug fields (preserving all existing Ticket rows as TICKET)
ALTER TABLE "Issue"
ADD COLUMN IF NOT EXISTS "kind" "IssueKind" NOT NULL DEFAULT 'TICKET',
ADD COLUMN IF NOT EXISTS "progress" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "reproductionSteps" TEXT,
ADD COLUMN IF NOT EXISTS "expectedResult" TEXT,
ADD COLUMN IF NOT EXISTS "actualResult" TEXT,
ADD COLUMN IF NOT EXISTS "reviewerId" TEXT,
ADD COLUMN IF NOT EXISTS "submittedById" TEXT,
ADD COLUMN IF NOT EXISTS "submittedForReviewAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "reviewedById" TEXT,
ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "reviewComment" TEXT,
ADD COLUMN IF NOT EXISTS "reviewDecision" TEXT;

ALTER TABLE "Issue" DROP CONSTRAINT IF EXISTS "Issue_reviewerId_fkey";
ALTER TABLE "Issue"
ADD CONSTRAINT "Issue_reviewerId_fkey"
FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Issue" DROP CONSTRAINT IF EXISTS "Issue_submittedById_fkey";
ALTER TABLE "Issue"
ADD CONSTRAINT "Issue_submittedById_fkey"
FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Issue" DROP CONSTRAINT IF EXISTS "Issue_reviewedById_fkey";
ALTER TABLE "Issue"
ADD CONSTRAINT "Issue_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "Issue_kind_status_idx" ON "Issue"("kind", "status");
CREATE INDEX IF NOT EXISTS "Issue_kind_projectId_idx" ON "Issue"("kind", "projectId");
CREATE INDEX IF NOT EXISTS "Issue_reviewerId_idx" ON "Issue"("reviewerId");

-- Seed BUG counter if absent
INSERT INTO "TaskCounter" ("id", "lastNumber")
VALUES ('BUG', 0)
ON CONFLICT ("id") DO NOTHING;
