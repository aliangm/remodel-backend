"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const tiles = [
        {
            name: 'Classic White Subway',
            shape: client_1.TileShape.RECTANGLE,
            color: 'White',
            widthMm: 75,
            heightMm: 150,
            thicknessMm: 8,
            priceCents: 189,
            groutGapMm: 2,
            sku: 'TW-RECT-075150',
            description: 'Glossy subway tile for bright, clean walls.',
        },
        {
            name: 'Matte Charcoal Hex',
            shape: client_1.TileShape.HEX,
            color: 'Charcoal',
            widthMm: 100,
            heightMm: 115,
            thicknessMm: 9,
            priceCents: 299,
            groutGapMm: 2,
            sku: 'TC-HEX-100115',
            description: 'Modern hex tile with matte finish.',
        },
        {
            name: 'Sky Blue Square',
            shape: client_1.TileShape.SQUARE,
            color: 'Sky Blue',
            widthMm: 100,
            heightMm: 100,
            thicknessMm: 8,
            priceCents: 159,
            groutGapMm: 2,
            sku: 'SB-SQ-100',
            description: 'Soft color square tile for airy spaces.',
        },
        {
            name: 'Sandstone Rectangle',
            shape: client_1.TileShape.RECTANGLE,
            color: 'Sand',
            widthMm: 200,
            heightMm: 100,
            thicknessMm: 10,
            priceCents: 249,
            groutGapMm: 3,
            sku: 'SS-RECT-200100',
            description: 'Warm neutral stone-look tile.',
        },
        {
            name: 'Forest Green Triangle',
            shape: client_1.TileShape.TRIANGLE,
            color: 'Forest Green',
            widthMm: 120,
            heightMm: 120,
            thicknessMm: 9,
            priceCents: 279,
            groutGapMm: 2,
            sku: 'FG-TRI-120',
            description: 'Bold geometric triangle tiles.',
        },
        {
            name: 'Ivory Circle Mosaic',
            shape: client_1.TileShape.CIRCLE,
            color: 'Ivory',
            widthMm: 80,
            heightMm: 80,
            thicknessMm: 7,
            priceCents: 219,
            groutGapMm: 2,
            sku: 'IV-CIR-080',
            description: 'Soft ivory circles for spa-like vibes.',
        },
    ];
    for (const tile of tiles) {
        await prisma.tile.upsert({
            where: { sku: tile.sku },
            update: tile,
            create: tile,
        });
    }
}
main()
    .catch((error) => {
    console.error(error);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
