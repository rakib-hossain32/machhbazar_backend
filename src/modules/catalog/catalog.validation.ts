import { z } from "zod";
import { basisPoints, objectIdSchema, positiveInteger } from "../../shared/utils/domain";

const origin = z.object({ country: z.string().trim().min(2).default("Bangladesh"), division: z.string().trim().optional(), district: z.string().trim().optional(), waterBodyOrFarm: z.string().trim().optional(), landingSite: z.string().trim().optional() });
export const lotCreateSchema = z.object({
  productId: objectIdSchema, sourceType: z.enum(["wild", "farmed", "frozen"]), origin, harvestAt: z.coerce.date().max(new Date()), receivedAt: z.coerce.date().optional(),
  initialGram: positiveInteger, priceOverridePerKgPaisa: positiveInteger.optional(), expiresAt: z.coerce.date().optional(), status: z.enum(["draft", "available"]).default("draft"),
});
export const lotUpdateSchema = lotCreateSchema.omit({ productId: true, initialGram: true }).partial();
export const adjustmentSchema = z.object({ quantityGram: z.number().int().refine((value) => value !== 0), reason: z.string().trim().min(3).max(500) });
export const traceEventSchema = z.object({
  eventType: z.enum(["harvested", "caught", "landed", "received", "quality_checked", "stored", "processed", "packed", "dispatched", "delivered", "corrected"]),
  occurredAt: z.coerce.date().max(new Date()), verificationLevel: z.number().int().min(0).max(4).default(1), location: z.record(z.string(), z.unknown()).optional(),
  temperatureCelsius: z.number().min(-30).max(60).optional(), quantityGram: z.number().int().nonnegative().optional(), publicNote: z.string().trim().max(1000).optional(),
  privateNote: z.string().trim().max(2000).optional(), correctsEventId: objectIdSchema.optional(), evidence: z.array(z.object({ type: z.enum(["image", "video", "document"]), publicUrl: z.string().url().optional(), privateAssetKey: z.string().optional() })).max(20).default([]),
});
export { basisPoints };
