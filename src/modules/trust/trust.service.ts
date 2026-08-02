import status from "http-status";
import mongoose from "mongoose";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { getPagination } from "../../shared/utils/pagination";
import { makePublicNumber } from "../../shared/utils/domain";
import type { IRequestUser } from "../auth/auth.type";
import { Role } from "../auth/auth.constants";
import { Product } from "../product/product.model";
import { Order, Refund, SellerOrder } from "../order/order.model";
import { SellerProfile } from "../seller/seller.model";
import { sellerService } from "../seller/seller.service";
import { Dispute, Review } from "./trust.model";

const recalculateRatings = async (productId: mongoose.Types.ObjectId, sellerId: mongoose.Types.ObjectId, session: mongoose.ClientSession) => {
  const [productRating] = await Review.aggregate([{ $match: { productId, status: "published" } }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }]).session(session);
  const [sellerRating] = await Review.aggregate([{ $match: { sellerId, status: "published" } }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }]).session(session);
  await Product.updateOne({ _id: productId }, { $set: { ratingAverage: productRating?.average || 0, ratingCount: productRating?.count || 0 } }, { session });
  await SellerProfile.updateOne({ _id: sellerId }, { $set: { ratingAverage: sellerRating?.average || 0, ratingCount: sellerRating?.count || 0 } }, { session });
};

const createReview = async (user: IRequestUser, payload: { sellerOrderId: string; productId: string } & Record<string, unknown>) => {
  const sellerOrder = await SellerOrder.findOne({ _id: payload.sellerOrderId, customerId: user.id, status: "delivered", "items.productId": payload.productId });
  if (!sellerOrder) throw new AppError(status.UNPROCESSABLE_ENTITY, "Only delivered verified purchases can be reviewed", ErrorCode.VALIDATION_ERROR);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const [review] = await Review.create([{ ...payload, customerId: user.id, orderId: sellerOrder.orderId, sellerId: sellerOrder.sellerId, verifiedPurchase: true }], { session });
      await recalculateRatings(review.productId, review.sellerId, session);
      return review;
    });
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) throw new AppError(status.CONFLICT, "This purchase has already been reviewed", ErrorCode.DUPLICATE_REQUEST);
    throw error;
  } finally { await session.endSession(); }
};
const updateReview = async (user: IRequestUser, id: string, payload: Record<string, unknown>) => {
  const review = await Review.findOne({ _id: id, customerId: user.id });
  if (!review) throw new AppError(status.NOT_FOUND, "Review not found", ErrorCode.RESOURCE_NOT_FOUND);
  if (Date.now() - review.createdAt.getTime() > 7 * 24 * 60 * 60 * 1000) throw new AppError(status.CONFLICT, "Review edit window has expired", ErrorCode.INVALID_STATE_TRANSITION);
  review.set(payload); await review.save(); return review;
};

const createDispute = async (user: IRequestUser, payload: { sellerOrderId: string } & Record<string, unknown>) => {
  const sellerOrder = await SellerOrder.findOne({ _id: payload.sellerOrderId, customerId: user.id, status: "delivered" });
  if (!sellerOrder) throw new AppError(status.UNPROCESSABLE_ENTITY, "Only delivered orders are eligible for dispute", ErrorCode.VALIDATION_ERROR);
  const deliveredEvent = [...sellerOrder.timeline].reverse().find((entry: { status: string }) => entry.status === "delivered");
  if (!deliveredEvent || Date.now() - deliveredEvent.at.getTime() > 48 * 60 * 60 * 1000) throw new AppError(status.CONFLICT, "Dispute window has expired", ErrorCode.INVALID_STATE_TRANSITION);
  const open = await Dispute.exists({ sellerOrderId: sellerOrder._id, customerId: user.id, status: { $nin: ["resolved", "rejected", "closed"] } });
  if (open) throw new AppError(status.CONFLICT, "An active dispute already exists for this seller order", ErrorCode.DUPLICATE_REQUEST);
  return Dispute.create({ ...payload, disputeNo: makePublicNumber("DSP"), orderId: sellerOrder.orderId, customerId: user.id, sellerId: sellerOrder.sellerId, status: "seller_response_due", slaDueAt: new Date(Date.now() + 24 * 60 * 60 * 1000), priority: "normal" });
};
const getDisputes = async (user: IRequestUser, query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query as { page?: string; limit?: string });
  const filter: Record<string, unknown> = {};
  if (user.role === Role.CUSTOMER) filter.customerId = user.id;
  else if (user.role === Role.SELLER) filter.sellerId = (await sellerService.requireApprovedSeller(user))._id;
  if (typeof query.status === "string") filter.status = query.status;
  const [data, total] = await Promise.all([Dispute.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Dispute.countDocuments(filter)]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const getDispute = async (user: IRequestUser, disputeNo: string) => {
  const filter: Record<string, unknown> = { disputeNo };
  if (user.role === Role.CUSTOMER) filter.customerId = user.id;
  else if (user.role === Role.SELLER) filter.sellerId = (await sellerService.requireApprovedSeller(user))._id;
  const dispute = await Dispute.findOne(filter).lean();
  if (!dispute) throw new AppError(status.NOT_FOUND, "Dispute not found", ErrorCode.RESOURCE_NOT_FOUND);
  return dispute;
};
const respond = async (user: IRequestUser, id: string, response: string, evidence: string[]) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const dispute = await Dispute.findOne({ _id: id, sellerId: seller._id, status: "seller_response_due" });
  if (!dispute) throw new AppError(status.CONFLICT, "Dispute is not awaiting this seller response", ErrorCode.INVALID_STATE_TRANSITION);
  dispute.sellerResponse = response; dispute.sellerEvidence = evidence; dispute.status = "under_review"; await dispute.save(); return dispute;
};
const getRefunds = async (user: IRequestUser) => {
  const orderIds = await Order.distinct("_id", { customerId: user.id });
  return Refund.find({ orderId: { $in: orderIds } }).sort({ createdAt: -1 }).lean();
};
export const trustService = { createReview, updateReview, createDispute, getDisputes, getDispute, respond, getRefunds };
