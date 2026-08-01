import { randomUUID } from "node:crypto";
import status from "http-status";
import { envVars } from "../../config/env";
import { cloudinaryUpload } from "../../config/media";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import type { MediaUploadDeleteInput, MediaUploadPresignInput } from "./media.type";

const ownerPrefix = (userId: string) => `machhbazar/users/${userId}/`;
const requireOwnedKey = (userId: string, key: string) => {
  if (!key.startsWith(ownerPrefix(userId))) throw new AppError(status.FORBIDDEN, "Media asset does not belong to the current user", ErrorCode.FORBIDDEN);
};
const createMediaPresign = async (userId: string, payload: MediaUploadPresignInput) => {
  const isPrivate = payload.purpose === "kyc" || payload.purpose === "dispute";
  const folder = `${ownerPrefix(userId)}${isPrivate ? "private" : "public"}/${payload.purpose}`;
  const publicId = randomUUID();
  const assetKey = `${folder}/${publicId}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const allowedFormats = payload.resourceType === "image" ? "jpg,jpeg,png,webp,avif" : payload.resourceType === "video" ? "mp4" : "pdf";
  if (!allowedFormats.split(",").includes(payload.originalExtension)) throw new AppError(status.UNPROCESSABLE_ENTITY, "File extension does not match resource type", ErrorCode.VALIDATION_ERROR);
  const deliveryType = isPrivate ? "authenticated" : "upload";
  const paramsToSign: Record<string, string | number> = { timestamp, folder, public_id: publicId, allowed_formats: allowedFormats, type: deliveryType };
  const signature = cloudinaryUpload.utils.api_sign_request(paramsToSign, envVars.CLOUDINARY.CLOUDINARY_API_SECRET);
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${envVars.CLOUDINARY.CLOUDINARY_CLOUD_NAME}/${payload.resourceType}/upload`,
    apiKey: envVars.CLOUDINARY.CLOUDINARY_API_KEY, timestamp, signature, folder, publicId, assetKey, deliveryType, allowedFormats: allowedFormats.split(","),
    visibility: isPrivate ? "private" : "public", maxBytes: isPrivate ? 10_000_000 : payload.purpose === "review" ? 3_000_000 : 5_000_000,
  };
};
const deleteMediaUploads = async (userId: string, payload: MediaUploadDeleteInput) => {
  const deleted: string[] = []; const failed: string[] = [];
  for (const key of payload.keys) {
    requireOwnedKey(userId, key);
    try {
      const resourceTypes: Array<"image" | "video" | "raw"> = ["image", "video", "raw"];
      let removed = false;
      for (const resourceType of resourceTypes) {
        const result = await cloudinaryUpload.uploader.destroy(key, { resource_type: resourceType, invalidate: true });
        if (result.result === "ok") { removed = true; break; }
      }
      (removed ? deleted : failed).push(key);
    } catch { failed.push(key); }
  }
  return { deleted, failed };
};
export const mediaService = { createMediaPresign, deleteMediaUploads };
