import status from "http-status";
import mongoose from "mongoose";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import {
  calculateVariantCharge,
  calculateWeightAmount,
  withinWeightTolerance,
} from "../../shared/utils/domain";
import { getPagination } from "../../shared/utils/pagination";
import {
  assertSellerOrderTransition,
  deriveParentOrderStatus,
} from "../../shared/utils/state-machine";
import type { IRequestUser } from "../auth/auth.type";
import { FishLot } from "../catalog/catalog.model";
import { Product } from "../product/product.model";
import { DeliverySlot } from "../delivery/delivery.model";
import { Order, Refund, SellerOrder } from "../order/order.model";
import { sellerService } from "../seller/seller.service";
import { InventoryMovement } from "../trace/trace.model";

const getOrders = async (
  user: IRequestUser,
  query: Record<string, unknown>,
) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const { page, limit, skip } = getPagination(
    query as { page?: string; limit?: string },
  );
  const filter: Record<string, unknown> = { sellerId: seller._id };
  if (typeof query.status === "string") filter.status = query.status;
  const [data, total] = await Promise.all([
    SellerOrder.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SellerOrder.countDocuments(filter),
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};
const getOrder = async (user: IRequestUser, sellerOrderNo: string) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const order = await SellerOrder.findOne({
    sellerOrderNo,
    sellerId: seller._id,
  }).lean();
  if (!order)
    throw new AppError(
      status.NOT_FOUND,
      "Seller order not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  return order;
};

const updateParentStatus = async (
  orderId: mongoose.Types.ObjectId,
  actorId: string,
  session: mongoose.ClientSession,
) => {
  const sellerOrders = await SellerOrder.find({ orderId })
    .select("status")
    .session(session);
  const next = deriveParentOrderStatus(
    sellerOrders.map((entry) => entry.status),
  );
  const order = await Order.findById(orderId).session(session);
  if (!order || order.status === next) return order;
  const previous = order.status;
  order.status = next;
  order.timeline.push({
    status: next,
    at: new Date(),
    actorId,
    note: `Derived from seller-order states (previous: ${previous})`,
  });
  await order.save({ session });
  return order;
};

const accept = async (user: IRequestUser, id: string) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const sellerOrder = await SellerOrder.findOne({
        _id: id,
        sellerId: seller._id,
      }).session(session);
      if (!sellerOrder)
        throw new AppError(
          status.NOT_FOUND,
          "Seller order not found",
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      assertSellerOrderTransition(sellerOrder.status, "accepted");
      if (sellerOrder.acceptanceDeadlineAt < new Date())
        throw new AppError(
          status.CONFLICT,
          "Seller acceptance deadline has passed",
          ErrorCode.INVALID_STATE_TRANSITION,
        );
      sellerOrder.status = "accepted";
      sellerOrder.timeline.push({
        status: "accepted",
        at: new Date(),
        actorId: user.id,
      });
      await sellerOrder.save({ session });
      const parent = await Order.findOneAndUpdate(
        { _id: sellerOrder.orderId, status: "placed" },
        {
          $set: { status: "in_progress" },
          $push: {
            timeline: {
              status: "in_progress",
              at: new Date(),
              actorId: user.id,
            },
          },
        },
        { new: true, session },
      );
      if (parent) {
        const slotId = parent.deliverySlotSnapshot?.id;
        if (slotId)
          await DeliverySlot.updateOne(
            { _id: slotId, reservedCount: { $gt: 0 } },
            { $inc: { reservedCount: -1, bookedCount: 1 } },
            { session },
          );
      }
      return sellerOrder;
    });
  } finally {
    await session.endSession();
  }
};

const releaseReservedItems = async (
  sellerOrder: typeof SellerOrder.prototype,
  actorId: string,
  reason: string,
  session: mongoose.ClientSession,
) => {
  for (const item of sellerOrder.items) {
    const lot = await FishLot.findOneAndUpdate(
      { _id: item.lotId, reservedGram: { $gte: item.requestedWeightGram } },
      {
        $inc: {
          reservedGram: -item.requestedWeightGram,
          availableGram: item.requestedWeightGram,
        },
        $set: { status: "available" },
      },
      { new: true, session },
    );
    if (!lot)
      throw new AppError(
        status.CONFLICT,
        "Reserved inventory could not be released",
        ErrorCode.INVALID_STATE_TRANSITION,
      );
    await InventoryMovement.create(
      [
        {
          lotId: lot._id,
          sellerId: sellerOrder.sellerId,
          sellerOrderId: sellerOrder._id,
          type: "release",
          quantityGram: item.requestedWeightGram,
          reason,
          actorId,
          balanceAfter: {
            availableGram: lot.availableGram,
            reservedGram: lot.reservedGram,
            packedGram: lot.packedGram,
            soldGram: lot.soldGram,
            wasteGram: lot.wasteGram,
          },
        },
      ],
      { session },
    );
  }
};

const reject = async (user: IRequestUser, id: string, reason: string) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const sellerOrder = await SellerOrder.findOne({
        _id: id,
        sellerId: seller._id,
      }).session(session);
      if (!sellerOrder)
        throw new AppError(
          status.NOT_FOUND,
          "Seller order not found",
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      assertSellerOrderTransition(sellerOrder.status, "rejected");
      await releaseReservedItems(sellerOrder, user.id, reason, session);
      sellerOrder.status = "rejected";
      sellerOrder.timeline.push({
        status: "rejected",
        at: new Date(),
        actorId: user.id,
        note: reason,
      });
      await sellerOrder.save({ session });
      const parent = await updateParentStatus(
        sellerOrder.orderId,
        user.id,
        session,
      );
      if (parent?.status === "cancelled") {
        const slotId = parent.deliverySlotSnapshot?.id;
        if (slotId)
          await DeliverySlot.updateOne(
            { _id: slotId, reservedCount: { $gt: 0 } },
            { $inc: { reservedCount: -1 } },
            { session },
          );
      }
      return sellerOrder;
    });
  } finally {
    await session.endSession();
  }
};

const setPackedWeight = async (
  user: IRequestUser,
  id: string,
  payload: {
    items: Array<{
      itemId: string;
      packedWeightGram: number;
      scaleProofUrl?: string;
      packageProofUrl?: string;
    }>;
  },
) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const sellerOrder = await SellerOrder.findOne({
        _id: id,
        sellerId: seller._id,
      }).session(session);
      if (!sellerOrder)
        throw new AppError(
          status.NOT_FOUND,
          "Seller order not found",
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      if (sellerOrder.status !== "preparing")
        throw new AppError(
          status.CONFLICT,
          "Order must be preparing before packed weight is recorded",
          ErrorCode.INVALID_STATE_TRANSITION,
        );
      if (payload.items.length !== sellerOrder.items.length)
        throw new AppError(
          status.UNPROCESSABLE_ENTITY,
          "Packed weight is required for every order item",
          ErrorCode.VALIDATION_ERROR,
        );
      let subtotalFinal = 0;
      for (const input of payload.items) {
        const item = sellerOrder.items.id(input.itemId);
        if (!item || item.packedWeightGram)
          throw new AppError(
            status.UNPROCESSABLE_ENTITY,
            "Order item is invalid or already packed",
            ErrorCode.VALIDATION_ERROR,
          );
        const extraGram = Math.max(
          0,
          input.packedWeightGram - item.requestedWeightGram,
        );
        const returnedGram = Math.max(
          0,
          item.requestedWeightGram - input.packedWeightGram,
        );
        const lot = await FishLot.findOneAndUpdate(
          {
            _id: item.lotId,
            reservedGram: { $gte: item.requestedWeightGram },
            availableGram: { $gte: extraGram },
          },
          {
            $inc: {
              reservedGram: -item.requestedWeightGram,
              availableGram: returnedGram - extraGram,
              packedGram: input.packedWeightGram,
            },
          },
          { new: true, session },
        );
        if (!lot)
          throw new AppError(
            status.CONFLICT,
            "Packed weight exceeds reserved and available stock",
            ErrorCode.OUT_OF_STOCK,
            { itemId: input.itemId },
          );
        const variant = item.variantSnapshot as {
          chargeType: "fixed" | "per_kg";
          chargePaisa: number;
        };
        const cutCharge = calculateVariantCharge(
          variant.chargeType,
          variant.chargePaisa,
          input.packedWeightGram,
        );
        const finalAmount =
          calculateWeightAmount(
            item.unitPricePerKgPaisa,
            input.packedWeightGram,
          ) +
          cutCharge +
          item.packagingChargePaisa;
        const needsApproval =
          finalAmount > item.estimatedAmountPaisa &&
          !withinWeightTolerance(
            item.requestedWeightGram,
            input.packedWeightGram,
            item.weightToleranceBps,
          );
        item.packedWeightGram = input.packedWeightGram;
        item.cutChargePaisa = cutCharge;
        item.finalAmountPaisa = finalAmount;
        item.weightState = needsApproval
          ? "customer_approval_required"
          : "approved";
        item.scaleProofUrl = input.scaleProofUrl;
        item.packageProofUrl = input.packageProofUrl;
        item.weightHistory.push({
          packedWeightGram: input.packedWeightGram,
          finalAmountPaisa: finalAmount,
          at: new Date(),
          actorId: user.id,
        });
        subtotalFinal += finalAmount;
        if (finalAmount < item.estimatedAmountPaisa) {
          await Refund.create(
            [
              {
                orderId: sellerOrder.orderId,
                sellerOrderId: sellerOrder._id,
                amountPaisa: item.estimatedAmountPaisa - finalAmount,
                reasonCode: "PACKED_WEIGHT_LOWER",
                method: "manual",
                status: "requested",
              },
            ],
            { session },
          );
        }
        await InventoryMovement.create(
          [
            {
              lotId: lot._id,
              sellerId: seller._id,
              sellerOrderId: sellerOrder._id,
              type: "pack",
              quantityGram: input.packedWeightGram,
              reason: returnedGram
                ? `${returnedGram}g returned to available stock`
                : undefined,
              actorId: user.id,
              balanceAfter: {
                availableGram: lot.availableGram,
                reservedGram: lot.reservedGram,
                packedGram: lot.packedGram,
                soldGram: lot.soldGram,
                wasteGram: lot.wasteGram,
              },
            },
          ],
          { session },
        );
      }
      sellerOrder.subtotalFinalPaisa = subtotalFinal;
      sellerOrder.status = "weight_finalized";
      sellerOrder.timeline.push({
        status: "weight_finalized",
        at: new Date(),
        actorId: user.id,
      });
      await sellerOrder.save({ session });
      const allSellerOrders = await SellerOrder.find({
        orderId: sellerOrder.orderId,
      }).session(session);
      const allFinal = allSellerOrders.every(
        (entry) => entry.subtotalFinalPaisa !== undefined,
      );
      if (allFinal) {
        const finalSubtotal = allSellerOrders.reduce(
          (total, entry) =>
            total + (entry.subtotalFinalPaisa ?? entry.subtotalEstimatedPaisa),
          0,
        );
        const parent = await Order.findById(sellerOrder.orderId).session(
          session,
        );
        if (parent) {
          parent.subtotalFinalPaisa = finalSubtotal;
          parent.totalFinalPaisa =
            finalSubtotal + parent.deliveryFeePaisa - parent.discountPaisa;
          await parent.save({ session });
        }
      }
      return sellerOrder;
    });
  } finally {
    await session.endSession();
  }
};

const transition = async (
  user: IRequestUser,
  id: string,
  next: string,
  note?: string,
) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const sellerOrder = await SellerOrder.findOne({
        _id: id,
        sellerId: seller._id,
      }).session(session);
      if (!sellerOrder)
        throw new AppError(
          status.NOT_FOUND,
          "Seller order not found",
          ErrorCode.RESOURCE_NOT_FOUND,
        );
      assertSellerOrderTransition(sellerOrder.status, next);
      if (next === "delivered") {
        for (const item of sellerOrder.items) {
          if (!item.packedWeightGram)
            throw new AppError(
              status.CONFLICT,
              "Every item must have packed weight before delivery",
              ErrorCode.INVALID_STATE_TRANSITION,
            );
          const lot = await FishLot.findOneAndUpdate(
            { _id: item.lotId, packedGram: { $gte: item.packedWeightGram } },
            {
              $inc: {
                packedGram: -item.packedWeightGram,
                soldGram: item.packedWeightGram,
              },
            },
            { new: true, session },
          );
          if (!lot)
            throw new AppError(
              status.CONFLICT,
              "Packed inventory could not be sold",
              ErrorCode.INVALID_STATE_TRANSITION,
            );
          await Product.updateOne(
            { _id: item.productId },
            { $inc: { soldGram: item.packedWeightGram } },
            { session },
          );
          await InventoryMovement.create(
            [
              {
                lotId: lot._id,
                sellerId: seller._id,
                sellerOrderId: sellerOrder._id,
                type: "sell",
                quantityGram: item.packedWeightGram,
                actorId: user.id,
                balanceAfter: {
                  availableGram: lot.availableGram,
                  reservedGram: lot.reservedGram,
                  packedGram: lot.packedGram,
                  soldGram: lot.soldGram,
                  wasteGram: lot.wasteGram,
                },
              },
            ],
            { session },
          );
        }
        const final =
          sellerOrder.subtotalFinalPaisa ?? sellerOrder.subtotalEstimatedPaisa;
        sellerOrder.commissionPaisa = Math.round(
          (final * sellerOrder.commissionBps) / 10_000,
        );
        sellerOrder.sellerNetPaisa = final - sellerOrder.commissionPaisa;
      }
      sellerOrder.status = next;
      sellerOrder.timeline.push({
        status: next,
        at: new Date(),
        actorId: user.id,
        note,
      });
      await sellerOrder.save({ session });
      await updateParentStatus(sellerOrder.orderId, user.id, session);
      return sellerOrder;
    });
  } finally {
    await session.endSession();
  }
};

const weightApproval = async (
  user: IRequestUser,
  sellerOrderId: string,
  approved: boolean,
  reason?: string,
) => {
  const sellerOrder = await SellerOrder.findOne({
    _id: sellerOrderId,
    customerId: user.id,
  });
  if (!sellerOrder)
    throw new AppError(
      status.NOT_FOUND,
      "Seller order not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  const pending = sellerOrder.items.filter(
    (item: { weightState: string }) =>
      item.weightState === "customer_approval_required",
  );
  if (!pending.length)
    throw new AppError(
      status.CONFLICT,
      "No weight approval is pending",
      ErrorCode.INVALID_STATE_TRANSITION,
    );
  for (const item of pending) {
    if (!approved) item.finalAmountPaisa = item.estimatedAmountPaisa;
    item.weightState = "approved";
  }
  sellerOrder.subtotalFinalPaisa = sellerOrder.items.reduce(
    (
      total: number,
      item: { finalAmountPaisa?: number; estimatedAmountPaisa: number },
    ) => total + (item.finalAmountPaisa ?? item.estimatedAmountPaisa),
    0,
  );
  sellerOrder.timeline.push({
    status: "weight_approval_resolved",
    at: new Date(),
    actorId: user.id,
    note: approved
      ? "Customer approved packed weight"
      : reason || "Customer rejected additional charge; amount capped",
  });
  await sellerOrder.save();
  return sellerOrder;
};

const analytics = async (user: IRequestUser) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const [summary] = await SellerOrder.aggregate([
    { $match: { sellerId: seller._id } },
    {
      $group: {
        _id: null,
        orders: { $sum: 1 },
        estimatedRevenuePaisa: { $sum: "$subtotalEstimatedPaisa" },
        finalRevenuePaisa: { $sum: { $ifNull: ["$subtotalFinalPaisa", 0] } },
        sellerNetPaisa: { $sum: { $ifNull: ["$sellerNetPaisa", 0] } },
      },
    },
  ]);
  return (
    summary || {
      orders: 0,
      estimatedRevenuePaisa: 0,
      finalRevenuePaisa: 0,
      sellerNetPaisa: 0,
    }
  );
};

export const fulfillmentService = {
  getOrders,
  getOrder,
  accept,
  reject,
  setPackedWeight,
  transition,
  weightApproval,
  analytics,
};
