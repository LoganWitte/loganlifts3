-- AlterTable
ALTER TABLE "User" ADD COLUMN     "emailChangeAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "emailChangeCode" TEXT,
ADD COLUMN     "emailChangeExpiry" TIMESTAMP(3),
ADD COLUMN     "pendingEmail" TEXT;
