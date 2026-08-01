import { z } from "zod";
import { objectIdSchema } from "../../shared/utils/domain";

export const checkoutSchema = z.object({ addressId: objectIdSchema, deliverySlotId: objectIdSchema, paymentMethod: z.enum(["cod", "mock"]).default("cod"), substitutionPolicy: z.record(z.string(), z.unknown()).optional() });
export const weightApprovalSchema = z.object({ approved: z.boolean(), reason: z.string().trim().max(500).optional() });
