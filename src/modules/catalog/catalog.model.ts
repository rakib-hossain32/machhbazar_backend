import mongoose, { Schema } from "mongoose";

const integerValidator = {
  validator: Number.isInteger,
  message: "{PATH} must be an integer",
};

const imageSchema = new Schema(
  { url: { type: String, required: true }, alt: { type: String, required: true }, sortOrder: { type: Number, default: 0 } },
  { _id: false },
);

const variantSchema = new Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true },
    nameBn: { type: String, required: true, trim: true },
    nameEn: { type: String, trim: true },
    cutType: { type: String, required: true, enum: ["whole", "cleaned", "curry_cut", "steak", "fillet"] },
    chargeType: { type: String, required: true, enum: ["fixed", "per_kg"] },
    chargePaisa: { type: Number, required: true, min: 0, validate: integerValidator },
    estimatedYieldPercent: { type: Number, min: 0, max: 100 },
    active: { type: Boolean, default: true },
  },
  { _id: false },
);

const categorySchema = new Schema(
  {
    nameBn: { type: String, required: true, trim: true },
    nameEn: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    imageUrl: String,
    sortOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

const speciesSchema = new Schema(
  {
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    nameBn: { type: String, required: true, trim: true },
    nameEn: { type: String, required: true, trim: true },
    scientificName: String,
    aliases: { type: [String], default: [] },
    sourceTypes: [{ type: String, enum: ["river", "sea", "farm", "haor", "frozen"] }],
    nutrition: Schema.Types.Mixed,
    freshnessRuleKey: { type: String, required: true },
    imageUrl: String,
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);
speciesSchema.index({ nameBn: "text", nameEn: "text", aliases: "text" });

const productSchema = new Schema(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: "SellerProfile", required: true, index: true },
    speciesId: { type: Schema.Types.ObjectId, ref: "Species", required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    titleBn: { type: String, required: true, trim: true },
    titleEn: { type: String, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    descriptionBn: { type: String, required: true, trim: true },
    descriptionEn: String,
    images: { type: [imageSchema], default: [] },
    basePricePerKgPaisa: { type: Number, required: true, min: 1, validate: integerValidator },
    minOrderGram: { type: Number, required: true, min: 1, validate: integerValidator },
    orderStepGram: { type: Number, required: true, min: 1, validate: integerValidator },
    variants: { type: [variantSchema], default: [] },
    tags: { type: [String], default: [] },
    status: { type: String, enum: ["draft", "pending", "active", "paused", "rejected", "archived"], default: "draft", index: true },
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

const originSchema = new Schema(
  {
    country: { type: String, required: true, default: "Bangladesh" },
    division: String,
    district: String,
    waterBodyOrFarm: String,
    landingSite: String,
    geo: { type: { type: String, enum: ["Point"] }, coordinates: { type: [Number], validate: [(v: number[]) => !v.length || v.length === 2, "Geo coordinates must be [longitude, latitude]"] } },
  },
  { _id: false },
);

const fishLotSchema = new Schema(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: "SellerProfile", required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    speciesId: { type: Schema.Types.ObjectId, ref: "Species", required: true, index: true },
    lotCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    sourceType: { type: String, required: true, enum: ["wild", "farmed", "frozen"] },
    origin: { type: originSchema, required: true },
    harvestAt: { type: Date, required: true },
    receivedAt: Date,
    initialGram: { type: Number, required: true, min: 1 },
    availableGram: { type: Number, required: true, min: 0 },
    reservedGram: { type: Number, default: 0, min: 0 },
    packedGram: { type: Number, default: 0, min: 0 },
    soldGram: { type: Number, default: 0, min: 0 },
    wasteGram: { type: Number, default: 0, min: 0 },
    adjustedGram: { type: Number, default: 0 },
    priceOverridePerKgPaisa: { type: Number, min: 0 },
    qualityGrade: { type: String, enum: ["A", "B", "C", "rejected"] },
    verificationLevel: { type: Number, enum: [0, 1, 2, 3, 4], default: 1 },
    evidenceCompleteness: { type: Number, min: 0, max: 100, default: 0 },
    freshness: { baseScore: { type: Number, min: 0, max: 100 }, calculationVersion: String, lastCalculatedAt: Date },
    status: { type: String, enum: ["draft", "available", "reserved", "exhausted", "expired", "quarantined", "archived"], default: "draft", index: true },
    expiresAt: Date,
  },
  { timestamps: true, optimisticConcurrency: true },
);
fishLotSchema.index({ productId: 1, status: 1, harvestAt: -1 });
fishLotSchema.index({ sellerId: 1, status: 1 });
fishLotSchema.index({ status: 1, expiresAt: 1 });
fishLotSchema.pre("validate", function () {
  const accounted = this.availableGram + this.reservedGram + this.packedGram + this.soldGram + this.wasteGram;
  if (this.initialGram + this.adjustedGram !== accounted) {
    this.invalidate("initialGram", "Lot inventory ledger is out of balance");
  }
});

export const Category = mongoose.models.Category || mongoose.model("Category", categorySchema);
export const Species = mongoose.models.Species || mongoose.model("Species", speciesSchema);
export const Product = mongoose.models.Product || mongoose.model("Product", productSchema);
export const FishLot = mongoose.models.FishLot || mongoose.model("FishLot", fishLotSchema);
