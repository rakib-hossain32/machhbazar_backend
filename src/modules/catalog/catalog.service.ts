import status from "http-status";
import mongoose, { Types } from "mongoose";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { calculateFreshness, makePublicNumber } from "../../shared/utils/domain";
import type { IRequestUser } from "../auth/auth.type";
import { Role } from "../auth/auth.constants";
import { SellerProfile } from "../seller/seller.model";
import { sellerService } from "../seller/seller.service";
import { InventoryMovement, TraceEvent } from "../trace/trace.model";
import { Product } from "../product/product.model";
import { Category, FishLot, Species } from "./catalog.model";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getCategories = () => Category.find({ active: true }).sort({ sortOrder: 1, nameEn: 1 }).lean();

const getSpecies = async (query: Record<string, unknown>) => {
  const filter: Record<string, unknown> = { active: true };
  if (typeof query.category === "string" && Types.ObjectId.isValid(query.category)) filter.categoryId = query.category;
  if (typeof query.q === "string" && query.q.trim()) filter.$text = { $search: query.q.trim().slice(0, 100) };
  return Species.find(filter).limit(50).lean();
};

const getSeller = async (slug: string) => {
  const seller = await SellerProfile.findOne({ slug, verificationStatus: "approved" }).select("shopName slug logoUrl bannerUrl description businessType ratingAverage ratingCount onTimeFulfillmentRate").lean();
  if (!seller) throw new AppError(status.NOT_FOUND, "Seller not found", ErrorCode.RESOURCE_NOT_FOUND);
  const products = await Product.find({ sellerId: seller._id, status: "active" }).limit(24).lean();
  return { ...seller, products };
};

const getPassport = async (lotCode: string) => {
  const lot = await FishLot.findOne({ lotCode: lotCode.toUpperCase(), status: { $nin: ["draft", "archived"] } }).populate("speciesId", "nameBn nameEn scientificName imageUrl").populate("sellerId", "shopName slug logoUrl verificationStatus").lean();
  if (!lot) throw new AppError(status.NOT_FOUND, "Fish passport not found", ErrorCode.RESOURCE_NOT_FOUND);
  const events = await TraceEvent.find({ lotId: lot._id }).select("-privateNote -evidence.privateAssetKey").sort({ occurredAt: 1, recordedAt: 1 }).lean();
  return { lot, freshness: calculateFreshness({ harvestAt: lot.harvestAt, qualityGrade: lot.qualityGrade, evidenceCompleteness: lot.evidenceCompleteness, verificationLevel: lot.verificationLevel }), events };
};

const getSuggestions = async (q: string) => {
  const value = q.trim().slice(0, 60);
  if (value.length < 2) return [];
  const startsWith = new RegExp(`^${escapeRegex(value)}`, "i");
  const approvedSellerIds = await SellerProfile.distinct("_id", {
    verificationStatus: "approved",
  });
  const [species, products] = await Promise.all([
    Species.find({ active: true, $or: [{ nameBn: startsWith }, { nameEn: startsWith }, { aliases: startsWith }] }).select("nameBn nameEn imageUrl").limit(5).lean(),
    Product.find({ status: "active", sellerId: { $in: approvedSellerIds }, $or: [{ titleBn: startsWith }, { titleEn: startsWith }] }).select("titleBn titleEn slug images").limit(5).lean(),
  ]);
  return [...species.map((item) => ({ type: "species", ...item })), ...products.map((item) => ({ type: "product", ...item }))];
};

const getOwnLots = async (user: IRequestUser, query: Record<string, unknown>) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const filter: Record<string, unknown> = { sellerId: seller._id };
  if (typeof query.status === "string") filter.status = query.status;
  return FishLot.find(filter).populate("productId", "titleBn slug").sort({ createdAt: -1 }).lean();
};

const createLot = async (user: IRequestUser, payload: Record<string, unknown> & { productId: string; initialGram: number; status: string }) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const product = await Product.findOne({ _id: payload.productId, sellerId: seller._id, status: { $nin: ["archived"] } });
  if (!product) throw new AppError(status.NOT_FOUND, "Owned product not found", ErrorCode.RESOURCE_NOT_FOUND);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const [lot] = await FishLot.create([{ ...payload, sellerId: seller._id, speciesId: product.speciesId, lotCode: makePublicNumber("LOT"), availableGram: payload.initialGram, reservedGram: 0, packedGram: 0, soldGram: 0, wasteGram: 0, adjustedGram: 0 }], { session });
      await InventoryMovement.create([{ lotId: lot._id, sellerId: seller._id, type: "initial", quantityGram: payload.initialGram, balanceAfter: { availableGram: payload.initialGram, reservedGram: 0, packedGram: 0, soldGram: 0, wasteGram: 0 }, actorId: user.id }], { session });
      await TraceEvent.create([{ lotId: lot._id, eventType: payload.sourceType === "wild" ? "caught" : "harvested", occurredAt: payload.harvestAt, recordedAt: new Date(), actorId: user.id, actorRole: user.role, verificationLevel: 1, quantityGram: payload.initialGram, publicNote: "Initial lot record" }], { session });
      return lot;
    });
  } finally { await session.endSession(); }
};

const requireOwnedLot = async (user: IRequestUser, lotId: string) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const lot = await FishLot.findOne({ _id: lotId, sellerId: seller._id });
  if (!lot) throw new AppError(status.NOT_FOUND, "Lot not found", ErrorCode.RESOURCE_NOT_FOUND);
  return { seller, lot };
};

const getLot = async (user: IRequestUser, lotId: string) => {
  const { lot } = await requireOwnedLot(user, lotId);
  return lot;
};

const updateLot = async (user: IRequestUser, lotId: string, payload: Record<string, unknown>) => {
  const { lot } = await requireOwnedLot(user, lotId);
  if (lot.status !== "draft") throw new AppError(status.CONFLICT, "Only draft lots can be edited", ErrorCode.INVALID_STATE_TRANSITION);
  lot.set(payload);
  return lot.save();
};

const appendTraceEvent = async (user: IRequestUser, lotId: string, payload: Record<string, unknown> & { eventType: string; verificationLevel: number; correctsEventId?: string }) => {
  const { lot } = await requireOwnedLot(user, lotId);
  if (user.role === Role.SELLER && payload.verificationLevel > 1) throw new AppError(status.FORBIDDEN, "Seller-recorded evidence cannot exceed verification level 1", ErrorCode.FORBIDDEN);
  if (payload.eventType === "corrected" && !payload.correctsEventId) throw new AppError(status.UNPROCESSABLE_ENTITY, "Correction must reference the original event", ErrorCode.VALIDATION_ERROR);
  if (payload.correctsEventId && !(await TraceEvent.exists({ _id: payload.correctsEventId, lotId: lot._id }))) throw new AppError(status.UNPROCESSABLE_ENTITY, "Correction target does not belong to this lot", ErrorCode.VALIDATION_ERROR);
  return TraceEvent.create({ ...payload, lotId: lot._id, actorId: user.id, actorRole: user.role, recordedAt: new Date() });
};

const adjustLot = async (user: IRequestUser, lotId: string, quantityGram: number, reason: string) => {
  const { seller, lot } = await requireOwnedLot(user, lotId);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const updated = await FishLot.findOneAndUpdate({ _id: lot._id, sellerId: seller._id, availableGram: { $gte: Math.max(0, -quantityGram) }, status: { $in: ["draft", "available", "reserved"] } }, { $inc: { availableGram: quantityGram, adjustedGram: quantityGram } }, { new: true, runValidators: true, session });
      if (!updated) throw new AppError(status.CONFLICT, "Adjustment would make stock negative or lot is not adjustable", ErrorCode.OUT_OF_STOCK);
      await InventoryMovement.create([{ lotId: updated._id, sellerId: seller._id, type: "adjustment", quantityGram, reason, actorId: user.id, balanceAfter: { availableGram: updated.availableGram, reservedGram: updated.reservedGram, packedGram: updated.packedGram, soldGram: updated.soldGram, wasteGram: updated.wasteGram } }], { session });
      return updated;
    });
  } finally { await session.endSession(); }
};

const getLedger = async (user: IRequestUser, lotId: string) => {
  const { lot } = await requireOwnedLot(user, lotId);
  return InventoryMovement.find({ lotId: lot._id }).sort({ createdAt: 1 }).lean();
};

export const catalogService = { getCategories, getSpecies, getSeller, getPassport, getSuggestions, getOwnLots, createLot, getLot, updateLot, appendTraceEvent, adjustLot, getLedger };
