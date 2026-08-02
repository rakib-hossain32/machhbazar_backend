import { z } from "zod";
import {
  objectIdSchema,
  positiveInteger,
} from "../../shared/utils/domain";
import { PRODUCT_STATUSES } from "./product.policy";

const variantSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(30)
    .transform((value) => value.toUpperCase()),
  nameBn: z.string().trim().min(1).max(100),
  nameEn: z.string().trim().max(100).optional(),
  cutType: z.enum(["whole", "cleaned", "curry_cut", "steak", "fillet"]),
  chargeType: z.enum(["fixed", "per_kg"]),
  chargePaisa: z.number().int().nonnegative(),
  estimatedYieldPercent: z.number().min(0).max(100).optional(),
  active: z.boolean().default(true),
});

const imageSchema = z.object({
  url: z.string().url(),
  alt: z.string().trim().min(1).max(200),
  sortOrder: z.number().int().default(0),
});

const productBaseSchema = z.object({
  speciesId: objectIdSchema,
  categoryId: objectIdSchema,
  titleBn: z.string().trim().min(2).max(180),
  titleEn: z.string().trim().max(180).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(180)
    .regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u)
    .optional(),
  descriptionBn: z.string().trim().min(10).max(5000),
  descriptionEn: z.string().trim().max(5000).optional(),
  images: z.array(imageSchema).max(12),
  basePricePerKgPaisa: positiveInteger,
  minOrderGram: positiveInteger,
  orderStepGram: positiveInteger,
  variants: z.array(variantSchema).min(1).max(20),
  tags: z.array(z.string().trim().min(1).max(50)).max(30),
});

const validateProductInvariants = (
  value: {
    minOrderGram?: number;
    orderStepGram?: number;
    variants?: Array<{ code: string }>;
  },
  context: z.RefinementCtx,
) => {
  if (
    value.minOrderGram !== undefined &&
    value.orderStepGram !== undefined &&
    value.minOrderGram % value.orderStepGram !== 0
  ) {
    context.addIssue({
      code: "custom",
      path: ["minOrderGram"],
      message: "Minimum order must be a multiple of order step",
    });
  }

  if (
    value.variants !== undefined &&
    new Set(value.variants.map((variant) => variant.code)).size !==
      value.variants.length
  ) {
    context.addIssue({
      code: "custom",
      path: ["variants"],
      message: "Variant codes must be unique",
    });
  }
};

export const productCreateSchema = productBaseSchema
  .extend({
    images: z.array(imageSchema).max(12).default([]),
    tags: z
      .array(z.string().trim().min(1).max(50))
      .max(30)
      .default([]),
  })
  .superRefine(validateProductInvariants);

export const productUpdateSchema = productBaseSchema
  .omit({ speciesId: true, categoryId: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one product field is required",
  })
  .superRefine(validateProductInvariants);

export const productIdParamsSchema = z.object({ id: objectIdSchema });

export const productSlugParamsSchema = z.object({
  slug: z.string().trim().min(2).max(180),
});

export const sellerScopedProductParamsSchema = z.object({
  sellerSlug: z.string().trim().min(2).max(180),
  productSlug: z.string().trim().min(2).max(180),
});

export const sellerProductQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(PRODUCT_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z
    .enum(["newest", "oldest", "title", "price_asc", "price_desc"])
    .default("newest"),
});

export const publicProductQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    category: objectIdSchema.optional(),
    species: objectIdSchema.optional(),
    seller: objectIdSchema.optional(),
    q: z.string().trim().max(100).optional(),
    minPrice: z.coerce.number().int().nonnegative().optional(),
    maxPrice: z.coerce.number().int().nonnegative().optional(),
    verificationLevel: z.coerce.number().int().min(0).max(4).optional(),
    sourceType: z.enum(["wild", "farmed", "frozen"]).optional(),
    availableToday: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .default(true),
    sort: z
      .enum(["newest", "price_asc", "price_desc", "rating"])
      .default("newest"),
  })
  .superRefine((value, context) => {
    if (
      value.minPrice !== undefined &&
      value.maxPrice !== undefined &&
      value.minPrice > value.maxPrice
    ) {
      context.addIssue({
        code: "custom",
        path: ["minPrice"],
        message: "Minimum price cannot exceed maximum price",
      });
    }
  });

export const productStatusSchema = z.object({
  status: z.enum(["active", "paused", "archived"]),
});
