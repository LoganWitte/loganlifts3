-- CreateEnum
CREATE TYPE "ModerationAction" AS ENUM ('RemovePhoto', 'RemoveBio', 'ResetUsername', 'HideNotes', 'ForcePrivate');

-- AlterEnum
ALTER TYPE "ReportType" ADD VALUE 'Photo';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "forcedPrivate" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "forcedPrivateUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "Moderation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "adminId" TEXT,
    "actions" "ModerationAction"[],
    "reason" TEXT,
    "reportCount" INTEGER NOT NULL,
    "reportTypes" "ReportType"[],
    "oldUsername" TEXT,
    "oldBio" TEXT,
    "hiddenNotes" TEXT[],
    "forcedPrivateUntil" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "acknowledgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Moderation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Moderation_userId_createdAt_idx" ON "Moderation"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Moderation_adminId_idx" ON "Moderation"("adminId");

-- AddForeignKey
ALTER TABLE "Moderation" ADD CONSTRAINT "Moderation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Moderation" ADD CONSTRAINT "Moderation_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
