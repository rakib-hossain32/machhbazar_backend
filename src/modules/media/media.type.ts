import { z } from "zod";

export const mediaUploadPresignSchema = z
  .object({
    purpose: z.enum(["profile", "product", "review", "trace", "kyc", "dispute"]),
    resourceType: z.enum(["image", "video", "raw"]).default("image"),
    mimeType: z.enum([
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
      "application/pdf",
    ]),
    bytes: z.number().int().positive(),
  })
  .strict()
  .superRefine((value, context) => {
    const expectedResourceType = value.mimeType.startsWith("image/")
      ? "image"
      : value.mimeType === "video/mp4"
        ? "video"
        : "raw";

    if (value.resourceType !== expectedResourceType) {
      context.addIssue({
        code: "custom",
        path: ["resourceType"],
        message: "Resource type does not match MIME type",
      });
    }

    if (value.purpose === "profile" && expectedResourceType !== "image") {
      context.addIssue({
        code: "custom",
        path: ["mimeType"],
        message: "Profile media must be an image",
      });
    }
  });
export const mediaUploadCompleteSchema = z
  .object({ publicId: z.string().trim().min(3).max(500) })
  .strict();
export const mediaUploadDeleteSchema = z.object({ keys: z.array(z.string().trim().min(3).max(500)).min(1).max(20) });
export type MediaUploadPresignInput = z.infer<typeof mediaUploadPresignSchema>;
export type MediaUploadCompleteInput = z.infer<typeof mediaUploadCompleteSchema>;
export type MediaUploadDeleteInput = z.infer<typeof mediaUploadDeleteSchema>;
