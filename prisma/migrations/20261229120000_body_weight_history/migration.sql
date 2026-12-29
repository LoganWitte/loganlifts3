-- CreateTable
CREATE TABLE "BodyWeightEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BodyWeightEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BodyWeightEntry_userId_time_idx" ON "BodyWeightEntry"("userId", "time");

-- AddForeignKey
ALTER TABLE "BodyWeightEntry" ADD CONSTRAINT "BodyWeightEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Starts each user's history with their current body weight, unless it came from a lift (which is already included)
INSERT INTO "BodyWeightEntry" ("id", "userId", "weight", "time")
SELECT gen_random_uuid()::text, u."id", u."bodyWeight", u."bodyWeightUpdatedAt"
FROM "User" u
WHERE u."bodyWeight" IS NOT NULL
  AND u."bodyWeightUpdatedAt" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "Lift" l
    WHERE l."userId" = u."id" AND l."time" = u."bodyWeightUpdatedAt" AND l."bodyWeight" IS NOT NULL
  );
