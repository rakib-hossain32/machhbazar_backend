import mongoose, { Schema, Types } from "mongoose";

export const MEDIA_ASSET_STATUSES = [
  "PENDING",
  "VERIFIED",
  "ATTACHED",
  "ORPHANED",
  "DELETED",
  "REJECTED",
] as const;

export type MediaAssetStatus = (typeof MEDIA_ASSET_STATUSES)[number];

export interface IMediaAsset {
  ownerId: Types.ObjectId;
  publicId: string;
  url?: string;
  resourceType: "image" | "video" | "raw";
  mimeType: string;
  declaredBytes: number;
  bytes?: number;
  width?: number;
  height?: number;
  status: MediaAssetStatus;
  purpose: "profile" | "product" | "review" | "trace" | "kyc" | "dispute";
  entityId?: Types.ObjectId;
  deliveryType: "upload" | "authenticated";
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const mediaAssetSchema = new Schema<IMediaAsset>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      required: true,
      immutable: true,
      index: true,
    },
    publicId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 500,
      immutable: true,
    },
    url: { type: String, trim: true, maxlength: 2_000 },
    resourceType: {
      type: String,
      enum: ["image", "video", "raw"],
      required: true,
      immutable: true,
    },
    mimeType: { type: String, required: true, immutable: true },
    declaredBytes: { type: Number, required: true, min: 1, immutable: true },
    bytes: { type: Number, min: 1 },
    width: { type: Number, min: 1, max: 20_000 },
    height: { type: Number, min: 1, max: 20_000 },
    status: {
      type: String,
      enum: MEDIA_ASSET_STATUSES,
      default: "PENDING",
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ["profile", "product", "review", "trace", "kyc", "dispute"],
      required: true,
      immutable: true,
    },
    entityId: Schema.Types.ObjectId,
    deliveryType: {
      type: String,
      enum: ["upload", "authenticated"],
      required: true,
      immutable: true,
    },
    expiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true, collection: "media_assets" },
);

mediaAssetSchema.index({ ownerId: 1, status: 1, createdAt: -1 });
mediaAssetSchema.index({ purpose: 1, entityId: 1, status: 1 });
mediaAssetSchema.index({ expiresAt: 1, status: 1 });

export const MediaAsset =
  mongoose.models.MediaAsset ||
  mongoose.model<IMediaAsset>("MediaAsset", mediaAssetSchema);
