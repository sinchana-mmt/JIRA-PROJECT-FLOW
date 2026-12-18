-- AlterEnum: Add IN_PROGRESS to ProjectStatus
ALTER TYPE "ProjectStatus" ADD VALUE IF NOT EXISTS 'IN_PROGRESS';

-- AlterEnum: Add Issue notification types
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ISSUE_REPORTED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ISSUE_ASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ISSUE_UPDATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ISSUE_RESOLVED';

-- CreateEnum: NotificationPriority, TodoStatus, IssueType, IssuePriority, IssueStatus
CREATE TYPE "NotificationPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT', 'CRITICAL');
CREATE TYPE "TodoStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED');
CREATE TYPE "IssueType" AS ENUM ('BLOCKER', 'TECHNICAL_ISSUE', 'TASK_DELAY', 'REQUIREMENT_CLARIFICATION', 'FOLLOW_UP', 'OTHER');
CREATE TYPE "IssuePriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "IssueStatus" AS ENUM ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING', 'RESOLVED', 'CLOSED');

-- AlterTable Project: Add persisted editable progress (0-100) and backfill from existing tasks
ALTER TABLE "Project" ADD COLUMN "progress" INTEGER NOT NULL DEFAULT 0;

UPDATE "Project" p
SET "progress" = COALESCE(
  (
    SELECT LEAST(100, GREATEST(0, ROUND((COUNT(*) FILTER (WHERE t."status" = 'DONE')::numeric / NULLIF(COUNT(*), 0)) * 100)))::integer
    FROM "Task" t
    WHERE t."projectId" = p."id"
  ),
  0
);

-- AlterTable PersonalTodo: Add description, priority, and status while preserving existing rows
ALTER TABLE "PersonalTodo"
  ADD COLUMN "description" TEXT,
  ADD COLUMN "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
  ADD COLUMN "status" "TodoStatus" NOT NULL DEFAULT 'PENDING';

UPDATE "PersonalTodo"
SET "status" = 'COMPLETED'
WHERE "isCompleted" = true;

-- CreateTable Issue, IssueNote, IssueHistory
CREATE TABLE "Issue" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "issueType" "IssueType" NOT NULL DEFAULT 'FOLLOW_UP',
  "priority" "IssuePriority" NOT NULL DEFAULT 'MEDIUM',
  "status" "IssueStatus" NOT NULL DEFAULT 'OPEN',
  "notes" TEXT,
  "projectId" TEXT,
  "taskId" TEXT,
  "reportedById" TEXT NOT NULL,
  "assignedToId" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "closedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Issue_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IssueNote" (
  "id" TEXT NOT NULL,
  "issueId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "IssueNote_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IssueHistory" (
  "id" TEXT NOT NULL,
  "issueId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "field" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "oldValue" TEXT,
  "newValue" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "IssueHistory_pkey" PRIMARY KEY ("id")
);

-- AlterTable Attachment: Add issueId relation for Issues & Follow-ups
ALTER TABLE "Attachment" ADD COLUMN "issueId" TEXT;

-- AlterTable Notification: Add priority (LOW/MEDIUM/HIGH/URGENT/CRITICAL) and issueId
ALTER TABLE "Notification"
  ADD COLUMN "priority" "NotificationPriority" NOT NULL DEFAULT 'LOW',
  ADD COLUMN "issueId" TEXT;

-- CreateIndex
CREATE INDEX "PersonalTodo_userId_status_idx" ON "PersonalTodo"("userId", "status");
CREATE INDEX "PersonalTodo_userId_priority_idx" ON "PersonalTodo"("userId", "priority");
CREATE INDEX "Issue_status_idx" ON "Issue"("status");
CREATE INDEX "Issue_priority_idx" ON "Issue"("priority");
CREATE INDEX "Issue_issueType_idx" ON "Issue"("issueType");
CREATE INDEX "Issue_reportedById_idx" ON "Issue"("reportedById");
CREATE INDEX "Issue_assignedToId_idx" ON "Issue"("assignedToId");
CREATE INDEX "Issue_projectId_idx" ON "Issue"("projectId");
CREATE INDEX "Issue_taskId_idx" ON "Issue"("taskId");
CREATE INDEX "Issue_createdAt_idx" ON "Issue"("createdAt");
CREATE INDEX "IssueNote_issueId_createdAt_idx" ON "IssueNote"("issueId", "createdAt");
CREATE INDEX "IssueNote_authorId_idx" ON "IssueNote"("authorId");
CREATE INDEX "IssueHistory_issueId_createdAt_idx" ON "IssueHistory"("issueId", "createdAt");
CREATE INDEX "IssueHistory_actorId_idx" ON "IssueHistory"("actorId");
CREATE INDEX "Attachment_issueId_createdAt_idx" ON "Attachment"("issueId", "createdAt");
CREATE INDEX "Notification_issueId_idx" ON "Notification"("issueId");

-- AddForeignKey
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "IssueNote" ADD CONSTRAINT "IssueNote_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "Issue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IssueNote" ADD CONSTRAINT "IssueNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IssueHistory" ADD CONSTRAINT "IssueHistory_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "Issue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IssueHistory" ADD CONSTRAINT "IssueHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "Issue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "Issue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
