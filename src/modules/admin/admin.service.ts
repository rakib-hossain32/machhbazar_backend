import status from "http-status";
import mongoose, { Types } from "mongoose";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { getPagination } from "../../shared/utils/pagination";
import { AuditLog } from "../audit/audit.model";
import { Role } from "../auth/auth.constants";
import { getAuthCollections } from "../auth/auth.helper";
import type { IRequestUser } from "../auth/auth.type";
import { Category, FishLot, Species } from "../catalog/catalog.model";
import { Product } from "../product/product.model";
import { SellerProfile } from "../seller/seller.model";
import { Order, Refund, SellerOrder } from "../order/order.model";
import { Dispute } from "../trust/trust.model";

type AuditContext = { requestId?: string; reason: string };
const audit = (actor: IRequestUser, action: string, entityType: string, entityId: string, beforeSafe: unknown, afterSafe: unknown, context: AuditContext, session?: mongoose.ClientSession) =>
  AuditLog.create([{ actorId: actor.id, actorRole: actor.role, action, entityType, entityId, beforeSafe, afterSafe, reason: context.reason, requestId: context.requestId }], { session });

const getSellerApplications = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query as { page?: string; limit?: string });
  const filter: Record<string, unknown> = {};
  if (typeof query.status === "string") filter.verificationStatus = query.status;
  const [data, total] = await Promise.all([SellerProfile.find(filter).select("+documents.privateAssetKey").sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), SellerProfile.countDocuments(filter)]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const decideSeller = async (actor: IRequestUser, id: string, payload: { decision: string; reason: string; commissionBps?: number; verifiedDocumentIds?: string[] }, requestId?: string) => {
  const profile = await SellerProfile.findById(id).select("+documents.privateAssetKey");
  if (!profile) throw new AppError(status.NOT_FOUND, "Seller application not found", ErrorCode.RESOURCE_NOT_FOUND);
  const allowed: Record<string, string[]> = {
    submitted: ["approved", "changes_requested", "rejected"], approved: ["suspended"], suspended: ["approved"],
  };
  if (!allowed[profile.verificationStatus]?.includes(payload.decision)) throw new AppError(status.CONFLICT, "Invalid seller application transition", ErrorCode.INVALID_STATE_TRANSITION);
  if (payload.decision === "approved") {
    const verifiedIds = new Set(payload.verifiedDocumentIds || []);
    if (!profile.documents.length || profile.documents.some((document: { _id: unknown }) => !verifiedIds.has(String(document._id)))) {
      throw new AppError(status.UNPROCESSABLE_ENTITY, "Approval must explicitly verify every submitted document", ErrorCode.VALIDATION_ERROR);
    }
  }

  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const before = { verificationStatus: profile.verificationStatus, commissionBps: profile.commissionBps };
      profile.verificationStatus = payload.decision;
      if (payload.decision === "approved") profile.documents.forEach((document: { status: string }) => { document.status = "verified"; });
      if (payload.commissionBps !== undefined) profile.commissionBps = payload.commissionBps;
      if (payload.decision === "approved") { profile.approvedAt = new Date(); profile.approvedBy = actor.id; }
      await profile.save({ session });
      const { users } = await getAuthCollections();
      await users.updateOne({ _id: profile.userId }, { $set: { role: payload.decision === "approved" ? Role.SELLER : Role.CUSTOMER, updatedAt: new Date() } }, { session });
      if (payload.decision === "suspended") {
        await Product.updateMany(
          { sellerId: profile._id, status: "active" },
          { $set: { status: "paused" } },
          { session },
        );
      }
      await audit(actor, `seller.${payload.decision}`, "SellerProfile", String(profile._id), before, { verificationStatus: profile.verificationStatus, commissionBps: profile.commissionBps }, { reason: payload.reason, requestId }, session);
      return profile;
    });
  } finally { await session.endSession(); }
};

const decideProduct = async (actor: IRequestUser, id: string, payload: { decision: string; reason: string }, requestId?: string) => {
  if (!Types.ObjectId.isValid(id))
    throw new AppError(status.BAD_REQUEST, "Invalid product identifier", ErrorCode.VALIDATION_ERROR);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const product = await Product.findById(id).session(session);
      if (!product) throw new AppError(status.NOT_FOUND, "Product not found", ErrorCode.RESOURCE_NOT_FOUND);
      if (product.status !== "pending") throw new AppError(status.CONFLICT, "Only pending products can be moderated", ErrorCode.INVALID_STATE_TRANSITION);
      if (
        payload.decision === "active" &&
        !(await SellerProfile.exists({
          _id: product.sellerId,
          verificationStatus: "approved",
        }).session(session))
      ) {
        throw new AppError(
          status.CONFLICT,
          "Products from an unapproved seller cannot be activated",
          ErrorCode.INVALID_STATE_TRANSITION,
        );
      }
      const before = { status: product.status, moderationNote: product.moderationNote };
      product.status = payload.decision;
      product.moderationNote = payload.decision === "rejected" ? payload.reason : undefined;
      await product.save({ session });
      await audit(actor, `product.${payload.decision}`, "Product", String(product._id), before, { status: product.status, moderationNote: product.moderationNote }, { reason: payload.reason, requestId }, session);
      return product;
    });
  } finally {
    await session.endSession();
  }
};

const quarantineLot = async (actor: IRequestUser, id: string, payload: { quarantined: boolean; reason: string }, requestId?: string) => {
  const lot = await FishLot.findById(id);
  if (!lot) throw new AppError(status.NOT_FOUND, "Lot not found", ErrorCode.RESOURCE_NOT_FOUND);
  const next = payload.quarantined ? "quarantined" : (lot.availableGram > 0 ? "available" : "exhausted");
  const before = { status: lot.status };
  lot.status = next;
  await lot.save();
  await audit(actor, payload.quarantined ? "lot.quarantined" : "lot.released", "FishLot", String(lot._id), before, { status: next }, { reason: payload.reason, requestId });
  return lot;
};

const getUsers = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query as { page?: string; limit?: string });
  const { users } = await getAuthCollections();
  const filter: Record<string, unknown> = { isDeleted: { $ne: true } };
  if (typeof query.role === "string") filter.role = query.role;
  if (typeof query.status === "string") filter.status = query.status;
  const projection = { password: 0, passwordHash: 0 };
  const [data, total] = await Promise.all([users.find(filter, { projection }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(), users.countDocuments(filter)]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const setUserStatus = async (actor: IRequestUser, id: string, nextStatus: string, reason: string, requestId?: string) => {
  if (actor.id === id) throw new AppError(status.CONFLICT, "Admin cannot change their own status", ErrorCode.INVALID_STATE_TRANSITION);
  const { users } = await getAuthCollections();
  const user = await users.findOne({ _id: new mongoose.Types.ObjectId(id) });
  if (!user) throw new AppError(status.NOT_FOUND, "User not found", ErrorCode.RESOURCE_NOT_FOUND);
  await users.updateOne({ _id: user._id }, { $set: { status: nextStatus, updatedAt: new Date() } });
  await audit(actor, "user.status_changed", "User", id, { status: user.status }, { status: nextStatus }, { reason, requestId });
  return { id, status: nextStatus };
};

const createCategory = (payload: Record<string, unknown>) => Category.create(payload);
const updateCategory = async (id: string, payload: Record<string, unknown>) => {
  const result = await Category.findByIdAndUpdate(id, { $set: payload }, { new: true, runValidators: true });
  if (!result) throw new AppError(status.NOT_FOUND, "Category not found", ErrorCode.RESOURCE_NOT_FOUND);
  return result;
};
const createSpecies = async (payload: Record<string, unknown>) => {
  if (!(await Category.exists({ _id: payload.categoryId, active: true }))) throw new AppError(status.UNPROCESSABLE_ENTITY, "Active category not found", ErrorCode.VALIDATION_ERROR);
  return Species.create(payload);
};
const updateSpecies = async (id: string, payload: Record<string, unknown>) => {
  const result = await Species.findByIdAndUpdate(id, { $set: payload }, { new: true, runValidators: true });
  if (!result) throw new AppError(status.NOT_FOUND, "Species not found", ErrorCode.RESOURCE_NOT_FOUND);
  return result;
};
const getAuditLogs = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query as { page?: string; limit?: string });
  const filter: Record<string, unknown> = {};
  if (typeof query.entityType === "string") filter.entityType = query.entityType;
  if (typeof query.action === "string") filter.action = query.action;
  const [data, total] = await Promise.all([AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), AuditLog.countDocuments(filter)]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const getDashboard = async () => {
  const [users, sellers, activeProducts, activeLots, orders, openDisputes, refundLiability] = await Promise.all([
    (await getAuthCollections()).users.countDocuments({ isDeleted: { $ne: true } }), SellerProfile.countDocuments({ verificationStatus: "approved" }), Product.countDocuments({ status: "active" }),
    FishLot.countDocuments({ status: { $in: ["available", "reserved"] } }), Order.countDocuments(), Dispute.countDocuments({ status: { $nin: ["resolved", "rejected", "closed"] } }),
    Refund.aggregate([{ $match: { status: { $in: ["requested", "approved", "processing"] } } }, { $group: { _id: null, amount: { $sum: "$amountPaisa" } } }]),
  ]);
  return { users, approvedSellers: sellers, activeProducts, activeLots, orders, openDisputes, pendingRefundPaisa: refundLiability[0]?.amount || 0 };
};
const getProducts = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query as { page?: string; limit?: string }); const filter: Record<string, unknown> = {};
  if (typeof query.status === "string") filter.status = query.status;
  const [data, total] = await Promise.all([Product.find(filter).populate("sellerId", "shopName slug").sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Product.countDocuments(filter)]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const getOrders = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query as { page?: string; limit?: string }); const filter: Record<string, unknown> = {};
  if (typeof query.status === "string") filter.status = query.status;
  const [data, total] = await Promise.all([Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Order.countDocuments(filter)]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const getDisputes = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query as { page?: string; limit?: string }); const filter: Record<string, unknown> = {};
  if (typeof query.status === "string") filter.status = query.status;
  const [data, total] = await Promise.all([Dispute.find(filter).sort({ priority: -1, slaDueAt: 1 }).skip(skip).limit(limit).lean(), Dispute.countDocuments(filter)]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const resolveDispute = async (actor: IRequestUser, id: string, payload: { decision: "resolved" | "rejected"; reason: string; refundAmountPaisa?: number; method: "original" | "wallet" | "manual" }, requestId?: string) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const dispute = await Dispute.findOne({ _id: id, status: { $in: ["under_review", "seller_response_due", "customer_action_due"] } }).session(session);
      if (!dispute) throw new AppError(status.CONFLICT, "Dispute cannot be resolved in its current state", ErrorCode.INVALID_STATE_TRANSITION);
      const sellerOrder = await SellerOrder.findById(dispute.sellerOrderId).session(session);
      if (!sellerOrder) throw new AppError(status.NOT_FOUND, "Related seller order not found", ErrorCode.RESOURCE_NOT_FOUND);
      const maximumRefund = sellerOrder.subtotalFinalPaisa ?? sellerOrder.subtotalEstimatedPaisa;
      if ((payload.refundAmountPaisa || 0) > maximumRefund) throw new AppError(status.UNPROCESSABLE_ENTITY, "Refund exceeds seller order value", ErrorCode.VALIDATION_ERROR);
      dispute.status = payload.decision;
      dispute.resolution = { reason: payload.reason, refundAmountPaisa: payload.refundAmountPaisa || 0, method: payload.method };
      dispute.resolvedBy = actor.id; dispute.resolvedAt = new Date(); await dispute.save({ session });
      let refund;
      if (payload.decision === "resolved" && payload.refundAmountPaisa) {
        [refund] = await Refund.create([{ orderId: dispute.orderId, sellerOrderId: dispute.sellerOrderId, disputeId: dispute._id, amountPaisa: payload.refundAmountPaisa, reasonCode: "DISPUTE_RESOLUTION", method: payload.method, status: "requested" }], { session });
        await Order.updateOne({ _id: dispute.orderId }, { $set: { status: "refund_in_progress" }, $push: { timeline: { status: "refund_in_progress", at: new Date(), actorId: actor.id, note: payload.reason } } }, { session });
      }
      await audit(actor, `dispute.${payload.decision}`, "Dispute", String(dispute._id), { status: "under_review" }, { status: dispute.status, refundId: refund?._id }, { reason: payload.reason, requestId }, session);
      return { dispute, refund };
    });
  } finally { await session.endSession(); }
};
const approveRefund = async (actor: IRequestUser, id: string, approved: boolean, reason: string, requestId?: string) => {
  const refund = await Refund.findOne({ _id: id, status: "requested" });
  if (!refund) throw new AppError(status.CONFLICT, "Refund is not awaiting approval", ErrorCode.INVALID_STATE_TRANSITION);
  refund.status = approved ? "approved" : "failed";
  if (approved) refund.approvedBy = actor.id;
  await refund.save();
  await audit(actor, approved ? "refund.approved" : "refund.rejected", "Refund", String(refund._id), { status: "requested" }, { status: refund.status }, { reason, requestId });
  return refund;
};

export const adminService = { getDashboard, getSellerApplications, decideSeller, getProducts, decideProduct, quarantineLot, getUsers, setUserStatus, getOrders, getDisputes, resolveDispute, approveRefund, createCategory, updateCategory, createSpecies, updateSpecies, getAuditLogs };
