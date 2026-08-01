import { z } from "zod";
import { objectIdSchema, positiveInteger } from "../../shared/utils/domain";

const substitutionPolicy = z.object({ acceptableSpeciesIds: z.array(objectIdSchema).max(10).default([]), maxPriceIncreaseBps: z.number().int().min(0).max(5000).default(0), requireSameSeller: z.boolean().default(true), allowCutTypeChange: z.boolean().default(false) });
export const addCartItemSchema = z.object({ productId: objectIdSchema, lotId: objectIdSchema, variantCode: z.string().trim().min(1).max(30), requestedWeightGram: positiveInteger, allowSubstitution: z.boolean().default(false), substitutionPolicy: substitutionPolicy.optional() }).superRefine((value, ctx) => {
  if (value.allowSubstitution && !value.substitutionPolicy) ctx.addIssue({ code: "custom", path: ["substitutionPolicy"], message: "Substitution policy is required when substitutions are allowed" });
});
export const updateCartItemSchema = z.object({ requestedWeightGram: positiveInteger.optional(), allowSubstitution: z.boolean().optional(), substitutionPolicy: substitutionPolicy.optional() }).refine((value) => Object.keys(value).length > 0, "At least one field is required");
