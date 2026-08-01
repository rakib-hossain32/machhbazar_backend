import status from "http-status";
import mongoose, { Types } from "mongoose";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { getPagination } from "../../shared/utils/pagination";
import { calculateFreshness, makePublicNumber, toSlug } from "../../shared/utils/domain";
import type { IRequestUser } from "../auth/auth.type";
import { Role } from "../auth/auth.constants";
import { SellerProfile } from "../seller/seller.model";
import { sellerService } from "../seller/seller.service";
import { InventoryMovement, TraceEvent } from "../trace/trace.model";
import { Category, FishLot, Product, Species } from "./catalog.model";
import {
  canSellerTransitionProduct,
  getProductReadinessIssues,
  SELLER_EDITABLE_PRODUCT_STATUSES,
  statusAfterSellerEdit,
  type ProductStatus,
} from "../../modules/product/product.policy";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizeProductPayload = (payload: Record<string, unknown>) => {
  const normalized = { ...payload };

  if (typeof normalized.slug === "string") {
    normalized.slug = toSlug(normalized.slug);
  }
  if (Array.isArray(normalized.tags)) {
    normalized.tags = [...new Set(normalized.tags.map(String))];
  }
  if (Array.isArray(normalized.variants)) {
    normalized.variants = normalized.variants.map((variant) => {
      if (!variant || typeof variant !== "object") return variant;
      const item = variant as Record<string, unknown>;
      return {
        ...item,
        code:
          typeof item.code === "string" ? item.code.toUpperCase() : item.code,
      };
    });
  }

  return normalized;
};

const requireValidProductId = (productId: string) => {
  if (!Types.ObjectId.isValid(productId)) {
    throw new AppError(
      status.BAD_REQUEST,
      "Invalid product identifier",
      ErrorCode.VALIDATION_ERROR,
    );
  }
};

const getCategories = () => Category.find({ active: true }).sort({ sortOrder: 1, nameEn: 1 }).lean();

const getSpecies = async (query: Record<string, unknown>) => {
  const filter: Record<string, unknown> = { active: true };
  if (typeof query.category === "string" && Types.ObjectId.isValid(query.category)) filter.categoryId = query.category;
  if (typeof query.q === "string" && query.q.trim()) filter.$text = { $search: query.q.trim().slice(0, 100) };
  return Species.find(filter).limit(50).lean();
};

const getProducts = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query as { page?: string; limit?: string });
  const approvedSellerIds = await SellerProfile.distinct("_id", {
    verificationStatus: "approved",
  });
  const filter: Record<string, unknown> = {
    status: "active",
    sellerId: { $in: approvedSellerIds },
  };
  if (typeof query.category === "string" && Types.ObjectId.isValid(query.category)) filter.categoryId = query.category;
  if (typeof query.species === "string" && Types.ObjectId.isValid(query.species)) filter.speciesId = query.species;
  if (typeof query.seller === "string" && Types.ObjectId.isValid(query.seller)) {
    filter.sellerId = { $eq: query.seller, $in: approvedSellerIds };
  }
  if (typeof query.q === "string" && query.q.trim()) filter.$text = { $search: query.q.trim().slice(0, 100) };
  const price: Record<string, number> = {};
  if (query.minPrice !== undefined) price.$gte = Math.max(0, Number(query.minPrice));
  if (query.maxPrice !== undefined) price.$lte = Math.max(0, Number(query.maxPrice));
  if (Object.keys(price).length) filter.basePricePerKgPaisa = price;

  const lotFilter: Record<string, unknown> = { status: { $in: ["available", "reserved"] }, availableGram: { $gt: 0 }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] };
  if (query.verificationLevel !== undefined) lotFilter.verificationLevel = { $gte: Math.min(4, Math.max(0, Number(query.verificationLevel))) };
  if (typeof query.sourceType === "string") lotFilter.sourceType = query.sourceType;
  if (Object.keys(lotFilter).length > 3 || query.availableToday !== "false") {
    const purchasableProductIds = await FishLot.distinct("productId", lotFilter);
    filter._id = { $in: purchasableProductIds };
  }

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 }, price_asc: { basePricePerKgPaisa: 1 }, price_desc: { basePricePerKgPaisa: -1 }, rating: { ratingAverage: -1, ratingCount: -1 },
  };
  const sort = sortMap[String(query.sort)] || sortMap.newest;
  const [data, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(skip).limit(limit).populate("speciesId", "nameBn nameEn imageUrl").populate("sellerId", "shopName slug logoUrl verificationStatus ratingAverage").lean(),
    Product.countDocuments(filter),
  ]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const getProductBySlug = async (slug: string) => {
  const product = await Product.findOne({ slug, status: "active" }).populate("speciesId").populate("categoryId").populate("sellerId", "shopName slug logoUrl description verificationStatus ratingAverage ratingCount").lean();
  const seller = product?.sellerId as
    | { verificationStatus?: string }
    | null
    | undefined;
  if (!product || seller?.verificationStatus !== "approved") throw new AppError(status.NOT_FOUND, "Product not found", ErrorCode.RESOURCE_NOT_FOUND);
  const lots = await FishLot.find({ productId: product._id, status: { $in: ["available", "reserved"] }, availableGram: { $gt: 0 }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] })
    .select("lotCode sourceType origin harvestAt availableGram priceOverridePerKgPaisa qualityGrade verificationLevel evidenceCompleteness freshness expiresAt")
    .sort({ verificationLevel: -1, harvestAt: -1 }).lean();
  return { ...product, lots };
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

const getOwnProducts = async (user: IRequestUser, query: Record<string, unknown>) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const { page, limit, skip } = getPagination(query as { page?: number; limit?: number });
  const filter: Record<string, unknown> = { sellerId: seller._id };
  if (typeof query.status === "string") filter.status = query.status;
  if (typeof query.q === "string" && query.q.trim()) {
    const search = new RegExp(escapeRegex(query.q.trim()), "i");
    filter.$or = [{ titleBn: search }, { titleEn: search }, { slug: search }];
  }
  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    title: { titleBn: 1 },
    price_asc: { basePricePerKgPaisa: 1 },
    price_desc: { basePricePerKgPaisa: -1 },
  };
  const sort = sortMap[String(query.sort)] ?? sortMap.newest;
  const [data, total] = await Promise.all([
    Product.find(filter)
      .populate("speciesId", "nameBn nameEn imageUrl active")
      .populate("categoryId", "nameBn nameEn slug active")
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const getOwnProduct = async (user: IRequestUser, productId: string) => {
  requireValidProductId(productId);
  const seller = await sellerService.requireApprovedSeller(user);
  const product = await Product.findOne({
    _id: productId,
    sellerId: seller._id,
  })
    .populate("speciesId", "nameBn nameEn imageUrl active")
    .populate("categoryId", "nameBn nameEn slug active")
    .lean();
  if (!product)
    throw new AppError(
      status.NOT_FOUND,
      "Product not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  return product;
};

const createProduct = async (user: IRequestUser, payload: Record<string, unknown> & { titleBn: string; slug?: string; speciesId: string; categoryId: string }) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const [category, species] = await Promise.all([
    Category.exists({ _id: payload.categoryId, active: true }),
    Species.findOne({
      _id: payload.speciesId,
      categoryId: payload.categoryId,
      active: true,
    }),
  ]);
  if (!category || !species) throw new AppError(status.UNPROCESSABLE_ENTITY, "Species does not belong to the selected active category", ErrorCode.VALIDATION_ERROR);
  const normalizedPayload = normalizeProductPayload(payload);
  const slug =
    (normalizedPayload.slug as string | undefined) ||
    toSlug(String(payload.titleEn || payload.titleBn));
  const duplicate = await Product.exists({ sellerId: seller._id, slug });
  if (duplicate)
    throw new AppError(
      status.CONFLICT,
      "A product with this slug already exists in your shop",
      ErrorCode.DUPLICATE_REQUEST,
    );
  return Product.create({ ...normalizedPayload, slug, sellerId: seller._id, status: "draft" });
};

const updateProduct = async (user: IRequestUser, productId: string, payload: Record<string, unknown>) => {
  requireValidProductId(productId);
  const seller = await sellerService.requireApprovedSeller(user);
  const product = await Product.findOne({ _id: productId, sellerId: seller._id });
  if (!product) throw new AppError(status.NOT_FOUND, "Product not found", ErrorCode.RESOURCE_NOT_FOUND);
  if (!SELLER_EDITABLE_PRODUCT_STATUSES.includes(product.status as ProductStatus)) throw new AppError(status.CONFLICT, "Product cannot be edited in its current state", ErrorCode.INVALID_STATE_TRANSITION);
  const normalizedPayload = normalizeProductPayload(payload);
  const nextMinOrderGram = Number(
    normalizedPayload.minOrderGram ?? product.minOrderGram,
  );
  const nextOrderStepGram = Number(
    normalizedPayload.orderStepGram ?? product.orderStepGram,
  );
  if (nextMinOrderGram % nextOrderStepGram !== 0) {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Minimum order must be a multiple of order step",
      ErrorCode.VALIDATION_ERROR,
    );
  }
  if (typeof normalizedPayload.slug === "string") {
    const duplicate = await Product.exists({
      sellerId: seller._id,
      slug: normalizedPayload.slug,
      _id: { $ne: product._id },
    });
    if (duplicate)
      throw new AppError(
        status.CONFLICT,
        "A product with this slug already exists in your shop",
        ErrorCode.DUPLICATE_REQUEST,
      );
  }
  const nextStatus = statusAfterSellerEdit(product.status as ProductStatus);
  product.set(normalizedPayload);
  product.status = nextStatus;
  if (nextStatus === "draft") product.moderationNote = undefined;
  return product.save();
};

const submitProduct = async (user: IRequestUser, productId: string) => {
  requireValidProductId(productId);
  const seller = await sellerService.requireApprovedSeller(user);
  const product = await Product.findOne({
    _id: productId,
    sellerId: seller._id,
  });
  if (!product)
    throw new AppError(
      status.NOT_FOUND,
      "Product not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  if (!["draft", "rejected"].includes(product.status))
    throw new AppError(status.CONFLICT, "Only draft or rejected products can be submitted", ErrorCode.INVALID_STATE_TRANSITION);

  const [categoryIsActive, speciesIsActive] = await Promise.all([
    Category.exists({ _id: product.categoryId, active: true }),
    Species.exists({
      _id: product.speciesId,
      categoryId: product.categoryId,
      active: true,
    }),
  ]);
  const readinessIssues = getProductReadinessIssues(product.toObject());
  if (!categoryIsActive || !speciesIsActive) {
    readinessIssues.push("Selected category and species must still be active");
  }
  if (readinessIssues.length > 0) {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Product is not ready for moderation",
      ErrorCode.VALIDATION_ERROR,
      { issues: readinessIssues },
    );
  }
  product.status = "pending";
  product.moderationNote = undefined;
  return product.save();
};

const setProductStatus = async (user: IRequestUser, productId: string, nextStatus: string) => {
  requireValidProductId(productId);
  const seller = await sellerService.requireApprovedSeller(user);
  const product = await Product.findOne({ _id: productId, sellerId: seller._id });
  if (!product) throw new AppError(status.NOT_FOUND, "Product not found", ErrorCode.RESOURCE_NOT_FOUND);
  if (!canSellerTransitionProduct(product.status as ProductStatus, nextStatus as ProductStatus)) throw new AppError(status.CONFLICT, "Invalid product status transition", ErrorCode.INVALID_STATE_TRANSITION);
  if (nextStatus === "archived") {
    const hasLiveInventory = await FishLot.exists({
      productId: product._id,
      sellerId: seller._id,
      status: { $in: ["draft", "available", "reserved", "quarantined"] },
      $or: [
        { availableGram: { $gt: 0 } },
        { reservedGram: { $gt: 0 } },
        { packedGram: { $gt: 0 } },
      ],
    });
    if (hasLiveInventory)
      throw new AppError(
        status.CONFLICT,
        "Product cannot be archived while live inventory remains",
        ErrorCode.INVALID_STATE_TRANSITION,
      );
  }
  const updated = await Product.findOneAndUpdate(
    {
      _id: product._id,
      sellerId: seller._id,
      status: product.status,
    },
    { $set: { status: nextStatus } },
    { new: true, runValidators: true },
  );
  if (!updated)
    throw new AppError(
      status.CONFLICT,
      "Product status changed concurrently; reload and try again",
      ErrorCode.INVALID_STATE_TRANSITION,
    );
  return updated;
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

export const catalogService = { getCategories, getSpecies, getProducts, getProductBySlug, getSeller, getPassport, getSuggestions, getOwnProducts, getOwnProduct, createProduct, updateProduct, submitProduct, setProductStatus, getOwnLots, createLot, getLot, updateLot, appendTraceEvent, adjustLot, getLedger };
