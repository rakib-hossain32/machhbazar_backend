import { createHmac, timingSafeEqual } from "node:crypto";
import status from "http-status";
import mongoose from "mongoose";
import { envVars } from "../../config/env";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { FishLot } from "../catalog/catalog.model";
import { DeliverySlot } from "../delivery/delivery.model";
import { Order, Payment, SellerOrder } from "../order/order.model";
import { InventoryMovement } from "../trace/trace.model";

type MockEvent = { eventId: string; transactionId: string; orderNo: string; amountPaisa: number; status: "paid" | "failed" };
const signable = (event: MockEvent) => `${event.eventId}.${event.transactionId}.${event.orderNo}.${event.amountPaisa}.${event.status}`;
const verifySignature = (event: MockEvent, signature: string) => {
  const expected = createHmac("sha256", envVars.PAYMENT_WEBHOOK_SECRET).update(signable(event)).digest("hex");
  const received = Buffer.from(signature, "utf8"); const correct = Buffer.from(expected, "utf8");
  return received.length === correct.length && timingSafeEqual(received, correct);
};
const handleMockWebhook = async (event: MockEvent, signature: string) => {
  if (!verifySignature(event, signature)) throw new AppError(status.UNAUTHORIZED, "Payment webhook signature is invalid", ErrorCode.PAYMENT_VERIFICATION_FAILED);
  const alreadyProcessed = await Payment.findOne({ webhookEventId: event.eventId });
  if (alreadyProcessed) return { processed: false, duplicate: true };
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const order = await Order.findOne({ orderNo: event.orderNo }).session(session);
      if (!order) throw new AppError(status.NOT_FOUND, "Webhook order not found", ErrorCode.RESOURCE_NOT_FOUND);
      const payment = await Payment.findOne({ orderId: order._id, provider: "mock", status: "pending" }).session(session);
      if (!payment || payment.amountPaisa !== event.amountPaisa) throw new AppError(status.UNPROCESSABLE_ENTITY, "Webhook amount or payment state is invalid", ErrorCode.PAYMENT_VERIFICATION_FAILED);
      payment.webhookEventId = event.eventId; payment.providerTransactionId = event.transactionId;
      payment.providerPayloadSafe = { eventId: event.eventId, status: event.status };
      if (event.status === "paid") {
        payment.status = "paid"; payment.paidAt = new Date(); order.paymentStatus = "paid"; order.status = "placed";
        order.timeline.push({ status: "placed", at: new Date(), actorId: order.customerId, note: "Verified mock payment webhook" });
      } else {
        payment.status = "failed"; order.paymentStatus = "failed"; order.status = "cancelled";
        order.timeline.push({ status: "cancelled", at: new Date(), actorId: order.customerId, note: "Payment failed" });
        const sellerOrders = await SellerOrder.find({ orderId: order._id }).session(session);
        for (const sellerOrder of sellerOrders) {
          for (const item of sellerOrder.items) {
            const lot = await FishLot.findOneAndUpdate({ _id: item.lotId, reservedGram: { $gte: item.requestedWeightGram } }, { $inc: { reservedGram: -item.requestedWeightGram, availableGram: item.requestedWeightGram }, $set: { status: "available" } }, { new: true, session });
            if (!lot) throw new AppError(status.CONFLICT, "Payment failure inventory release failed", ErrorCode.INVALID_STATE_TRANSITION);
            await InventoryMovement.create([{ lotId: lot._id, sellerId: sellerOrder.sellerId, sellerOrderId: sellerOrder._id, type: "release", quantityGram: item.requestedWeightGram, reason: "Payment failed", actorId: order.customerId, balanceAfter: { availableGram: lot.availableGram, reservedGram: lot.reservedGram, packedGram: lot.packedGram, soldGram: lot.soldGram, wasteGram: lot.wasteGram } }], { session });
          }
          sellerOrder.status = "cancelled"; sellerOrder.timeline.push({ status: "cancelled", at: new Date(), actorId: order.customerId, note: "Payment failed" }); await sellerOrder.save({ session });
        }
        const slotId = order.deliverySlotSnapshot?.id;
        if (slotId) await DeliverySlot.updateOne({ _id: slotId, reservedCount: { $gt: 0 } }, { $inc: { reservedCount: -1 } }, { session });
      }
      await Promise.all([payment.save({ session }), order.save({ session })]);
      return { processed: true, duplicate: false, paymentStatus: payment.status };
    });
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) return { processed: false, duplicate: true };
    throw error;
  } finally { await session.endSession(); }
};
export const paymentService = { handleMockWebhook };
