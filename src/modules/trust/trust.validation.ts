import { z } from "zod";
import { objectIdSchema } from "../../shared/utils/domain";

export const reviewSchema = z.object({ sellerOrderId: objectIdSchema, productId: objectIdSchema, rating: z.number().int().min(1).max(5), qualityRating: z.number().int().min(1).max(5).optional(), packagingRating: z.number().int().min(1).max(5).optional(), comment: z.string().trim().max(2000).optional(), images: z.array(z.string().url()).max(8).default([]) });
export const reviewUpdateSchema = reviewSchema.omit({ sellerOrderId: true, productId: true }).partial().refine((value) => Object.keys(value).length > 0, "At least one field is required");
export const disputeSchema = z.object({ sellerOrderId: objectIdSchema, type: z.enum(["quality", "weight", "wrong_item", "missing_item", "late_delivery", "payment", "other"]), description: z.string().trim().min(10).max(3000), customerEvidence: z.array(z.string().url()).min(1).max(10), requestedResolution: z.enum(["refund", "partial_refund", "replacement"]) });
export const disputeResponseSchema = z.object({ response: z.string().trim().min(10).max(3000), evidence: z.array(z.string().url()).max(10).default([]) });
export const disputeResolutionSchema = z.object({ decision: z.enum(["resolved", "rejected"]), reason: z.string().trim().min(10).max(2000), refundAmountPaisa: z.number().int().positive().optional(), method: z.enum(["original", "wallet", "manual"]).default("manual") }).superRefine((value, ctx) => { if (value.decision === "rejected" && value.refundAmountPaisa) ctx.addIssue({ code: "custom", path: ["refundAmountPaisa"], message: "Rejected dispute cannot create a refund" }); });
export const refundApprovalSchema = z.object({ approved: z.boolean(), reason: z.string().trim().min(3).max(1000) });
