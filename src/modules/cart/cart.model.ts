import mongoose, { Schema } from "mongoose";

const cartItemSchema = new Schema(
  {
    itemKey: { type: String, required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    lotId: { type: Schema.Types.ObjectId, ref: "FishLot", required: true },
    variantCode: { type: String, required: true, uppercase: true },
    requestedWeightGram: { type: Number, required: true, min: 1 },
    allowSubstitution: { type: Boolean, default: false },
    substitutionPolicy: Schema.Types.Mixed,
    addedUnitPricePerKgPaisa: { type: Number, required: true, min: 0 },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);
const cartSchema = new Schema(
  {
    userId: Schema.Types.ObjectId,
    sessionId: String,
    currency: { type: String, enum: ["BDT"], default: "BDT" },
    items: { type: [cartItemSchema], default: [] },
    expiresAt: Date,
  },
  { timestamps: true },
);
cartSchema.index(
  { userId: 1 },
  {
    name: "cart_user_unique",
    unique: true,
    partialFilterExpression: { userId: { $type: "objectId" } },
  },
);
cartSchema.index(
  { sessionId: 1 },
  {
    name: "cart_session_unique",
    unique: true,
    partialFilterExpression: { sessionId: { $type: "string" } },
  },
);
cartSchema.index(
  { expiresAt: 1 },
  { name: "cart_expiry_ttl", expireAfterSeconds: 0 },
);

export const Cart = mongoose.models.Cart || mongoose.model("Cart", cartSchema);
