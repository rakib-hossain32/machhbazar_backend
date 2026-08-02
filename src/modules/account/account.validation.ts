import { z } from "zod";
import { objectIdSchema } from "../../shared/utils/domain";

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    imagePublicId: z.string().trim().min(3).max(500).optional(),
  })
  .strict()
  .refine(
    (value) => Object.keys(value).length > 0,
    "At least one field is required",
  );
export const addressSchema = z.object({
  label: z.enum(["home", "work", "other"]), recipientName: z.string().trim().min(2).max(100), phone: z.string().trim().regex(/^\+?8801[3-9]\d{8}$/),
  division: z.string().trim().min(2).max(100), district: z.string().trim().min(2).max(100), area: z.string().trim().min(2).max(150), postalCode: z.string().trim().max(20).optional(),
  details: z.string().trim().min(5).max(500), landmark: z.string().trim().max(200).optional(), deliveryZoneId: objectIdSchema.optional(), isDefault: z.boolean().default(false),
});
export const addressUpdateSchema = addressSchema.partial().refine((value) => Object.keys(value).length > 0, "At least one field is required");
