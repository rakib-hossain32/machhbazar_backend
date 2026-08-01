import { z } from "zod";
import { objectIdSchema } from "../../shared/utils/domain";

export const deliveryZoneSchema = z.object({ name: z.string().trim().min(2).max(100), code: z.string().trim().min(2).max(30), areas: z.array(z.string().trim().min(2).max(100)).max(100), baseFeePaisa: z.number().int().nonnegative(), freeDeliveryThresholdPaisa: z.number().int().nonnegative().optional(), active: z.boolean().default(true) });
export const deliveryZoneUpdateSchema = deliveryZoneSchema.partial();
const deliverySlotBaseSchema = z.object({ zoneId: objectIdSchema, date: z.string().date(), startMinute: z.number().int().min(0).max(1439), endMinute: z.number().int().min(1).max(1440), capacity: z.number().int().positive(), cutoffAt: z.coerce.date(), active: z.boolean().default(true) });
export const deliverySlotSchema = deliverySlotBaseSchema.refine((value) => value.endMinute > value.startMinute, { path: ["endMinute"], message: "Slot must end after it starts" });
export const deliverySlotUpdateSchema = deliverySlotBaseSchema.omit({ zoneId: true, date: true, startMinute: true }).partial();
