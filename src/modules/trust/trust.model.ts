import mongoose, { Schema } from "mongoose";

const reviewSchema = new Schema(
  {
    customerId: { type: Schema.Types.ObjectId, required: true, index: true }, orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true }, sellerOrderId: { type: Schema.Types.ObjectId, ref: "SellerOrder", required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true }, sellerId: { type: Schema.Types.ObjectId, ref: "SellerProfile", required: true }, rating: { type: Number, required: true, min: 1, max: 5 },
    qualityRating: { type: Number, min: 1, max: 5 }, packagingRating: { type: Number, min: 1, max: 5 }, comment: { type: String, maxlength: 2000 }, images: { type: [String], default: [] },
    verifiedPurchase: { type: Boolean, required: true, default: true, immutable: true }, status: { type: String, enum: ["published", "pending", "hidden"], default: "published" },
  }, { timestamps: true },
);
reviewSchema.index({ customerId: 1, sellerOrderId: 1, productId: 1 }, { unique: true });

const disputeSchema = new Schema(
  {
    disputeNo: { type: String, required: true, unique: true }, orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true }, sellerOrderId: { type: Schema.Types.ObjectId, ref: "SellerOrder", required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, required: true, index: true }, sellerId: { type: Schema.Types.ObjectId, required: true, index: true },
    type: { type: String, enum: ["quality", "weight", "wrong_item", "missing_item", "late_delivery", "payment", "other"], required: true }, description: { type: String, required: true, maxlength: 3000 },
    customerEvidence: { type: [String], default: [] }, sellerResponse: String, sellerEvidence: { type: [String], default: [] }, requestedResolution: { type: String, enum: ["refund", "partial_refund", "replacement"], required: true },
    status: { type: String, enum: ["open", "seller_response_due", "under_review", "customer_action_due", "resolved", "rejected", "closed"], default: "seller_response_due", index: true },
    priority: { type: String, enum: ["normal", "high", "urgent"], default: "normal" }, slaDueAt: { type: Date, required: true, index: true }, resolution: Schema.Types.Mixed, resolvedBy: Schema.Types.ObjectId, resolvedAt: Date,
  }, { timestamps: true },
);
disputeSchema.index({ sellerOrderId: 1, customerId: 1, status: 1 });

export const Review = mongoose.models.Review || mongoose.model("Review", reviewSchema);
export const Dispute = mongoose.models.Dispute || mongoose.model("Dispute", disputeSchema);
