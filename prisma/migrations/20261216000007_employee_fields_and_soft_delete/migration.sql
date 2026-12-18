-- AlterTable
ALTER TABLE "User"
  ADD COLUMN "employeeId" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "department" TEXT,
  ADD COLUMN "designation" TEXT,
  ADD COLUMN "joiningDate" DATE,
  ADD COLUMN "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "User_employeeId_key" ON "User"("employeeId");

-- CreateIndex
CREATE INDEX "User_department_idx" ON "User"("department");

-- CreateIndex
CREATE INDEX "User_deletedAt_idx" ON "User"("deletedAt");
