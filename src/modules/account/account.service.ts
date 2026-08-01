import status from "http-status";
import mongoose from "mongoose";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { getAuthCollections } from "../auth/auth.helper";
import type { IRequestUser } from "../auth/auth.type";
import { DeliveryZone } from "../delivery/delivery.model";
import { Address } from "./account.model";

const getMe = async (user: IRequestUser) => {
  const { users } = await getAuthCollections();
  const result = await users.findOne({ _id: new mongoose.Types.ObjectId(user.id) }, { projection: { password: 0, passwordHash: 0 } });
  if (!result) throw new AppError(status.NOT_FOUND, "User not found", ErrorCode.RESOURCE_NOT_FOUND);
  return result;
};
const updateMe = async (user: IRequestUser, payload: Record<string, unknown>) => {
  const { users } = await getAuthCollections();
  await users.updateOne({ _id: new mongoose.Types.ObjectId(user.id) }, { $set: { ...payload, updatedAt: new Date() } });
  return getMe(user);
};
const getAddresses = (user: IRequestUser) => Address.find({ userId: user.id, archivedAt: null }).sort({ isDefault: -1, createdAt: -1 }).lean();

const validateZone = async (zoneId?: unknown) => {
  if (zoneId && !(await DeliveryZone.exists({ _id: zoneId, active: true }))) throw new AppError(status.UNPROCESSABLE_ENTITY, "Active delivery zone not found", ErrorCode.VALIDATION_ERROR);
};
const createAddress = async (user: IRequestUser, payload: Record<string, unknown> & { isDefault?: boolean; deliveryZoneId?: string }) => {
  await validateZone(payload.deliveryZoneId);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const count = await Address.countDocuments({ userId: user.id, archivedAt: null }).session(session);
      const isDefault = payload.isDefault || count === 0;
      if (isDefault) await Address.updateMany({ userId: user.id, archivedAt: null }, { $set: { isDefault: false } }, { session });
      const [address] = await Address.create([{ ...payload, userId: user.id, isDefault }], { session });
      return address;
    });
  } finally { await session.endSession(); }
};
const updateAddress = async (user: IRequestUser, id: string, payload: Record<string, unknown> & { isDefault?: boolean; deliveryZoneId?: string }) => {
  await validateZone(payload.deliveryZoneId);
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const address = await Address.findOne({ _id: id, userId: user.id, archivedAt: null }).session(session);
      if (!address) throw new AppError(status.NOT_FOUND, "Address not found", ErrorCode.RESOURCE_NOT_FOUND);
      if (payload.isDefault) await Address.updateMany({ userId: user.id, archivedAt: null, _id: { $ne: address._id } }, { $set: { isDefault: false } }, { session });
      address.set(payload);
      await address.save({ session });
      return address;
    });
  } finally { await session.endSession(); }
};
const archiveAddress = async (user: IRequestUser, id: string) => {
  const existing = await Address.findOne({ _id: id, userId: user.id, archivedAt: null });
  if (!existing) throw new AppError(status.NOT_FOUND, "Address not found", ErrorCode.RESOURCE_NOT_FOUND);
  const wasDefault = existing.isDefault;
  const address = await Address.findOneAndUpdate({ _id: existing._id, archivedAt: null }, { $set: { archivedAt: new Date(), isDefault: false } }, { new: true });
  if (!address) throw new AppError(status.NOT_FOUND, "Address not found", ErrorCode.RESOURCE_NOT_FOUND);
  if (wasDefault) {
    const replacement = await Address.findOne({ userId: user.id, archivedAt: null }).sort({ createdAt: -1 });
    if (replacement) { replacement.isDefault = true; await replacement.save(); }
  }
};
export const accountService = { getMe, updateMe, getAddresses, createAddress, updateAddress, archiveAddress };
