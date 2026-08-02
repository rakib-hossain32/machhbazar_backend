import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canSellerTransitionProduct,
  getProductReadinessIssues,
  statusAfterSellerEdit,
} from "../src/modules/product/product.policy";
import {
  productCreateSchema,
  productUpdateSchema,
  publicProductQuerySchema,
  sellerProductQuerySchema,
} from "../src/modules/product/product.validation";

describe("seller product policy", () => {
  it("forces edited rejected and paused products back to draft", () => {
    assert.equal(statusAfterSellerEdit("rejected"), "draft");
    assert.equal(statusAfterSellerEdit("paused"), "draft");
    assert.equal(statusAfterSellerEdit("draft"), "draft");
  });

  it("allows only moderated seller status transitions", () => {
    assert.equal(canSellerTransitionProduct("active", "paused"), true);
    assert.equal(canSellerTransitionProduct("paused", "active"), true);
    assert.equal(canSellerTransitionProduct("draft", "active"), false);
    assert.equal(canSellerTransitionProduct("rejected", "active"), false);
  });

  it("reports incomplete products before moderation submission", () => {
    const issues = getProductReadinessIssues({
      titleBn: "ইলিশ",
      descriptionBn: "Fresh fish",
      images: [],
      variants: [{ active: false }],
      basePricePerKgPaisa: 100_000,
      minOrderGram: 750,
      orderStepGram: 500,
    });

    assert.ok(issues.includes("At least one product image is required"));
    assert.ok(issues.includes("At least one active product variant is required"));
    assert.ok(issues.includes("Minimum order must be a multiple of order step"));
  });

  it("accepts complete products", () => {
    assert.deepEqual(
      getProductReadinessIssues({
        titleBn: "ইলিশ",
        descriptionBn: "Fresh fish",
        images: [{}],
        variants: [{ active: true }],
        basePricePerKgPaisa: 100_000,
        minOrderGram: 1_000,
        orderStepGram: 500,
      }),
      [],
    );
  });
});

describe("seller product request validation", () => {
  it("rejects empty product updates", () => {
    assert.equal(productUpdateSchema.safeParse({}).success, false);
  });

  it("normalizes seller query pagination", () => {
    const query = sellerProductQuerySchema.parse({ page: "2", limit: "25" });
    assert.equal(query.page, 2);
    assert.equal(query.limit, 25);
    assert.equal(query.sort, "newest");
  });

  it("normalizes variant codes and applies create-only defaults", () => {
    const product = productCreateSchema.parse({
      speciesId: "507f1f77bcf86cd799439011",
      categoryId: "507f191e810c19729de860ea",
      titleBn: "Fresh Hilsa",
      descriptionBn: "Freshly sourced Hilsa fish",
      basePricePerKgPaisa: 120_000,
      minOrderGram: 1_000,
      orderStepGram: 500,
      variants: [
        {
          code: "whole",
          nameBn: "Whole",
          cutType: "whole",
          chargeType: "fixed",
          chargePaisa: 0,
        },
      ],
    });

    assert.equal(product.variants[0].code, "WHOLE");
    assert.deepEqual(product.images, []);
    assert.deepEqual(product.tags, []);
  });

  it("validates and coerces public product filters", () => {
    const query = publicProductQuerySchema.parse({
      availableToday: "false",
      minPrice: "1000",
      maxPrice: "2000",
    });

    assert.equal(query.availableToday, false);
    assert.equal(query.minPrice, 1_000);
    assert.equal(query.maxPrice, 2_000);
    assert.equal(
      publicProductQuerySchema.safeParse({ minPrice: "2000", maxPrice: "1000" })
        .success,
      false,
    );
  });
});
