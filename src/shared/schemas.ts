import { z } from 'zod';

const requiredNumber = (schema: z.ZodNumber) =>
  z.preprocess((value) => {
    if (typeof value === 'string') {
      return value.trim() === '' ? value : Number(value);
    }
    return value;
  }, schema);

const optionalNumber = (schema: z.ZodNumber) =>
  z.preprocess((value) => {
    if (value === '' || value === undefined || value === null) {
      return undefined;
    }
    if (typeof value === 'string') {
      return Number(value);
    }
    return value;
  }, schema.optional());

const booleanFromString = z.preprocess((value) => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}, z.boolean());

export const tileShapeSchema = z.enum([
  'SQUARE',
  'RECTANGLE',
  'HEX',
  'TRIANGLE',
  'CIRCLE',
]);

const positiveInt = requiredNumber(z.number().int().positive());
const optionalPositiveInt = optionalNumber(z.number().int().positive());
const optionalNonNegativeInt = optionalNumber(z.number().int().min(0));

export const tileCreateSchema = z.object({
  name: z.string().min(1),
  shape: tileShapeSchema,
  color: z.string().min(1),
  widthMm: positiveInt,
  heightMm: positiveInt,
  thicknessMm: optionalPositiveInt,
  priceCents: positiveInt,
  groutGapMm: optionalNonNegativeInt.default(2),
  sku: z.string().min(1),
  description: z.string().optional(),
});

export const tileUpdateSchema = tileCreateSchema.partial();

export const tileListQuerySchema = z.object({
  shape: tileShapeSchema.optional(),
  color: z.string().min(1).optional(),
});

export const remodelRequestCreateSchema = z
  .object({
    wallWidthCm: positiveInt,
    wallHeightCm: positiveInt,
    hasWindow: booleanFromString,
    windowWidthCm: optionalPositiveInt,
    windowHeightCm: optionalPositiveInt,
    notes: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.hasWindow) {
      if (!data.windowWidthCm || !data.windowHeightCm) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Window dimensions are required when hasWindow is true.',
          path: ['windowWidthCm'],
        });
      }
    }
  });

export const selectTileSchema = z.object({
  tileId: z.string().cuid(),
});

export type TileShape = z.infer<typeof tileShapeSchema>;
export type TileCreateInput = z.infer<typeof tileCreateSchema>;
export type TileUpdateInput = z.infer<typeof tileUpdateSchema>;
export type TileListQuery = z.infer<typeof tileListQuerySchema>;
export type RemodelRequestCreateInput = z.infer<typeof remodelRequestCreateSchema>;
export type SelectTileInput = z.infer<typeof selectTileSchema>;
