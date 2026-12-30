-- CreateEnum
CREATE TYPE "CustomerIssueStatus" AS ENUM ('OPEN', 'PENDING', 'IN_PROGRESS', 'CLOSED');

-- CreateEnum
CREATE TYPE "CustomerIssuePriority" AS ENUM ('P1', 'P2', 'P3', 'P4');

-- CreateEnum
CREATE TYPE "SharePermission" AS ENUM ('READ', 'COMMENT', 'UPLOAD');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CUSTOMER_ISSUE_CREATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CUSTOMER_ISSUE_ASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CUSTOMER_ISSUE_REASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CUSTOMER_ISSUE_ESCALATED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CUSTOMER_ISSUE_COMMENT';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CUSTOMER_ISSUE_PRIORITY_CHANGED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CUSTOMER_ISSUE_STATUS_CHANGED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CUSTOMER_ISSUE_CLOSED';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'CUSTOMER_ISSUE_REOPENED';

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "issueKey" TEXT,
ADD COLUMN "nextIssueNumber" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "customerIssueId" TEXT;

-- AlterTable
ALTER TABLE "WorkspaceSettings" ADD COLUMN "organizationName" TEXT NOT NULL DEFAULT 'ProjectFlow',
ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata';

-- CreateTable
CREATE TABLE "CustomerIssue" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "branchId" TEXT,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "CustomerIssueStatus" NOT NULL DEFAULT 'OPEN',
    "priority" "CustomerIssuePriority" NOT NULL DEFAULT 'P3',
    "assigneeId" TEXT,
    "reporterId" TEXT,
    "reporterName" TEXT NOT NULL DEFAULT '',
    "escalatedToId" TEXT,
    "dueDate" DATE,
    "closedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "reportedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerIssue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerIssueComment" (
    "id" TEXT NOT NULL,
    "customerIssueId" TEXT NOT NULL,
    "authorId" TEXT,
    "authorName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "internal" BOOLEAN NOT NULL DEFAULT true,
    "shareLinkId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerIssueComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerIssueActivity" (
    "id" TEXT NOT NULL,
    "customerIssueId" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "field" TEXT,
    "oldValue" TEXT,
    "newValue" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerIssueActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerIssueAttachment" (
    "id" TEXT NOT NULL,
    "customerIssueId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedById" TEXT,
    "uploadedByName" TEXT NOT NULL,
    "shareLinkId" TEXT,
    "shareable" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerIssueAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerIssueAssignment" (
    "id" TEXT NOT NULL,
    "customerIssueId" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL DEFAULT '',
    "fromUserId" TEXT,
    "toUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerIssueAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerIssueEscalation" (
    "id" TEXT NOT NULL,
    "customerIssueId" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL DEFAULT '',
    "fromUserId" TEXT,
    "toUserId" TEXT,
    "toName" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerIssueEscalation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShareLink" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "permission" "SharePermission" NOT NULL DEFAULT 'READ',
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "accessCodeHash" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShareLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShareLinkRecipient" (
    "id" TEXT NOT NULL,
    "shareLinkId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShareLinkRecipient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CustomerIssue_customerId_status_idx" ON "CustomerIssue"("customerId", "status");
CREATE INDEX "CustomerIssue_customerId_branchId_idx" ON "CustomerIssue"("customerId", "branchId");
CREATE INDEX "CustomerIssue_assigneeId_status_idx" ON "CustomerIssue"("assigneeId", "status");
CREATE INDEX "CustomerIssue_escalatedToId_idx" ON "CustomerIssue"("escalatedToId");
CREATE INDEX "CustomerIssue_reporterId_idx" ON "CustomerIssue"("reporterId");
CREATE INDEX "CustomerIssue_dueDate_idx" ON "CustomerIssue"("dueDate");
CREATE INDEX "CustomerIssue_closedAt_idx" ON "CustomerIssue"("closedAt");
CREATE INDEX "CustomerIssue_updatedAt_idx" ON "CustomerIssue"("updatedAt");
CREATE INDEX "CustomerIssue_archivedAt_idx" ON "CustomerIssue"("archivedAt");
CREATE INDEX "CustomerIssue_reportedAt_idx" ON "CustomerIssue"("reportedAt");
CREATE UNIQUE INDEX "CustomerIssue_customerId_number_key" ON "CustomerIssue"("customerId", "number");
CREATE INDEX "CustomerIssueComment_customerIssueId_createdAt_idx" ON "CustomerIssueComment"("customerIssueId", "createdAt");
CREATE INDEX "CustomerIssueActivity_customerIssueId_createdAt_idx" ON "CustomerIssueActivity"("customerIssueId", "createdAt");
CREATE UNIQUE INDEX "CustomerIssueAttachment_storageKey_key" ON "CustomerIssueAttachment"("storageKey");
CREATE INDEX "CustomerIssueAttachment_customerIssueId_idx" ON "CustomerIssueAttachment"("customerIssueId");
CREATE INDEX "CustomerIssueAssignment_customerIssueId_createdAt_idx" ON "CustomerIssueAssignment"("customerIssueId", "createdAt");
CREATE INDEX "CustomerIssueEscalation_customerIssueId_createdAt_idx" ON "CustomerIssueEscalation"("customerIssueId", "createdAt");
CREATE UNIQUE INDEX "ShareLink_tokenHash_key" ON "ShareLink"("tokenHash");
CREATE INDEX "ShareLink_customerId_idx" ON "ShareLink"("customerId");
CREATE UNIQUE INDEX "ShareLinkRecipient_shareLinkId_email_key" ON "ShareLinkRecipient"("shareLinkId", "email");
CREATE UNIQUE INDEX "Customer_issueKey_key" ON "Customer"("issueKey");
CREATE INDEX "Notification_customerIssueId_idx" ON "Notification"("customerIssueId");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_customerIssueId_fkey" FOREIGN KEY ("customerIssueId") REFERENCES "CustomerIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerIssue" ADD CONSTRAINT "CustomerIssue_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CustomerIssue" ADD CONSTRAINT "CustomerIssue_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "CustomerBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssue" ADD CONSTRAINT "CustomerIssue_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssue" ADD CONSTRAINT "CustomerIssue_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssue" ADD CONSTRAINT "CustomerIssue_escalatedToId_fkey" FOREIGN KEY ("escalatedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueComment" ADD CONSTRAINT "CustomerIssueComment_customerIssueId_fkey" FOREIGN KEY ("customerIssueId") REFERENCES "CustomerIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueComment" ADD CONSTRAINT "CustomerIssueComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueComment" ADD CONSTRAINT "CustomerIssueComment_shareLinkId_fkey" FOREIGN KEY ("shareLinkId") REFERENCES "ShareLink"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueActivity" ADD CONSTRAINT "CustomerIssueActivity_customerIssueId_fkey" FOREIGN KEY ("customerIssueId") REFERENCES "CustomerIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueActivity" ADD CONSTRAINT "CustomerIssueActivity_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueAttachment" ADD CONSTRAINT "CustomerIssueAttachment_customerIssueId_fkey" FOREIGN KEY ("customerIssueId") REFERENCES "CustomerIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueAttachment" ADD CONSTRAINT "CustomerIssueAttachment_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueAttachment" ADD CONSTRAINT "CustomerIssueAttachment_shareLinkId_fkey" FOREIGN KEY ("shareLinkId") REFERENCES "ShareLink"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueAssignment" ADD CONSTRAINT "CustomerIssueAssignment_customerIssueId_fkey" FOREIGN KEY ("customerIssueId") REFERENCES "CustomerIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueAssignment" ADD CONSTRAINT "CustomerIssueAssignment_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueAssignment" ADD CONSTRAINT "CustomerIssueAssignment_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueAssignment" ADD CONSTRAINT "CustomerIssueAssignment_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueEscalation" ADD CONSTRAINT "CustomerIssueEscalation_customerIssueId_fkey" FOREIGN KEY ("customerIssueId") REFERENCES "CustomerIssue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueEscalation" ADD CONSTRAINT "CustomerIssueEscalation_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueEscalation" ADD CONSTRAINT "CustomerIssueEscalation_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerIssueEscalation" ADD CONSTRAINT "CustomerIssueEscalation_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ShareLink" ADD CONSTRAINT "ShareLink_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShareLink" ADD CONSTRAINT "ShareLink_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ShareLinkRecipient" ADD CONSTRAINT "ShareLinkRecipient_shareLinkId_fkey" FOREIGN KEY ("shareLinkId") REFERENCES "ShareLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;
