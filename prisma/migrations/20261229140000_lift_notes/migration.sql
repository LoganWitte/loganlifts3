-- AlterTable
ALTER TABLE "Lift" ADD COLUMN     "note" TEXT,
ADD COLUMN     "notePublic" BOOLEAN NOT NULL DEFAULT false;
