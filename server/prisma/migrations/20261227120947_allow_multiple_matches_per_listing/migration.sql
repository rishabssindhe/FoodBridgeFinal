-- AlterTable
ALTER TABLE "Delivery" ADD COLUMN     "proofPhotoUrl" TEXT;

-- AlterTable
ALTER TABLE "NGOReceiver" ADD COLUMN     "nightOperations" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "playing_with_neon" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "value" REAL,

    CONSTRAINT "playing_with_neon_pkey" PRIMARY KEY ("id")
);
