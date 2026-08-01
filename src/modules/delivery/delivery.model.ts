import mongoose, { Schema } from "mongoose";

const deliveryZoneSchema = new Schema(
  {
    name: { type: String, required: true, trim: true }, code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    areas: { type: [String], default: [] }, geoBoundary: Schema.Types.Mixed,
    baseFeePaisa: { type: Number, required: true, min: 0 }, freeDeliveryThresholdPaisa: { type: Number, min: 0 }, active: { type: Boolean, default: true, index: true },
  }, { timestamps: true },
);
const deliverySlotSchema = new Schema(
  {
    zoneId: { type: Schema.Types.ObjectId, ref: "DeliveryZone", required: true, index: true }, date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    startMinute: { type: Number, required: true, min: 0, max: 1439 }, endMinute: { type: Number, required: true, min: 1, max: 1440 },
    capacity: { type: Number, required: true, min: 1 }, bookedCount: { type: Number, default: 0, min: 0 }, reservedCount: { type: Number, default: 0, min: 0 },
    cutoffAt: { type: Date, required: true }, active: { type: Boolean, default: true, index: true },
  }, { timestamps: true },
);
deliverySlotSchema.index({ zoneId: 1, date: 1, startMinute: 1 }, { unique: true });

export const DeliveryZone = mongoose.models.DeliveryZone || mongoose.model("DeliveryZone", deliveryZoneSchema);
export const DeliverySlot = mongoose.models.DeliverySlot || mongoose.model("DeliverySlot", deliverySlotSchema);
