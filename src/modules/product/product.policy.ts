export const PRODUCT_STATUSES = [
  "draft",
  "pending",
  "active",
  "paused",
  "rejected",
  "archived",
] as const;

export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const SELLER_EDITABLE_PRODUCT_STATUSES: ProductStatus[] = [
  "draft",
  "rejected",
  "paused",
];

const SELLER_STATUS_TRANSITIONS: Partial<
  Record<ProductStatus, ProductStatus[]>
> = {
  active: ["paused", "archived"],
  paused: ["active", "archived"],
};

export const canSellerTransitionProduct = (
  currentStatus: ProductStatus,
  nextStatus: ProductStatus,
) => Boolean(SELLER_STATUS_TRANSITIONS[currentStatus]?.includes(nextStatus));

export const statusAfterSellerEdit = (
  currentStatus: ProductStatus,
): ProductStatus =>
  currentStatus === "rejected" || currentStatus === "paused"
    ? "draft"
    : currentStatus;

type ProductReadinessInput = {
  titleBn?: string;
  descriptionBn?: string;
  images?: unknown[];
  variants?: Array<{ active?: boolean }>;
  basePricePerKgPaisa?: number;
  minOrderGram?: number;
  orderStepGram?: number;
};

export const getProductReadinessIssues = (
  product: ProductReadinessInput,
): string[] => {
  const issues: string[] = [];

  if (!product.titleBn?.trim()) issues.push("Bangla title is required");
  if (!product.descriptionBn?.trim())
    issues.push("Bangla description is required");
  if (!product.images?.length)
    issues.push("At least one product image is required");
  if (!product.variants?.some((variant) => variant.active !== false))
    issues.push("At least one active product variant is required");
  if (
    !Number.isInteger(product.basePricePerKgPaisa) ||
    (product.basePricePerKgPaisa ?? 0) <= 0
  ) {
    issues.push("Base price must be a positive integer in paisa");
  }
  if (
    !Number.isInteger(product.minOrderGram) ||
    (product.minOrderGram ?? 0) <= 0
  ) {
    issues.push("Minimum order weight must be a positive integer");
  }
  if (
    !Number.isInteger(product.orderStepGram) ||
    (product.orderStepGram ?? 0) <= 0
  ) {
    issues.push("Order step weight must be a positive integer");
  }
  if (
    Number.isInteger(product.minOrderGram) &&
    Number.isInteger(product.orderStepGram) &&
    (product.orderStepGram ?? 0) > 0 &&
    (product.minOrderGram ?? 0) % (product.orderStepGram ?? 1) !== 0
  ) {
    issues.push("Minimum order must be a multiple of order step");
  }

  return issues;
};
