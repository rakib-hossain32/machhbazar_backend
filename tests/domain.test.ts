import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateFreshness, calculateVariantCharge, calculateWeightAmount, withinWeightTolerance } from "../src/shared/utils/domain";

describe("integer-safe domain calculations", () => {
  it("calculates exact weight price in paisa", () => {
    assert.equal(calculateWeightAmount(85_000, 1_250), 106_250);
    assert.equal(calculateWeightAmount(33_333, 333), 11_100);
  });

  it("calculates fixed and per-kg cut charges", () => {
    assert.equal(calculateVariantCharge("fixed", 5_000, 1_250), 5_000);
    assert.equal(calculateVariantCharge("per_kg", 5_000, 1_250), 6_250);
  });

  it("enforces packed-weight tolerance", () => {
    assert.equal(withinWeightTolerance(1_000, 1_050, 500), true);
    assert.equal(withinWeightTolerance(1_000, 1_051, 500), false);
  });

  it("returns an explainable read-time freshness score", () => {
    const result = calculateFreshness({ harvestAt: new Date("2026-07-26T12:00:00Z"), now: new Date("2026-07-27T12:00:00Z"), qualityGrade: "A", evidenceCompleteness: 100, verificationLevel: 3 });
    assert.equal(result.score, 64);
    assert.equal(result.estimated, false);
    assert.equal(result.version, "freshness-v1");
    assert.equal(result.breakdown.agePenalty, 36);
  });
});
