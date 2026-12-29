-- CreateTable
CREATE TABLE "ExerciseUserData" (
    "userId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,

    CONSTRAINT "ExerciseUserData_pkey" PRIMARY KEY ("userId","exerciseId")
);

-- CreateIndex
CREATE INDEX "ExerciseUserData_exerciseId_idx" ON "ExerciseUserData"("exerciseId");

-- AddForeignKey
ALTER TABLE "ExerciseUserData" ADD CONSTRAINT "ExerciseUserData_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseUserData" ADD CONSTRAINT "ExerciseUserData_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;
