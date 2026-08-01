import { z } from "zod";
import { basisPoints, objectIdSchema, positiveInteger } from "../../shared/utils/domain";

const variant = z.object({
  code: z.string().trim().min(1).max(30), nameBn: z.string().trim().min(1).max(100), nameEn: z.string().trim().max(100).optional(),
  cutType: z.enum(["whole", "cleaned", "curry_cut", "steak", "fillet"]), chargeType: z.enum(["fixed", "per_kg"]),
  chargePaisa: z.number().int().nonnegative(), estimatedYieldPercent: z.number().min(0).max(100).optional(), active: z.boolean().default(true),
});
const image = z.object({ url: z.string().url(), alt: z.string().trim().min(1).max(200), sortOrder: z.number().int().default(0) });

const productBaseSchema = z.object({
  speciesId: objectIdSchema, categoryId: objectIdSchema, titleBn: z.string().trim().min(2).max(180), titleEn: z.string().trim().max(180).optional(),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(), descriptionBn: z.string().trim().min(10).max(5000), descriptionEn: z.string().trim().max(5000).optional(),
  images: z.array(image).max(12).default([]), basePricePerKgPaisa: positiveInteger, minOrderGram: positiveInteger, orderStepGram: positiveInteger,
  variants: z.array(variant).min(1).max(20), tags: z.array(z.string().trim().min(1).max(50)).max(30).default([]),
});
export const productCreateSchema = productBaseSchema.superRefine((value, ctx) => {
  if (value.minOrderGram % value.orderStepGram !== 0) ctx.addIssue({ code: "custom", path: ["minOrderGram"], message: "Minimum order must be a multiple of order step" });
  if (new Set(value.variants.map((item) => item.code.toUpperCase())).size !== value.variants.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "Variant codes must be unique" });
});
export const productUpdateSchema = productBaseSchema.omit({ speciesId: true, categoryId: true }).partial().superRefine((value, ctx) => {
  if (value.minOrderGram !== undefined && value.orderStepGram !== undefined && value.minOrderGram % value.orderStepGram !== 0) ctx.addIssue({ code: "custom", path: ["minOrderGram"], message: "Minimum order must be a multiple of order step" });
  if (value.variants !== undefined && new Set(value.variants.map((item) => item.code.toUpperCase())).size !== value.variants.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "Variant codes must be unique" });
});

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
export const productStatusSchema = z.object({ status: z.enum(["active", "paused", "archived"]) });
export { basisPoints };
