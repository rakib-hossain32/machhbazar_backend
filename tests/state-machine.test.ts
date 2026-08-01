import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../src/shared/errors/app-error";
import { assertSellerOrderTransition, deriveParentOrderStatus } from "../src/shared/utils/state-machine";

describe("seller order state machine", () => {
  it("accepts valid forward-only transitions", () => {
    assert.doesNotThrow(() => assertSellerOrderTransition("placed", "accepted"));
    assert.doesNotThrow(() => assertSellerOrderTransition("out_for_delivery", "delivered"));
  });

  it("rejects delivered-to-preparing rollback", () => {
    assert.throws(() => assertSellerOrderTransition("delivered", "preparing"), AppError);
  });

  it("derives parent status from independent seller orders", () => {
    assert.equal(deriveParentOrderStatus(["delivered", "delivered"]), "completed");
    assert.equal(deriveParentOrderStatus(["delivered", "rejected"]), "partially_completed");
    assert.equal(deriveParentOrderStatus(["rejected", "cancelled"]), "cancelled");
    assert.equal(deriveParentOrderStatus(["preparing", "accepted"]), "in_progress");
  });
});
