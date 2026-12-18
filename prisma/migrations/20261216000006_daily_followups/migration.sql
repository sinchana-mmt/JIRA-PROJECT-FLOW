-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'DAILY_FOLLOWUP_SUBMITTED';
ALTER TYPE "NotificationType" ADD VALUE 'DAILY_FOLLOWUP_REVIEWED';

-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('SUBMITTED', 'REVIEWED', 'FOLLOW_UP_NEEDED', 'RESOLVED');

-- CreateTable
CREATE TABLE "WorkspaceSettings" (
    "id" TEXT NOT NULL,
    "allowBackdatedFollowups" BOOLEAN NOT NULL DEFAULT false,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkspaceSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyFollowUp" (
    "id" TEXT NOT NULL,
    "entryDate" DATE NOT NULL,
    "employeeId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "taskId" TEXT,
    "reportedIssue" VARCHAR(200),
    "workCompleted" TEXT NOT NULL,
    "workInProgress" TEXT,
    "issuesFaced" TEXT,
    "blockers" TEXT,
    "followUpRequired" TEXT,
    "tomorrowsPlan" TEXT,
    "timeSpentMinutes" INTEGER,
    "additionalNotes" TEXT,
    "status" "FollowUpStatus" NOT NULL DEFAULT 'SUBMITTED',
    "adminNote" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyFollowUp_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Attachment" ADD COLUMN "dailyFollowupId" TEXT;

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "dailyFollowupId" TEXT;

-- CreateIndex
CREATE INDEX "DailyFollowUp_employeeId_entryDate_idx" ON "DailyFollowUp"("employeeId", "entryDate");

-- CreateIndex
CREATE INDEX "DailyFollowUp_projectId_entryDate_idx" ON "DailyFollowUp"("projectId", "entryDate");

-- CreateIndex
CREATE INDEX "DailyFollowUp_entryDate_idx" ON "DailyFollowUp"("entryDate");

-- CreateIndex
CREATE INDEX "DailyFollowUp_status_entryDate_idx" ON "DailyFollowUp"("status", "entryDate");

-- CreateIndex
CREATE INDEX "Attachment_dailyFollowupId_createdAt_idx" ON "Attachment"("dailyFollowupId", "createdAt");

-- AddForeignKey
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_dailyFollowupId_fkey" FOREIGN KEY ("dailyFollowupId") REFERENCES "DailyFollowUp"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_dailyFollowupId_fkey" FOREIGN KEY ("dailyFollowupId") REFERENCES "DailyFollowUp"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyFollowUp" ADD CONSTRAINT "DailyFollowUp_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyFollowUp" ADD CONSTRAINT "DailyFollowUp_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyFollowUp" ADD CONSTRAINT "DailyFollowUp_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyFollowUp" ADD CONSTRAINT "DailyFollowUp_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;
