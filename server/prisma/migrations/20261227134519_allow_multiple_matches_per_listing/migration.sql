/*
  Warnings:

  - A unique constraint covering the columns `[listingId,ngoId]` on the table `Match` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "Match_listingId_key";

-- CreateIndex
CREATE UNIQUE INDEX "Match_listingId_ngoId_key" ON "Match"("listingId", "ngoId");
