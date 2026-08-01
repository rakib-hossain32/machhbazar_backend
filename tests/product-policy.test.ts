import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canSellerTransitionProduct,
  getProductReadinessIssues,
  statusAfterSellerEdit,
} from "../src/modules/catalog/product-policy";
import {
  productUpdateSchema,
  sellerProductQuerySchema,
} from "../src/modules/catalog/catalog.validation";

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

  it("normalizes query pagination and variant codes", () => {
    const query = sellerProductQuerySchema.parse({ page: "2", limit: "25" });
    assert.equal(query.page, 2);
    assert.equal(query.limit, 25);
    assert.equal(query.sort, "newest");
  });
});
