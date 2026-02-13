-- CreateEnum
CREATE TYPE "TileShape" AS ENUM ('SQUARE', 'RECTANGLE', 'HEX', 'TRIANGLE', 'CIRCLE');

-- CreateTable
CREATE TABLE "Tile" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shape" "TileShape" NOT NULL,
    "color" TEXT NOT NULL,
    "widthMm" INTEGER NOT NULL,
    "heightMm" INTEGER NOT NULL,
    "thicknessMm" INTEGER,
    "priceCents" INTEGER NOT NULL,
    "groutGapMm" INTEGER NOT NULL DEFAULT 2,
    "sku" TEXT NOT NULL,
    "description" TEXT,
    "textureImageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RemodelRequest" (
    "id" TEXT NOT NULL,
    "wallWidthCm" INTEGER NOT NULL,
    "wallHeightCm" INTEGER NOT NULL,
    "wallImageUrl" TEXT NOT NULL,
    "hasWindow" BOOLEAN NOT NULL,
    "windowWidthCm" INTEGER,
    "windowHeightCm" INTEGER,
    "notes" TEXT,
    "selectedTileId" TEXT,
    "estimateTotalCents" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RemodelRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tile_sku_key" ON "Tile"("sku");

-- CreateIndex
CREATE INDEX "RemodelRequest_selectedTileId_idx" ON "RemodelRequest"("selectedTileId");

-- AddForeignKey
ALTER TABLE "RemodelRequest" ADD CONSTRAINT "RemodelRequest_selectedTileId_fkey" FOREIGN KEY ("selectedTileId") REFERENCES "Tile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
