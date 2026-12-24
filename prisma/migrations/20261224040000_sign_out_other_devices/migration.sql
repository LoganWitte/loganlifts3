-- AlterTable
ALTER TABLE "User" ADD COLUMN     "keptSessionId" TEXT,
ADD COLUMN     "sessionsValidFrom" TIMESTAMP(3);
