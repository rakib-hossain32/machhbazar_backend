import { z } from "zod";
import { objectIdSchema } from "../../shared/utils/domain";

const sellerDocument = z.object({
  type: z.string().trim().min(2).max(50),
  privateAssetKey: z.string().trim().min(3).max(500),
});

export const sellerApplicationSchema = z.object({
  shopName: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  logoUrl: z.string().url().optional(),
  bannerUrl: z.string().url().optional(),
  description: z.string().trim().max(2000).optional(),
  businessType: z.enum(["farmer", "fisher", "wholesaler", "retailer"]),
  businessAddress: z.record(z.string(), z.unknown()),
  serviceZones: z.array(objectIdSchema).max(50).default([]),
  documents: z.array(sellerDocument).max(20).default([]),
  payoutProfile: z.object({
    method: z.enum(["bank", "bkash", "nagad"]).optional(),
    maskedAccount: z.string().trim().max(100).optional(),
  }).optional(),
});

export const sellerProfileUpdateSchema = sellerApplicationSchema
  .pick({ logoUrl: true, bannerUrl: true, description: true, businessAddress: true, serviceZones: true, payoutProfile: true })
  .partial();
