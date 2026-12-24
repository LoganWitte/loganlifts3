-- Enables PostgreSQL's case-insensitive text type
CREATE EXTENSION IF NOT EXISTS citext;

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "name" SET DATA TYPE CITEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_name_key" ON "User"("name");

-- CreateIndex
CREATE INDEX "Exercise_userId_idx" ON "Exercise"("userId");

-- CreateIndex
CREATE INDEX "Lift_userId_exerciseId_idx" ON "Lift"("userId", "exerciseId");

-- CreateIndex
CREATE INDEX "Lift_exerciseId_idx" ON "Lift"("exerciseId");
