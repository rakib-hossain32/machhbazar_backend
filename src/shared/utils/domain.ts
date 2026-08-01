import { randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { z } from "zod";

export const objectIdSchema = z.string().refine(Types.ObjectId.isValid, {
  message: "Invalid identifier",
});

export const nonNegativeInteger = z.number().int().nonnegative();
export const positiveInteger = z.number().int().positive();
export const basisPoints = z.number().int().min(0).max(10_000);

export const makePublicNumber = (prefix: string) => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `${prefix}-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
};

export const toSlug = (value: string) =>
  value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

export const calculateWeightAmount = (
  unitPricePerKgPaisa: number,
  weightGram: number,
) => Math.round((unitPricePerKgPaisa * weightGram) / 1000);

export const calculateVariantCharge = (
  chargeType: "fixed" | "per_kg",
  chargePaisa: number,
  weightGram: number,
) =>
  chargeType === "fixed"
    ? chargePaisa
    : calculateWeightAmount(chargePaisa, weightGram);

export const withinWeightTolerance = (
  requestedGram: number,
  packedGram: number,
  toleranceBps: number,
) => packedGram <= requestedGram + Math.floor((requestedGram * toleranceBps) / 10_000);

export const calculateFreshness = (input: {
  harvestAt: Date;
  qualityGrade?: "A" | "B" | "C" | "rejected";
  evidenceCompleteness: number;
  verificationLevel: number;
  now?: Date;
}) => {
  const now = input.now ?? new Date();
  const ageHours = Math.max(0, (now.getTime() - input.harvestAt.getTime()) / 3_600_000);
  const agePenalty = Math.min(60, Math.floor(ageHours * 1.5));
  const qualityPenalty = ({ A: 0, B: 10, C: 25, rejected: 100 } as const)[input.qualityGrade ?? "B"];
  const evidencePenalty = Math.round((100 - input.evidenceCompleteness) * 0.15);
  const verificationPenalty = Math.max(0, 3 - input.verificationLevel) * 5;
  return {
    score: Math.max(0, Math.min(100, 100 - agePenalty - qualityPenalty - evidencePenalty - verificationPenalty)),
    estimated: input.evidenceCompleteness < 80 || input.verificationLevel < 2,
    version: "freshness-v1",
    breakdown: { ageHours: Math.round(ageHours * 10) / 10, agePenalty, qualityPenalty, evidencePenalty, verificationPenalty },
  };
};
