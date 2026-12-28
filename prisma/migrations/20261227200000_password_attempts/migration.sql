-- CreateTable
CREATE TABLE "PasswordAttempts" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PasswordAttempts_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "PasswordAttempts_expiresAt_idx" ON "PasswordAttempts"("expiresAt");
