import status from "http-status";
import mongoose, { type ClientSession } from "mongoose";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import {
  calculateVariantCharge,
  calculateWeightAmount,
  makePublicNumber,
} from "../../shared/utils/domain";
import { Address } from "../account/account.model";
import type { IRequestUser } from "../auth/auth.type";
import { Cart } from "../cart/cart.model";
import { FishLot } from "../catalog/catalog.model";
import { Product } from "../product/product.model";
import { DeliverySlot, DeliveryZone } from "../delivery/delivery.model";
import { Order, Payment, SellerOrder } from "../order/order.model";
import { SellerProfile } from "../seller/seller.model";
import { InventoryMovement } from "../trace/trace.model";

type CheckoutPayload = {
  addressId: string;
  deliverySlotId: string;
  paymentMethod: "cod" | "mock";
  substitutionPolicy?: unknown;
};
type QuoteItem = {
  productId: mongoose.Types.ObjectId;
  lotId: mongoose.Types.ObjectId;
  sellerId: mongoose.Types.ObjectId;
  requestedWeightGram: number;
  unitPricePerKgPaisa: number;
  cutChargePaisa: number;
  packagingChargePaisa: number;
  estimatedAmountPaisa: number;
  weightToleranceBps: number;
  productSnapshot: Record<string, unknown>;
  lotSnapshot: Record<string, unknown>;
  variantSnapshot: Record<string, unknown>;
  priceChanged: boolean;
};

const buildQuote = async (
  user: IRequestUser,
  payload: CheckoutPayload,
  session?: ClientSession,
) => {
  const [cart, address, slot] = await Promise.all([
    Cart.findOne({ userId: user.id }).session(session || null),
    Address.findOne({
      _id: payload.addressId,
      userId: user.id,
      archivedAt: null,
    }).session(session || null),
    DeliverySlot.findOne({
      _id: payload.deliverySlotId,
      active: true,
      cutoffAt: { $gt: new Date() },
    }).session(session || null),
  ]);
  if (!cart?.items.length)
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Cart is empty",
      ErrorCode.VALIDATION_ERROR,
    );
  if (!address)
    throw new AppError(
      status.NOT_FOUND,
      "Delivery address not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  if (!slot)
    throw new AppError(
      status.CONFLICT,
      "Delivery slot is unavailable",
      ErrorCode.SLOT_UNAVAILABLE,
    );
  if (
    !address.deliveryZoneId ||
    String(address.deliveryZoneId) !== String(slot.zoneId)
  )
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Address and delivery slot zones do not match",
      ErrorCode.VALIDATION_ERROR,
    );
  if (slot.bookedCount + slot.reservedCount >= slot.capacity)
    throw new AppError(
      status.CONFLICT,
      "Delivery slot capacity is full",
      ErrorCode.SLOT_UNAVAILABLE,
    );
  const zone = await DeliveryZone.findOne({
    _id: slot.zoneId,
    active: true,
  }).session(session || null);
  if (!zone)
    throw new AppError(
      status.CONFLICT,
      "Delivery zone is unavailable",
      ErrorCode.SLOT_UNAVAILABLE,
    );

  const items: QuoteItem[] = [];
  for (const cartItem of cart.items) {
    const [product, lot] = await Promise.all([
      Product.findOne({ _id: cartItem.productId, status: "active" }).session(
        session || null,
      ),
      FishLot.findOne({
        _id: cartItem.lotId,
        productId: cartItem.productId,
        status: { $in: ["available", "reserved"] },
        availableGram: { $gte: cartItem.requestedWeightGram },
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      }).session(session || null),
    ]);
    if (!product || !lot)
      throw new AppError(
        status.CONFLICT,
        "One or more cart items are out of stock",
        ErrorCode.OUT_OF_STOCK,
        { itemKey: cartItem.itemKey },
      );
    const seller = await SellerProfile.findOne({
      _id: product.sellerId,
      verificationStatus: "approved",
    }).session(session || null);
    if (!seller)
      throw new AppError(
        status.CONFLICT,
        "Seller is not currently available",
        ErrorCode.OUT_OF_STOCK,
        { itemKey: cartItem.itemKey },
      );
    const variant = product.variants.find(
      (entry: { code: string; active: boolean }) =>
        entry.code === cartItem.variantCode && entry.active,
    );
    if (!variant)
      throw new AppError(
        status.CONFLICT,
        "Selected product variant is no longer available",
        ErrorCode.PRICE_CHANGED,
        { itemKey: cartItem.itemKey },
      );
    const unitPrice =
      lot.priceOverridePerKgPaisa ?? product.basePricePerKgPaisa;
    const cutCharge = calculateVariantCharge(
      variant.chargeType,
      variant.chargePaisa,
      cartItem.requestedWeightGram,
    );
    const packagingCharge = 0;
    const estimatedAmount =
      calculateWeightAmount(unitPrice, cartItem.requestedWeightGram) +
      cutCharge +
      packagingCharge;
    items.push({
      productId: product._id,
      lotId: lot._id,
      sellerId: product.sellerId,
      requestedWeightGram: cartItem.requestedWeightGram,
      unitPricePerKgPaisa: unitPrice,
      cutChargePaisa: cutCharge,
      packagingChargePaisa: packagingCharge,
      estimatedAmountPaisa: estimatedAmount,
      weightToleranceBps: 500,
      productSnapshot: {
        titleBn: product.titleBn,
        titleEn: product.titleEn,
        slug: product.slug,
        image: product.images[0],
      },
      lotSnapshot: {
        lotCode: lot.lotCode,
        sourceType: lot.sourceType,
        origin: lot.origin,
        harvestAt: lot.harvestAt,
        verificationLevel: lot.verificationLevel,
      },
      variantSnapshot: variant.toObject(),
      priceChanged: unitPrice !== cartItem.addedUnitPricePerKgPaisa,
    });
  }
  const subtotalEstimatedPaisa = items.reduce(
    (total, item) => total + item.estimatedAmountPaisa,
    0,
  );
  const deliveryFeePaisa =
    zone.freeDeliveryThresholdPaisa !== undefined &&
    subtotalEstimatedPaisa >= zone.freeDeliveryThresholdPaisa
      ? 0
      : zone.baseFeePaisa;
  return {
    items,
    address,
    slot,
    zone,
    cart,
    subtotalEstimatedPaisa,
    deliveryFeePaisa,
    discountPaisa: 0,
    totalEstimatedPaisa: subtotalEstimatedPaisa + deliveryFeePaisa,
    warnings: items
      .filter((item) => item.priceChanged)
      .map((item) => ({ lotId: item.lotId, code: ErrorCode.PRICE_CHANGED })),
  };
};

const quote = async (user: IRequestUser, payload: CheckoutPayload) => {
  const result = await buildQuote(user, payload);
  return {
    items: result.items,
    address: result.address,
    slot: result.slot,
    subtotalEstimatedPaisa: result.subtotalEstimatedPaisa,
    deliveryFeePaisa: result.deliveryFeePaisa,
    discountPaisa: result.discountPaisa,
    totalEstimatedPaisa: result.totalEstimatedPaisa,
    currency: "BDT",
    warnings: result.warnings,
  };
};

const placeOrder = async (
  user: IRequestUser,
  payload: CheckoutPayload,
  idempotencyKey: string,
) => {
  const existing = await Order.findOne({
    customerId: user.id,
    idempotencyKey,
  }).populate("sellerOrderIds");
  if (existing) return existing;
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const duplicate = await Order.findOne({
        customerId: user.id,
        idempotencyKey,
      }).session(session);
      if (duplicate) return duplicate;
      const current = await buildQuote(user, payload, session);
      const reservedSlot = await DeliverySlot.findOneAndUpdate(
        {
          _id: current.slot._id,
          active: true,
          cutoffAt: { $gt: new Date() },
          $expr: {
            $lt: [{ $add: ["$bookedCount", "$reservedCount"] }, "$capacity"],
          },
        },
        { $inc: { reservedCount: 1 } },
        { new: true, session },
      );
      if (!reservedSlot)
        throw new AppError(
          status.CONFLICT,
          "Delivery slot became unavailable",
          ErrorCode.SLOT_UNAVAILABLE,
        );

      const reservedLots = new Map<string, typeof FishLot.prototype>();
      for (const item of current.items) {
        const lot = await FishLot.findOneAndUpdate(
          {
            _id: item.lotId,
            status: { $in: ["available", "reserved"] },
            availableGram: { $gte: item.requestedWeightGram },
          },
          {
            $inc: {
              availableGram: -item.requestedWeightGram,
              reservedGram: item.requestedWeightGram,
            },
            $set: { status: "reserved" },
          },
          { new: true, session },
        );
        if (!lot)
          throw new AppError(
            status.CONFLICT,
            "Stock changed during checkout",
            ErrorCode.OUT_OF_STOCK,
            { lotId: item.lotId },
          );
        reservedLots.set(String(lot._id), lot);
      }

      const now = new Date();
      const [order] = await Order.create(
        [
          {
            orderNo: makePublicNumber("MB"),
            customerId: user.id,
            sellerOrderIds: [],
            addressSnapshot: current.address.toObject(),
            deliverySlotSnapshot: {
              id: current.slot._id,
              zoneId: current.zone._id,
              zoneName: current.zone.name,
              date: current.slot.date,
              startMinute: current.slot.startMinute,
              endMinute: current.slot.endMinute,
            },
            substitutionPolicySnapshot: payload.substitutionPolicy,
            currency: "BDT",
            subtotalEstimatedPaisa: current.subtotalEstimatedPaisa,
            deliveryFeePaisa: current.deliveryFeePaisa,
            discountPaisa: 0,
            totalEstimatedPaisa: current.totalEstimatedPaisa,
            paymentStatus: "unpaid",
            status:
              payload.paymentMethod === "cod" ? "placed" : "pending_payment",
            timeline: [
              {
                status:
                  payload.paymentMethod === "cod"
                    ? "placed"
                    : "pending_payment",
                at: now,
                actorId: user.id,
              },
            ],
            idempotencyKey,
            placedAt: now,
          },
        ],
        { session },
      );

      const sellerIds = [
        ...new Set(current.items.map((item) => String(item.sellerId))),
      ];
      const sellers = await SellerProfile.find({
        _id: { $in: sellerIds },
      }).session(session);
      const sellerMap = new Map(
        sellers.map((seller) => [String(seller._id), seller]),
      );
      const sellerOrderIds: mongoose.Types.ObjectId[] = [];
      for (const sellerId of sellerIds) {
        const seller = sellerMap.get(sellerId);
        if (!seller)
          throw new AppError(
            status.CONFLICT,
            "Seller is unavailable",
            ErrorCode.OUT_OF_STOCK,
          );
        const group = current.items.filter(
          (item) => String(item.sellerId) === sellerId,
        );
        const subtotal = group.reduce(
          (total, item) => total + item.estimatedAmountPaisa,
          0,
        );
        const [sellerOrder] = await SellerOrder.create(
          [
            {
              sellerOrderNo: makePublicNumber("SO"),
              orderId: order._id,
              customerId: user.id,
              sellerId,
              items: group.map((item) => ({
                ...item,
                weightState: "estimated",
              })),
              status: "placed",
              subtotalEstimatedPaisa: subtotal,
              commissionBps: seller.commissionBps,
              acceptanceDeadlineAt: new Date(now.getTime() + 30 * 60 * 1000),
              timeline: [{ status: "placed", at: now, actorId: user.id }],
            },
          ],
          { session },
        );
        sellerOrderIds.push(sellerOrder._id);
        for (const item of group) {
          const lot = reservedLots.get(String(item.lotId));
          await InventoryMovement.create(
            [
              {
                lotId: item.lotId,
                sellerId,
                sellerOrderId: sellerOrder._id,
                type: "reserve",
                quantityGram: item.requestedWeightGram,
                actorId: user.id,
                balanceAfter: {
                  availableGram: lot?.availableGram,
                  reservedGram: lot?.reservedGram,
                  packedGram: lot?.packedGram,
                  soldGram: lot?.soldGram,
                  wasteGram: lot?.wasteGram,
                },
              },
            ],
            { session },
          );
        }
      }
      order.sellerOrderIds = sellerOrderIds;
      await order.save({ session });
      await Payment.create(
        [
          {
            orderId: order._id,
            provider: payload.paymentMethod,
            idempotencyKey: `payment:${idempotencyKey}`,
            amountPaisa: order.totalEstimatedPaisa,
            status: payload.paymentMethod === "cod" ? "created" : "pending",
          },
        ],
        { session },
      );
      await Cart.deleteOne({ _id: current.cart._id }, { session });
      return order;
    });
  } catch (error) {
    if (
      error instanceof mongoose.mongo.MongoServerError &&
      error.code === 11000
    ) {
      const duplicate = await Order.findOne({
        customerId: user.id,
        idempotencyKey,
      });
      if (duplicate) return duplicate;
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

export const checkoutService = { quote, placeOrder };
