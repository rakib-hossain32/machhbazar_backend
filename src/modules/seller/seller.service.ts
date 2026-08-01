import status from "http-status";
import { Types } from "mongoose";
import { Role } from "../auth/auth.constants";
import type { IRequestUser } from "../auth/auth.type";
import { AppError } from "../../shared/errors/app-error";
import { ErrorCode } from "../../shared/constants/error-codes";
import { toSlug } from "../../shared/utils/domain";
import { DeliveryZone } from "../delivery/delivery.model";
import { SellerProfile } from "./seller.model";

type SellerApplicationPayload = Record<string, unknown> & {
  shopName: string;
  slug?: string;
  documents?: unknown[];
  serviceZones?: string[];
};

const validateApplicationReferences = async (
  userId: string,
  payload: Pick<SellerApplicationPayload, "documents" | "serviceZones">,
) => {
  const privateAssetPrefix = `machhbazar/users/${userId}/private/`;
  const documents = (payload.documents ?? []) as Array<{
    privateAssetKey?: unknown;
  }>;

  if (
    documents.some(
      (document) =>
        typeof document.privateAssetKey !== "string" ||
        !document.privateAssetKey.startsWith(privateAssetPrefix),
    )
  ) {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Verification documents must use private assets owned by the applicant",
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const uniqueZoneIds = [...new Set(payload.serviceZones ?? [])];
  if (uniqueZoneIds.length !== (payload.serviceZones ?? []).length) {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "Service zones must be unique",
      ErrorCode.VALIDATION_ERROR,
    );
  }

  if (uniqueZoneIds.length > 0) {
    const activeZoneCount = await DeliveryZone.countDocuments({
      _id: { $in: uniqueZoneIds },
      active: true,
    });

    if (activeZoneCount !== uniqueZoneIds.length) {
      throw new AppError(
        status.UNPROCESSABLE_ENTITY,
        "Every service zone must reference an active delivery zone",
        ErrorCode.VALIDATION_ERROR,
      );
    }
  }
};

const apply = async (user: IRequestUser, payload: SellerApplicationPayload) => {
  await validateApplicationReferences(user.id, payload);
  const existing = await SellerProfile.findOne({ userId: user.id });
  if (
    existing &&
    !["draft", "changes_requested", "rejected"].includes(
      existing.verificationStatus,
    )
  ) {
    throw new AppError(
      status.CONFLICT,
      "Submitted or approved applications cannot be overwritten",
      ErrorCode.INVALID_STATE_TRANSITION,
    );
  }

  const slug = payload.slug || toSlug(payload.shopName);
  const duplicate = await SellerProfile.exists({
    slug,
    userId: { $ne: user.id },
  });
  if (duplicate)
    throw new AppError(
      status.CONFLICT,
      "Shop slug is already in use",
      ErrorCode.DUPLICATE_REQUEST,
    );

  return SellerProfile.findOneAndUpdate(
    { userId: new Types.ObjectId(user.id) },
    { $set: { ...payload, slug, verificationStatus: "draft" } },
    { upsert: true, new: true, runValidators: true },
  );
};

const submit = async (user: IRequestUser) => {
  const application = await SellerProfile.findOne({ userId: user.id }).select(
    "+documents.privateAssetKey",
  );
  if (!application)
    throw new AppError(
      status.NOT_FOUND,
      "Seller application not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  if (
    !["draft", "changes_requested"].includes(application.verificationStatus)
  ) {
    throw new AppError(
      status.CONFLICT,
      "Application cannot be submitted in its current state",
      ErrorCode.INVALID_STATE_TRANSITION,
    );
  }
  if (!application.documents.length) {
    throw new AppError(
      status.UNPROCESSABLE_ENTITY,
      "At least one verification document is required",
      ErrorCode.VALIDATION_ERROR,
    );
  }
  application.verificationStatus = "submitted";
  await application.save();
  return application;
};

const getOwnProfile = async (user: IRequestUser) => {
  const profile = await SellerProfile.findOne({ userId: user.id });
  if (!profile)
    throw new AppError(
      status.NOT_FOUND,
      "Seller profile not found",
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  return profile;
};

const requireApprovedSeller = async (user: IRequestUser) => {
  if (user.role !== Role.SELLER && user.role !== Role.ADMIN) {
    throw new AppError(
      status.FORBIDDEN,
      "Approved seller access is required",
      ErrorCode.FORBIDDEN,
    );
  }
  const profile = await SellerProfile.findOne({
    userId: user.id,
    verificationStatus: "approved",
  });
  if (!profile)
    throw new AppError(
      status.FORBIDDEN,
      "Seller profile is not approved",
      ErrorCode.FORBIDDEN,
    );
  return profile;
};

const updateOwnProfile = async (
  user: IRequestUser,
  payload: Record<string, unknown>,
) => {
  await requireApprovedSeller(user);
  if (Array.isArray(payload.serviceZones)) {
    await validateApplicationReferences(user.id, {
      serviceZones: payload.serviceZones as string[],
    });
  }
  return SellerProfile.findOneAndUpdate(
    { userId: user.id, verificationStatus: "approved" },
    { $set: payload },
    { new: true, runValidators: true },
  );
};

export const sellerService = {
  apply,
  submit,
  getOwnProfile,
  requireApprovedSeller,
  updateOwnProfile,
};
