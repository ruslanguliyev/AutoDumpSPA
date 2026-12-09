-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "marketCheckedAt" TIMESTAMP(3),
ADD COLUMN     "marketVerdict" TEXT;

-- CreateIndex
CREATE INDEX "Vehicle_marketVerdict_idx" ON "Vehicle"("marketVerdict");
