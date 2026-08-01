import mongoose, { Schema } from "mongoose";

const auditLogSchema = new Schema(
  {
    actorId: Schema.Types.ObjectId,
    actorRole: String,
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    beforeSafe: Schema.Types.Mixed,
    afterSafe: Schema.Types.Mixed,
    reason: String,
    requestId: String,
    ipHash: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

export const AuditLog = mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
