-- CreateTable
CREATE TABLE "PriceEstimateLog" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "mileage" INTEGER,
    "status" TEXT NOT NULL,
    "sampleSize" INTEGER NOT NULL,
    "median" INTEGER,
    "low" INTEGER,
    "high" INTEGER,
    "askingAzn" INTEGER,
    "verdict" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceEstimateLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PriceEstimateLog_vehicleId_createdAt_idx" ON "PriceEstimateLog"("vehicleId", "createdAt");

-- CreateIndex
CREATE INDEX "PriceEstimateLog_brand_model_createdAt_idx" ON "PriceEstimateLog"("brand", "model", "createdAt");
