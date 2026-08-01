import { z } from "zod";
export const mockWebhookSchema = z.object({ eventId: z.string().trim().min(8).max(200), transactionId: z.string().trim().min(3).max(200), orderNo: z.string().trim().min(5).max(100), amountPaisa: z.number().int().positive(), status: z.enum(["paid", "failed"]) });
