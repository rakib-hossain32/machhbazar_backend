import status from "http-status";
import { Types } from "mongoose";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { toSlug } from "../../shared/utils/domain";
import { getPagination } from "../../shared/utils/pagination";
import type { IRequestUser } from "../auth/auth.type";
import { Category, FishLot, Species } from "../catalog/catalog.model";
import { SellerProfile } from "../seller/seller.model";
import { sellerService } from "../seller/seller.service";
import { Product } from "./product.model";
import {
  canSellerTransitionProduct,
  getProductReadinessIssues,
  SELLER_EDITABLE_PRODUCT_STATUSES,
  statusAfterSellerEdit,
  type ProductStatus,
} from "./product.policy";

type ProductCreatePayload = Record<string, unknown> & {
  titleBn: string;
  titleEn?: string;
  slug?: string;
  speciesId: string;
  categoryId: string;
};

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

const isDuplicateKeyError = (error: unknown): error is { code: number } =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === 11000;

const duplicateSlugError = () =>
  new AppError(
    status.CONFLICT,
    "A product with this slug already exists in your shop",
    ErrorCode.DUPLICATE_REQUEST,
  );

const requireValidProductId = (productId: string) => {
  if (!Types.ObjectId.isValid(productId)) {
    throw new AppError(
      status.BAD_REQUEST,
      "Invalid product identifier",
      ErrorCode.VALIDATION_ERROR,
    );
  }
};

const getApprovedSellerIds = () =>
  SellerProfile.distinct("_id", { verificationStatus: "approved" });

const getProducts = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = getPagination(query);
  const approvedSellerIds = await getApprovedSellerIds();
  const filter: Record<string, unknown> = {
    status: "active",
    sellerId: { $in: approvedSellerIds },
  };

  if (typeof query.category === "string") filter.categoryId = query.category;
  if (typeof query.species === "string") filter.speciesId = query.species;
  if (typeof query.seller === "string") {
    filter.sellerId = { $eq: query.seller, $in: approvedSellerIds };
  }
  if (typeof query.q === "string" && query.q) {
    filter.$text = { $search: query.q };
  }

  const price: Record<string, number> = {};
  if (typeof query.minPrice === "number") price.$gte = query.minPrice;
  if (typeof query.maxPrice === "number") price.$lte = query.maxPrice;
  if (Object.keys(price).length > 0) filter.basePricePerKgPaisa = price;

  const lotFilter: Record<string, unknown> = {
    status: { $in: ["available", "reserved"] },
    availableGram: { $gt: 0 },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  };
  if (typeof query.verificationLevel === "number") {
    lotFilter.verificationLevel = { $gte: query.verificationLevel };
  }
  if (typeof query.sourceType === "string") {
    lotFilter.sourceType = query.sourceType;
  }
  if (
    query.availableToday !== false ||
    query.verificationLevel !== undefined ||
    query.sourceType !== undefined
  ) {
    const purchasableProductIds = await FishLot.distinct(
      "productId",
      lotFilter,
    );
    filter._id = { $in: purchasableProductIds };
  }

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 },
    price_asc: { basePricePerKgPaisa: 1 },
    price_desc: { basePricePerKgPaisa: -1 },
    rating: { ratingAverage: -1, ratingCount: -1 },
  };
  const sort = sortMap[String(query.sort)] ?? sortMap.newest;
  const [data, total] = await Promise.all([
    Product.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate("speciesId", "nameBn nameEn imageUrl")
      .populate(
        "sellerId",
        "shopName slug logoUrl verificationStatus ratingAverage",
      )
      .lean(),
    Product.countDocuments(filter),
  ]);

  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

const populatePublicProduct = <T extends ReturnType<typeof Product.findOne>>(
  query: T,
) =>
  query
    .populate("speciesId")
    .populate("categoryId")
    .populate(
      "sellerId",
      "shopName slug logoUrl description verificationStatus ratingAverage ratingCount",
    );

const attachPurchasableLots = async (product: Record<string, unknown>) => {
  const lots = await FishLot.find({
    productId: product._id,
    status: { $in: ["available", "reserved"] },
    availableGram: { $gt: 0 },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  })
    .select(
      "lotCode sourceType origin harvestAt availableGram priceOverridePerKgPaisa qualityGrade verificationLevel evidenceCompleteness freshness expiresAt",
    )
    .sort({ verificationLevel: -1, harvestAt: -1 })
    .lean();

  return { ...product, lots };
};

const getProductBySellerSlug = async (
  sellerSlug: string,
  productSlug: string,
) => {
  const seller = await SellerProfile.findOne({
    slug: sellerSlug,
    verificationStatus: "approved",
  }).select("_id");
  if (!seller) {
    throw new AppError(
      status.NOT_FOUND,
      "Product not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  }

  const product = await populatePublicProduct(
    Product.findOne({
      sellerId: seller._id,
      slug: productSlug,
      status: "active",
    }),
  ).lean();
  if (!product) {
    throw new AppError(
      status.NOT_FOUND,
      "Product not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  }

  return attachPurchasableLots(product as unknown as Record<string, unknown>);
};

const getProductBySlug = async (slug: string) => {
  const approvedSellerIds = await getApprovedSellerIds();
  const products = await Product.find({
    slug,
    status: "active",
    sellerId: { $in: approvedSellerIds },
  })
    .limit(2)
    .populate("speciesId")
    .populate("categoryId")
    .populate(
      "sellerId",
      "shopName slug logoUrl description verificationStatus ratingAverage ratingCount",
    )
    .lean();

  if (products.length === 0) {
    throw new AppError(
      status.NOT_FOUND,
      "Product not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  }
  if (products.length > 1) {
    throw new AppError(
      status.CONFLICT,
      "Product slug is ambiguous; use the seller-scoped product URL",
      ErrorCode.DUPLICATE_REQUEST,
    );
  }

  return attachPurchasableLots(
    products[0] as unknown as Record<string, unknown>,
  );
};

const getOwnProducts = async (
  user: IRequestUser,
  query: Record<string, unknown>,
) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const { page, limit, skip } = getPagination(query);
  const filter: Record<string, unknown> = { sellerId: seller._id };

  if (typeof query.status === "string") filter.status = query.status;
  if (typeof query.q === "string" && query.q) {
    const search = new RegExp(escapeRegex(query.q), "i");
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
  if (!product) {
    throw new AppError(
      status.NOT_FOUND,
      "Product not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  }
  return product;
};

const createProduct = async (
  user: IRequestUser,
  payload: ProductCreatePayload,
) => {
  const seller = await sellerService.requireApprovedSeller(user);
  const [category, species] = await Promise.all([
    Category.exists({ _id: payload.categoryId, active: true }),
    Species.exists({
      _id: payload.speciesId,
      categoryId: payload.categoryId,
      active: true,
    }),
  ]);
  if (!category || !species) {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Species does not belong to the selected active category",
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const normalizedPayload = normalizeProductPayload(payload);
  const slug =
    (normalizedPayload.slug as string | undefined) ||
    toSlug(payload.titleEn || payload.titleBn);
  if (!slug) {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "A valid product slug could not be generated",
      ErrorCode.VALIDATION_ERROR,
    );
  }

  try {
    return await Product.create({
      ...normalizedPayload,
      slug,
      sellerId: seller._id,
      status: "draft",
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) throw duplicateSlugError();
    throw error;
  }
};

const updateProduct = async (
  user: IRequestUser,
  productId: string,
  payload: Record<string, unknown>,
) => {
  requireValidProductId(productId);
  const seller = await sellerService.requireApprovedSeller(user);
  const product = await Product.findOne({
    _id: productId,
    sellerId: seller._id,
  });
  if (!product) {
    throw new AppError(
      status.NOT_FOUND,
      "Product not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  }
  if (
    !SELLER_EDITABLE_PRODUCT_STATUSES.includes(
      product.status as ProductStatus,
    )
  ) {
    throw new AppError(
      status.CONFLICT,
      "Product cannot be edited in its current state",
      ErrorCode.INVALID_STATE_TRANSITION,
    );
  }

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

  const nextStatus = statusAfterSellerEdit(product.status as ProductStatus);
  product.set(normalizedPayload);
  product.status = nextStatus;
  if (nextStatus === "draft") product.moderationNote = undefined;

  try {
    return await product.save();
  } catch (error) {
    if (isDuplicateKeyError(error)) throw duplicateSlugError();
    throw error;
  }
};

const submitProduct = async (user: IRequestUser, productId: string) => {
  requireValidProductId(productId);
  const seller = await sellerService.requireApprovedSeller(user);
  const product = await Product.findOne({
    _id: productId,
    sellerId: seller._id,
  });
  if (!product) {
    throw new AppError(
      status.NOT_FOUND,
      "Product not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  }
  if (!["draft", "rejected"].includes(product.status)) {
    throw new AppError(
      status.CONFLICT,
      "Only draft or rejected products can be submitted",
      ErrorCode.INVALID_STATE_TRANSITION,
    );
  }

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

const setProductStatus = async (
  user: IRequestUser,
  productId: string,
  nextStatus: ProductStatus,
) => {
  requireValidProductId(productId);
  const seller = await sellerService.requireApprovedSeller(user);
  const product = await Product.findOne({
    _id: productId,
    sellerId: seller._id,
  });
  if (!product) {
    throw new AppError(
      status.NOT_FOUND,
      "Product not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  }
  if (
    !canSellerTransitionProduct(
      product.status as ProductStatus,
      nextStatus,
    )
  ) {
    throw new AppError(
      status.CONFLICT,
      "Invalid product status transition",
      ErrorCode.INVALID_STATE_TRANSITION,
    );
  }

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
    if (hasLiveInventory) {
      throw new AppError(
        status.CONFLICT,
        "Product cannot be archived while live inventory remains",
        ErrorCode.INVALID_STATE_TRANSITION,
      );
    }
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
  if (!updated) {
    throw new AppError(
      status.CONFLICT,
      "Product status changed concurrently; reload and try again",
      ErrorCode.INVALID_STATE_TRANSITION,
    );
  }
  return updated;
};

export const productService = {
  getProducts,
  getProductBySlug,
  getProductBySellerSlug,
  getOwnProducts,
  getOwnProduct,
  createProduct,
  updateProduct,
  submitProduct,
  setProductStatus,
};
