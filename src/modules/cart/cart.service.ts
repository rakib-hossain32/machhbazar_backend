import status from "http-status";
import { randomUUID } from "node:crypto";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import type { IRequestUser } from "../auth/auth.type";
import { FishLot } from "../catalog/catalog.model";
import { Product } from "../product/product.model";
import { Cart } from "./cart.model";

type CartIdentity = { user: IRequestUser; sessionId?: string };
const selector = ({ user, sessionId }: CartIdentity) => {
  if (user.id) return { userId: user.id };
  if (!sessionId) throw new AppError(status.BAD_REQUEST, "X-Cart-Session-Id header is required for guest cart", ErrorCode.VALIDATION_ERROR);
  return { sessionId };
};

const validateItem = async (payload: { productId: string; lotId: string; variantCode: string; requestedWeightGram: number }) => {
  const [product, lot] = await Promise.all([
    Product.findOne({ _id: payload.productId, status: "active" }),
    FishLot.findOne({ _id: payload.lotId, productId: payload.productId, status: { $in: ["available", "reserved"] }, availableGram: { $gt: 0 }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }),
  ]);
  if (!product || !lot) throw new AppError(status.CONFLICT, "Product or lot is not currently purchasable", ErrorCode.OUT_OF_STOCK);
  const variant = product.variants.find((item: { code: string; active: boolean }) => item.code === payload.variantCode.toUpperCase() && item.active);
  if (!variant) throw new AppError(status.UNPROCESSABLE_ENTITY, "Active product variant not found", ErrorCode.VALIDATION_ERROR);
  if (payload.requestedWeightGram < product.minOrderGram || (payload.requestedWeightGram - product.minOrderGram) % product.orderStepGram !== 0) {
    throw new AppError(status.UNPROCESSABLE_ENTITY, "Requested weight does not follow product minimum and step", ErrorCode.VALIDATION_ERROR);
  }
  if (payload.requestedWeightGram > lot.availableGram) throw new AppError(status.CONFLICT, "Requested weight is not available", ErrorCode.OUT_OF_STOCK, { availableGram: lot.availableGram });
  return { product, lot, unitPricePerKgPaisa: lot.priceOverridePerKgPaisa ?? product.basePricePerKgPaisa };
};

const getCart = async (identity: CartIdentity) => {
  const cart = await Cart.findOne(selector(identity)).lean();
  if (!cart) return { currency: "BDT", items: [], issues: [] };
  const enriched = await Promise.all(cart.items.map(async (item: Record<string, unknown>) => {
    try {
      const current = await validateItem(item as never);
      return { ...item, product: current.product.toObject(), lot: current.lot.toObject(), currentUnitPricePerKgPaisa: current.unitPricePerKgPaisa, priceChanged: current.unitPricePerKgPaisa !== item.addedUnitPricePerKgPaisa, available: true };
    } catch (error) {
      return { ...item, available: false, issue: error instanceof AppError ? error.code : ErrorCode.BUSINESS_ERROR };
    }
  }));
  return { ...cart, items: enriched, issues: enriched.filter((item) => !item.available).map((item) => ({ itemKey: item.itemKey, code: item.issue })) };
};

const addItem = async (identity: CartIdentity, payload: { productId: string; lotId: string; variantCode: string; requestedWeightGram: number; allowSubstitution: boolean; substitutionPolicy?: unknown }) => {
  const current = await validateItem(payload);
  const cartSelector = selector(identity);
  const itemKey = `${payload.lotId}:${payload.variantCode.toUpperCase()}`;
  const expiresAt = identity.user.id ? undefined : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  let cart = await Cart.findOne(cartSelector);
  if (!cart) cart = await Cart.create({ ...cartSelector, currency: "BDT", items: [], expiresAt });
  const existing = cart.items.find((item: { itemKey: string }) => item.itemKey === itemKey);
  const item = { ...payload, variantCode: payload.variantCode.toUpperCase(), itemKey, addedUnitPricePerKgPaisa: current.unitPricePerKgPaisa, addedAt: new Date() };
  if (existing) existing.set(item); else cart.items.push(item);
  await cart.save();
  return cart;
};

const updateItem = async (identity: CartIdentity, itemKey: string, payload: Record<string, unknown>) => {
  const cart = await Cart.findOne(selector(identity));
  const item = cart?.items.find((entry: { itemKey: string }) => entry.itemKey === itemKey);
  if (!cart || !item) throw new AppError(status.NOT_FOUND, "Cart item not found", ErrorCode.RESOURCE_NOT_FOUND);
  const next = { ...item.toObject(), ...payload };
  await validateItem(next);
  item.set(payload);
  await cart.save();
  return cart;
};
const removeItem = async (identity: CartIdentity, itemKey: string) => {
  const result = await Cart.findOneAndUpdate(selector(identity), { $pull: { items: { itemKey } } }, { new: true });
  if (!result) throw new AppError(status.NOT_FOUND, "Cart not found", ErrorCode.RESOURCE_NOT_FOUND);
  return result;
};
const clearCart = (identity: CartIdentity) => Cart.deleteOne(selector(identity));
const ensureGuestSession = (user: IRequestUser, provided?: string) => user.id ? undefined : (provided || randomUUID());

export const cartService = { getCart, addItem, updateItem, removeItem, clearCart, ensureGuestSession };
