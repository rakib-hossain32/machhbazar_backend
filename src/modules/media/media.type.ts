import { z } from "zod";

export const mediaUploadPresignSchema = z.object({
  purpose: z.enum(["product", "review", "trace", "kyc", "dispute"]),
  resourceType: z.enum(["image", "video", "raw"]).default("image"),
  originalExtension: z.enum(["jpg", "jpeg", "png", "webp", "avif", "pdf", "mp4"]),
});
export const mediaUploadDeleteSchema = z.object({ keys: z.array(z.string().trim().min(3).max(500)).min(1).max(20) });
export type MediaUploadPresignInput = z.infer<typeof mediaUploadPresignSchema>;
export type MediaUploadDeleteInput = z.infer<typeof mediaUploadDeleteSchema>;
