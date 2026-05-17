-- CreateTable
CREATE TABLE "CsIntent" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "intent" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "patterns" TEXT[],
    "response" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CsIntent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CsIntent_companyId_intent_idx" ON "CsIntent"("companyId", "intent");

-- AddForeignKey
ALTER TABLE "CsIntent" ADD CONSTRAINT "CsIntent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
