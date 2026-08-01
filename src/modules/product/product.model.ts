import mongoose, { Schema } from "mongoose";

const integerValidator = {
  validator: Number.isInteger,
  message: "{PATH} must be an integer",
};

const imageSchema = new Schema(
  {
    url: { type: String, required: true },
    alt: { type: String, required: true },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false },
);

const variantSchema = new Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true },
    nameBn: { type: String, required: true, trim: true },
    nameEn: { type: String, trim: true },
    cutType: {
      type: String,
      required: true,
      enum: ["whole", "cleaned", "curry_cut", "steak", "fillet"],
    },
    chargeType: { type: String, required: true, enum: ["fixed", "per_kg"] },
    chargePaisa: {
      type: Number,
      required: true,
      min: 0,
      validate: integerValidator,
    },
    estimatedYieldPercent: { type: Number, min: 0, max: 100 },
    active: { type: Boolean, default: true },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: "SellerProfile",
      required: true,
      index: true,
    },
    speciesId: {
      type: Schema.Types.ObjectId,
      ref: "Species",
      required: true,
      index: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      index: true,
    },
    titleBn: { type: String, required: true, trim: true },
    titleEn: { type: String, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    descriptionBn: { type: String, required: true, trim: true },
    descriptionEn: String,
    images: { type: [imageSchema], default: [] },
    basePricePerKgPaisa: {
      type: Number,
      required: true,
      min: 1,
      validate: integerValidator,
    },
    minOrderGram: {
      type: Number,
      required: true,
      min: 1,
      validate: integerValidator,
    },
    orderStepGram: {
      type: Number,
      required: true,
      min: 1,
      validate: integerValidator,
    },
    variants: { type: [variantSchema], default: [] },
    tags: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["draft", "pending", "active", "paused", "rejected", "archived"],
      default: "draft",
      index: true,
    },
    moderationNote: String,
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    soldGram: { type: Number, default: 0, min: 0, validate: integerValidator },
  },
  { timestamps: true, optimisticConcurrency: true },
);

productSchema.index({ sellerId: 1, slug: 1 }, { unique: true });
productSchema.index({ sellerId: 1, status: 1, createdAt: -1 });
productSchema.index({ status: 1, categoryId: 1, basePricePerKgPaisa: 1 });
productSchema.index({ titleBn: "text", titleEn: "text", tags: "text" });

export const Product =
  mongoose.models.Product || mongoose.model("Product", productSchema);
