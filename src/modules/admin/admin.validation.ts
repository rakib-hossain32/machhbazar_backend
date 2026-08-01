import { z } from "zod";
import { objectIdSchema } from "../../shared/utils/domain";

export const sellerDecisionSchema = z.object({
  decision: z.enum(["approved", "changes_requested", "rejected", "suspended"]),
  reason: z.string().trim().min(3).max(1000),
  commissionBps: z.number().int().min(0).max(10_000).optional(),
  verifiedDocumentIds: z.array(objectIdSchema).max(20).optional(),
});
export const productDecisionSchema = z.object({ decision: z.enum(["active", "rejected"]), reason: z.string().trim().min(3).max(1000) });
export const quarantineSchema = z.object({ quarantined: z.boolean(), reason: z.string().trim().min(3).max(1000) });
export const userStatusSchema = z.object({ status: z.enum(["ACTIVE", "SUSPENDED", "BLOCKED"]), reason: z.string().trim().min(3).max(1000) });

export const categorySchema = z.object({ nameBn: z.string().trim().min(1).max(100), nameEn: z.string().trim().min(1).max(100), slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), imageUrl: z.string().url().optional(), sortOrder: z.number().int().default(0), active: z.boolean().default(true) });
export const categoryUpdateSchema = categorySchema.partial();
export const speciesSchema = z.object({ categoryId: objectIdSchema, nameBn: z.string().trim().min(1).max(100), nameEn: z.string().trim().min(1).max(100), scientificName: z.string().trim().max(150).optional(), aliases: z.array(z.string().trim()).max(30).default([]), sourceTypes: z.array(z.enum(["river", "sea", "farm", "haor", "frozen"])).min(1), freshnessRuleKey: z.string().trim().min(1).max(100), imageUrl: z.string().url().optional(), active: z.boolean().default(true) });
export const speciesUpdateSchema = speciesSchema.partial();
