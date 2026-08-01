import mongoose, { Schema } from "mongoose";

const traceEventSchema = new Schema(
  {
    lotId: { type: Schema.Types.ObjectId, ref: "FishLot", required: true, index: true },
    eventType: { type: String, required: true, enum: ["harvested", "caught", "landed", "received", "quality_checked", "stored", "processed", "packed", "dispatched", "delivered", "corrected"] },
    occurredAt: { type: Date, required: true },
    recordedAt: { type: Date, required: true, default: Date.now },
    actorId: { type: Schema.Types.ObjectId, required: true },
    actorRole: { type: String, required: true },
    verificationLevel: { type: Number, enum: [0, 1, 2, 3, 4], required: true },
    location: Schema.Types.Mixed,
    temperatureCelsius: Number,
    quantityGram: { type: Number, min: 0 },
    evidence: [{ type: { type: String, enum: ["image", "video", "document"] }, publicUrl: String, privateAssetKey: { type: String, select: false } }],
    publicNote: String,
    privateNote: { type: String, select: false },
    correctsEventId: { type: Schema.Types.ObjectId, ref: "TraceEvent" },
    hash: String,
  },
  { timestamps: false },
);
traceEventSchema.index({ lotId: 1, occurredAt: 1, recordedAt: 1 });

const inventoryMovementSchema = new Schema(
  {
    lotId: { type: Schema.Types.ObjectId, ref: "FishLot", required: true, index: true },
    sellerId: { type: Schema.Types.ObjectId, ref: "SellerProfile", required: true, index: true },
    sellerOrderId: { type: Schema.Types.ObjectId, ref: "SellerOrder" },
    type: { type: String, required: true, enum: ["initial", "reserve", "release", "pack", "sell", "waste", "adjustment"] },
    quantityGram: { type: Number, required: true },
    balanceAfter: { availableGram: Number, reservedGram: Number, packedGram: Number, soldGram: Number, wasteGram: Number },
    reason: String,
    actorId: { type: Schema.Types.ObjectId, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const TraceEvent = mongoose.models.TraceEvent || mongoose.model("TraceEvent", traceEventSchema);
export const InventoryMovement = mongoose.models.InventoryMovement || mongoose.model("InventoryMovement", inventoryMovementSchema);
