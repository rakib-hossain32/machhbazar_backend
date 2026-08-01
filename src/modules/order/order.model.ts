import mongoose, { Schema } from "mongoose";

const timelineSchema = new Schema({ status: { type: String, required: true }, at: { type: Date, required: true, default: Date.now }, actorId: Schema.Types.ObjectId, note: String }, { _id: false });
const orderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, required: true }, lotId: { type: Schema.Types.ObjectId, required: true }, productSnapshot: { type: Schema.Types.Mixed, required: true }, lotSnapshot: { type: Schema.Types.Mixed, required: true }, variantSnapshot: { type: Schema.Types.Mixed, required: true },
    requestedWeightGram: { type: Number, required: true, min: 1 }, packedWeightGram: { type: Number, min: 1 }, unitPricePerKgPaisa: { type: Number, required: true, min: 0 }, cutChargePaisa: { type: Number, required: true, min: 0 }, packagingChargePaisa: { type: Number, required: true, min: 0 },
    estimatedAmountPaisa: { type: Number, required: true, min: 0 }, finalAmountPaisa: { type: Number, min: 0 }, weightToleranceBps: { type: Number, required: true, min: 0, max: 10_000 },
    weightState: { type: String, enum: ["estimated", "packed", "customer_approval_required", "approved", "refunded"], default: "estimated" }, scaleProofUrl: String, packageProofUrl: String,
    weightHistory: [{ packedWeightGram: Number, finalAmountPaisa: Number, at: Date, actorId: Schema.Types.ObjectId }],
  }, { _id: true },
);
const orderSchema = new Schema(
  {
    orderNo: { type: String, required: true, unique: true }, customerId: { type: Schema.Types.ObjectId, required: true, index: true }, sellerOrderIds: [{ type: Schema.Types.ObjectId, ref: "SellerOrder" }],
    addressSnapshot: { type: Schema.Types.Mixed, required: true }, deliverySlotSnapshot: { type: Schema.Types.Mixed, required: true }, substitutionPolicySnapshot: Schema.Types.Mixed, currency: { type: String, enum: ["BDT"], default: "BDT" },
    subtotalEstimatedPaisa: { type: Number, required: true, min: 0 }, subtotalFinalPaisa: { type: Number, min: 0 }, deliveryFeePaisa: { type: Number, required: true, min: 0 }, discountPaisa: { type: Number, default: 0, min: 0 }, totalEstimatedPaisa: { type: Number, required: true, min: 0 }, totalFinalPaisa: { type: Number, min: 0 },
    paymentStatus: { type: String, enum: ["unpaid", "initiated", "paid", "partially_refunded", "refunded", "failed"], default: "unpaid" },
    status: { type: String, enum: ["pending_payment", "placed", "in_progress", "partially_completed", "completed", "cancelled", "refund_in_progress", "refunded"], required: true, index: true },
    timeline: { type: [timelineSchema], default: [] }, idempotencyKey: { type: String, required: true }, placedAt: Date,
  }, { timestamps: true },
);
orderSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ customerId: 1, createdAt: -1 });

const sellerOrderSchema = new Schema(
  {
    sellerOrderNo: { type: String, required: true, unique: true }, orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true }, customerId: { type: Schema.Types.ObjectId, required: true, index: true }, sellerId: { type: Schema.Types.ObjectId, ref: "SellerProfile", required: true, index: true },
    items: { type: [orderItemSchema], required: true }, status: { type: String, enum: ["placed", "accepted", "rejected", "preparing", "weight_finalized", "quality_checked", "ready_for_pickup", "out_for_delivery", "delivered", "cancelled", "refunded"], default: "placed", index: true },
    subtotalEstimatedPaisa: { type: Number, required: true, min: 0 }, subtotalFinalPaisa: { type: Number, min: 0 }, commissionBps: { type: Number, required: true, min: 0, max: 10_000 }, commissionPaisa: { type: Number, min: 0 }, sellerNetPaisa: Number,
    acceptanceDeadlineAt: { type: Date, required: true }, timeline: { type: [timelineSchema], default: [] },
  }, { timestamps: true, optimisticConcurrency: true },
);
sellerOrderSchema.index({ sellerId: 1, status: 1, createdAt: -1 });

const paymentSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true }, provider: { type: String, enum: ["cod", "mock", "sslcommerz", "bkash"], required: true }, providerTransactionId: String,
    idempotencyKey: { type: String, required: true, unique: true }, amountPaisa: { type: Number, required: true, min: 0 }, status: { type: String, enum: ["created", "pending", "authorized", "paid", "failed", "cancelled", "refunded"], required: true },
    providerPayloadSafe: Schema.Types.Mixed, webhookEventId: { type: String, unique: true, sparse: true }, paidAt: Date,
  }, { timestamps: true },
);

const refundSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true }, sellerOrderId: { type: Schema.Types.ObjectId, ref: "SellerOrder" }, paymentId: { type: Schema.Types.ObjectId, ref: "Payment" }, disputeId: { type: Schema.Types.ObjectId, ref: "Dispute" },
    amountPaisa: { type: Number, required: true, min: 1 }, reasonCode: { type: String, required: true }, method: { type: String, enum: ["original", "wallet", "manual"], required: true }, status: { type: String, enum: ["requested", "approved", "processing", "completed", "failed"], default: "requested" }, approvedBy: Schema.Types.ObjectId, providerRefundId: String,
  }, { timestamps: true },
);

export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);
export const SellerOrder = mongoose.models.SellerOrder || mongoose.model("SellerOrder", sellerOrderSchema);
export const Payment = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
export const Refund = mongoose.models.Refund || mongoose.model("Refund", refundSchema);
