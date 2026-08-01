import status from "http-status";
import mongoose from "mongoose";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { getPagination } from "../../shared/utils/pagination";
import type { IRequestUser } from "../auth/auth.type";
import { FishLot } from "../catalog/catalog.model";
import { DeliverySlot } from "../delivery/delivery.model";
import { InventoryMovement } from "../trace/trace.model";
import { Order, Payment, SellerOrder } from "./order.model";

const getOrders = async (user: IRequestUser, query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query as { page?: string; limit?: string });
  const filter: Record<string, unknown> = { customerId: user.id };
  if (typeof query.status === "string") filter.status = query.status;
  const [data, total] = await Promise.all([Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Order.countDocuments(filter)]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};
const getOrder = async (user: IRequestUser, orderNo: string) => {
  const order = await Order.findOne({ orderNo, customerId: user.id }).populate("sellerOrderIds").lean();
  if (!order) throw new AppError(status.NOT_FOUND, "Order not found", ErrorCode.RESOURCE_NOT_FOUND);
  return order;
};
const getInvoice = async (user: IRequestUser, orderNo: string) => {
  const order = await getOrder(user, orderNo);
  const payment = await Payment.findOne({ orderId: order._id }).select("provider amountPaisa status paidAt").lean();
  return { order, payment, issuedAt: new Date(), currency: "BDT" };
};

const cancelOrder = async (user: IRequestUser, orderNo: string, reason: string) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const order = await Order.findOne({ orderNo, customerId: user.id, status: { $in: ["placed", "pending_payment"] } }).session(session);
      if (!order) throw new AppError(status.CONFLICT, "Order cannot be cancelled", ErrorCode.INVALID_STATE_TRANSITION);
      const sellerOrders = await SellerOrder.find({ _id: { $in: order.sellerOrderIds } }).session(session);
      if (sellerOrders.some((entry) => entry.status !== "placed")) throw new AppError(status.CONFLICT, "Order cannot be cancelled after seller processing starts", ErrorCode.INVALID_STATE_TRANSITION);
      for (const sellerOrder of sellerOrders) {
        for (const item of sellerOrder.items) {
          const lot = await FishLot.findOneAndUpdate({ _id: item.lotId, reservedGram: { $gte: item.requestedWeightGram } }, { $inc: { reservedGram: -item.requestedWeightGram, availableGram: item.requestedWeightGram }, $set: { status: "available" } }, { new: true, session });
          if (!lot) throw new AppError(status.CONFLICT, "Reserved inventory cannot be released", ErrorCode.INVALID_STATE_TRANSITION);
          await InventoryMovement.create([{ lotId: lot._id, sellerId: sellerOrder.sellerId, sellerOrderId: sellerOrder._id, type: "release", quantityGram: item.requestedWeightGram, reason, actorId: user.id, balanceAfter: { availableGram: lot.availableGram, reservedGram: lot.reservedGram, packedGram: lot.packedGram, soldGram: lot.soldGram, wasteGram: lot.wasteGram } }], { session });
        }
        sellerOrder.status = "cancelled";
        sellerOrder.timeline.push({ status: "cancelled", at: new Date(), actorId: user.id, note: reason });
        await sellerOrder.save({ session });
      }
      const slotId = order.deliverySlotSnapshot?.id;
      if (slotId) await DeliverySlot.updateOne({ _id: slotId, reservedCount: { $gt: 0 } }, { $inc: { reservedCount: -1 } }, { session });
      order.status = "cancelled";
      order.timeline.push({ status: "cancelled", at: new Date(), actorId: user.id, note: reason });
      await order.save({ session });
      await Payment.updateOne({ orderId: order._id, status: { $in: ["created", "pending"] } }, { $set: { status: "cancelled" } }, { session });
      return order;
    });
  } finally { await session.endSession(); }
};

export const orderService = { getOrders, getOrder, getInvoice, cancelOrder };
