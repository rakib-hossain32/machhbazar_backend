import { randomUUID } from "node:crypto";
import status from "http-status";
import { Types } from "mongoose";
import { envVars } from "../../config/env";
import { cloudinaryUpload } from "../../config/media";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { MediaAsset } from "./media.model";
import type {
  MediaUploadCompleteInput,
  MediaUploadDeleteInput,
  MediaUploadPresignInput,
} from "./media.type";

const PROFILE_IMAGE_BYTES = 2 * 1024 * 1024;
const PROFILE_IMAGE_SIZE = 512;
const PENDING_UPLOAD_LIFETIME_MS = 60 * 60 * 1000;

const mimeConfig = {
  "image/jpeg": { resourceType: "image", format: "jpg" },
  "image/png": { resourceType: "image", format: "png" },
  "image/webp": { resourceType: "image", format: "webp" },
  "video/mp4": { resourceType: "video", format: "mp4" },
  "application/pdf": { resourceType: "raw", format: "pdf" },
} as const;

const imageMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;
const ownerPrefix = (userId: string) => `machhbazar/users/${userId}/`;

const getMaxBytes = (purpose: MediaUploadPresignInput["purpose"]) => {
  if (purpose === "profile") return PROFILE_IMAGE_BYTES;
  if (purpose === "review") return 3 * 1024 * 1024;
  if (purpose === "kyc" || purpose === "dispute") return 10 * 1024 * 1024;
  return 5 * 1024 * 1024;
};

const createMediaPresign = async (
  userId: string,
  payload: MediaUploadPresignInput,
) => {
  const config = mimeConfig[payload.mimeType];
  const maxBytes = getMaxBytes(payload.purpose);

  if (config.resourceType !== payload.resourceType) {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "MIME type does not match the requested resource type",
      ErrorCode.VALIDATION_ERROR,
    );
  }

  if (
    payload.purpose === "profile" &&
    !imageMimeTypes.includes(payload.mimeType as (typeof imageMimeTypes)[number])
  ) {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Profile media must be a JPG, PNG, or WebP image",
      ErrorCode.VALIDATION_ERROR,
    );
  }

  if (payload.bytes > maxBytes) {
    throw new AppError(
      413,
      "File exceeds the allowed upload size",
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const isPrivate = payload.purpose === "kyc" || payload.purpose === "dispute";
  const folder = `${ownerPrefix(userId)}${isPrivate ? "private" : "public"}/${payload.purpose}`;
  const publicId = randomUUID();
  const assetPublicId = `${folder}/${publicId}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const uploadType = isPrivate ? "authenticated" : "upload";
  const allowedFormats =
    payload.resourceType === "image" ? "jpg,png,webp" : config.format;
  const transformation =
    payload.purpose === "profile"
      ? `c_fill,g_auto,h_${PROFILE_IMAGE_SIZE},w_${PROFILE_IMAGE_SIZE}/fl_strip_profile/q_auto:good`
      : "fl_strip_profile";
  const params: Record<string, string | number> = {
    timestamp,
    public_id: publicId,
    folder,
    type: uploadType,
    allowed_formats: allowedFormats,
    ...(payload.resourceType === "image" ? { transformation } : {}),
  };
  const signature = cloudinaryUpload.utils.api_sign_request(
    params,
    envVars.CLOUDINARY.CLOUDINARY_API_SECRET,
  );
  const expiresAt = new Date(Date.now() + PENDING_UPLOAD_LIFETIME_MS);

  await MediaAsset.create({
    ownerId: new Types.ObjectId(userId),
    publicId: assetPublicId,
    resourceType: payload.resourceType,
    mimeType: payload.mimeType,
    declaredBytes: payload.bytes,
    status: "PENDING",
    purpose: payload.purpose,
    deliveryType: uploadType,
    expiresAt,
  });

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${envVars.CLOUDINARY.CLOUDINARY_CLOUD_NAME}/${payload.resourceType}/upload`,
    apiKey: envVars.CLOUDINARY.CLOUDINARY_API_KEY,
    timestamp,
    signature,
    publicId,
    assetPublicId,
    folder,
    uploadType,
    allowedFormats,
    transformation: payload.resourceType === "image" ? transformation : undefined,
    maxBytes,
    allowedMimeTypes:
      payload.resourceType === "image"
        ? [...imageMimeTypes]
        : [payload.mimeType],
    expiresAt: expiresAt.toISOString(),
  };
};

const completeMediaUpload = async (
  userId: string,
  payload: MediaUploadCompleteInput,
) => {
  const asset = await MediaAsset.findOne({
    ownerId: new Types.ObjectId(userId),
    publicId: payload.publicId,
    status: "PENDING",
    expiresAt: { $gt: new Date() },
  });

  if (!asset) {
    throw new AppError(
      status.NOT_FOUND,
      "Pending upload was not found or has expired",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  }

  let remote: Record<string, unknown>;
  try {
    remote = (await cloudinaryUpload.api.resource(asset.publicId, {
      resource_type: asset.resourceType,
      type: asset.deliveryType,
    })) as Record<string, unknown>;
  } catch {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Uploaded asset could not be verified in Cloudinary",
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const remoteFormat =
    typeof remote.format === "string" ? remote.format.toLowerCase() : "";
  const actualMimeType =
    asset.resourceType === "image"
      ? remoteFormat === "jpg"
        ? "image/jpeg"
        : `image/${remoteFormat}`
      : asset.resourceType === "video"
        ? `video/${remoteFormat}`
        : remoteFormat === "pdf"
          ? "application/pdf"
          : "";
  const remoteBytes = typeof remote.bytes === "number" ? remote.bytes : 0;
  const remoteWidth = typeof remote.width === "number" ? remote.width : undefined;
  const remoteHeight = typeof remote.height === "number" ? remote.height : undefined;
  const secureUrl = typeof remote.secure_url === "string" ? remote.secure_url : "";
  const remotePublicId = typeof remote.public_id === "string" ? remote.public_id : "";
  const maxBytes = getMaxBytes(asset.purpose);
  const profileDimensionsAreValid =
    asset.purpose !== "profile" ||
    (remoteWidth === PROFILE_IMAGE_SIZE && remoteHeight === PROFILE_IMAGE_SIZE);
  const uploadIsValid =
    remotePublicId === asset.publicId &&
    actualMimeType === asset.mimeType &&
    remoteBytes > 0 &&
    remoteBytes <= maxBytes &&
    secureUrl.startsWith(
      `https://res.cloudinary.com/${envVars.CLOUDINARY.CLOUDINARY_CLOUD_NAME}/`,
    ) &&
    profileDimensionsAreValid;

  if (!uploadIsValid) {
    await cloudinaryUpload.uploader
      .destroy(asset.publicId, {
        resource_type: asset.resourceType,
        type: asset.deliveryType,
        invalidate: true,
      })
      .catch(() => undefined);
    asset.status = "REJECTED";
    await asset.save();
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Uploaded file does not match its authorization",
      ErrorCode.VALIDATION_ERROR,
    );
  }

  asset.url =
    asset.deliveryType === "authenticated"
      ? cloudinaryUpload.url(asset.publicId, {
          type: "authenticated",
          secure: true,
          sign_url: true,
        })
      : secureUrl;
  asset.bytes = remoteBytes;
  asset.width = remoteWidth;
  asset.height = remoteHeight;
  asset.status = "VERIFIED";
  await asset.save();

  return {
    publicId: asset.publicId,
    url: asset.url,
    resourceType: asset.resourceType,
    mimeType: asset.mimeType,
    bytes: asset.bytes,
    width: asset.width,
    height: asset.height,
  };
};

const destroyAsset = async (asset: {
  publicId: string;
  resourceType: "image" | "video" | "raw";
  deliveryType: "upload" | "authenticated";
}) => {
  await cloudinaryUpload.uploader.destroy(asset.publicId, {
    resource_type: asset.resourceType,
    type: asset.deliveryType,
    invalidate: true,
  });
};

const deleteMediaUploads = async (
  userId: string,
  payload: MediaUploadDeleteInput,
) => {
  const deleted: string[] = [];
  const failed: string[] = [];

  for (const key of [...new Set(payload.keys)]) {
    const asset = await MediaAsset.findOne({
      ownerId: new Types.ObjectId(userId),
      publicId: key,
      status: { $in: ["PENDING", "VERIFIED"] },
    });

    if (!asset) {
      failed.push(key);
      continue;
    }

    try {
      await destroyAsset(asset);
      asset.status = "DELETED";
      await asset.save();
      deleted.push(key);
    } catch {
      failed.push(key);
    }
  }

  return { deleted, failed };
};

const deleteOrphanedMediaAsset = async (userId: string, publicId: string) => {
  const asset = await MediaAsset.findOne({
    ownerId: new Types.ObjectId(userId),
    publicId,
    status: "ORPHANED",
  });
  if (!asset) return;

  await destroyAsset(asset);
  asset.status = "DELETED";
  await asset.save();
};

const cleanupExpiredMediaAssets = async () => {
  const assets = await MediaAsset.find({
    status: { $in: ["PENDING", "VERIFIED", "ORPHANED"] },
    expiresAt: { $lte: new Date() },
  }).limit(100);

  for (const asset of assets) {
    try {
      await destroyAsset(asset);
      asset.status = "DELETED";
    } catch {
      asset.status = "REJECTED";
    }
    await asset.save();
  }
};

export const mediaService = {
  createMediaPresign,
  completeMediaUpload,
  deleteMediaUploads,
  deleteOrphanedMediaAsset,
  cleanupExpiredMediaAssets,
};
