-- Barter details and the time-limited "urgent sale" mark on car listings.
ALTER TABLE "Vehicle" ADD COLUMN "barterWish" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN "barterSurcharge" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN "urgentUntil" TIMESTAMP(3);

CREATE INDEX "Vehicle_isBarterAvailable_idx" ON "Vehicle"("isBarterAvailable");
CREATE INDEX "Vehicle_urgentUntil_idx" ON "Vehicle"("urgentUntil");
