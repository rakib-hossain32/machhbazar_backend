import mongoose, { Schema } from "mongoose";

const addressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    label: { type: String, enum: ["home", "work", "other"], required: true },
    recipientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    division: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    postalCode: String,
    details: { type: String, required: true, trim: true },
    landmark: String,
    geo: { type: { type: String, enum: ["Point"] }, coordinates: [Number] },
    deliveryZoneId: { type: Schema.Types.ObjectId, ref: "DeliveryZone" },
    isDefault: { type: Boolean, default: false },
    archivedAt: Date,
  },
  { timestamps: true },
);
addressSchema.index({ userId: 1, archivedAt: 1 });

export const Address = mongoose.models.Address || mongoose.model("Address", addressSchema);
