import { z } from "zod";
import { objectIdSchema, positiveInteger } from "../../shared/utils/domain";

export const rejectOrderSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});
export const sellerOrderStatusSchema = z.object({
  status: z.enum([
    "preparing",
    "quality_checked",
    "ready_for_pickup",
    "out_for_delivery",
    "delivered",
  ]),
  note: z.string().trim().max(500).optional(),
});
export const packedWeightSchema = z.object({
  items: z
    .array(
      z.object({
        itemId: objectIdSchema,
        packedWeightGram: positiveInteger,
        scaleProofUrl: z.string().url().optional(),
        packageProofUrl: z.string().url().optional(),
      }),
    )
    .min(1)
    .max(100),
});
