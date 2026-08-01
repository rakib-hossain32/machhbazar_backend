import mongoose, { Schema } from "mongoose";

const documentSchema = new Schema(
  {
    type: { type: String, required: true },
    privateAssetKey: { type: String, required: true, select: false },
    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    note: String,
  },
  { _id: true },
);

const sellerProfileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      required: true,
      unique: true,
      index: true,
    },
    shopName: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    logoUrl: String,
    bannerUrl: String,
    description: String,
    businessType: {
      type: String,
      required: true,
      enum: ["farmer", "fisher", "wholesaler", "retailer"],
    },
    businessAddress: { type: Schema.Types.Mixed, required: true },
    serviceZones: [{ type: Schema.Types.ObjectId, ref: "DeliveryZone" }],
    verificationStatus: {
      type: String,
      enum: [
        "draft",
        "submitted",
        "changes_requested",
        "approved",
        "rejected",
        "suspended",
      ],
      default: "draft",
      index: true,
    },
    documents: { type: [documentSchema], default: [] },
    commissionBps: { type: Number, default: 1000, min: 0, max: 10_000 },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    onTimeFulfillmentRate: { type: Number, default: 100, min: 0, max: 100 },
    payoutProfile: {
      method: { type: String, enum: ["bank", "bkash", "nagad"] },
      maskedAccount: String,
      verificationStatus: { type: String, default: "unverified" },
    },
    approvedAt: Date,
    approvedBy: Schema.Types.ObjectId,
  },
  { timestamps: true, optimisticConcurrency: true },
);

export const SellerProfile =
  mongoose.models.SellerProfile ||
  mongoose.model("SellerProfile", sellerProfileSchema);
