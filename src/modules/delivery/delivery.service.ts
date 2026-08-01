import status from "http-status";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { DeliverySlot, DeliveryZone } from "./delivery.model";

const getZones = () => DeliveryZone.find({ active: true }).sort({ name: 1 }).lean();
const getSlots = (zoneId: string, date?: string) => DeliverySlot.find({ zoneId, active: true, cutoffAt: { $gt: new Date() }, ...(date ? { date } : {}), $expr: { $lt: [{ $add: ["$bookedCount", "$reservedCount"] }, "$capacity"] } }).sort({ date: 1, startMinute: 1 }).lean();
const createZone = (payload: Record<string, unknown>) => DeliveryZone.create(payload);
const updateZone = async (id: string, payload: Record<string, unknown>) => {
  const result = await DeliveryZone.findByIdAndUpdate(id, { $set: payload }, { new: true, runValidators: true });
  if (!result) throw new AppError(status.NOT_FOUND, "Delivery zone not found", ErrorCode.RESOURCE_NOT_FOUND);
  return result;
};
const createSlot = async (payload: Record<string, unknown>) => {
  if (!(await DeliveryZone.exists({ _id: payload.zoneId, active: true }))) throw new AppError(status.UNPROCESSABLE_ENTITY, "Active delivery zone not found", ErrorCode.VALIDATION_ERROR);
  return DeliverySlot.create(payload);
};
const updateSlot = async (id: string, payload: Record<string, unknown>) => {
  const result = await DeliverySlot.findByIdAndUpdate(id, { $set: payload }, { new: true, runValidators: true });
  if (!result) throw new AppError(status.NOT_FOUND, "Delivery slot not found", ErrorCode.RESOURCE_NOT_FOUND);
  return result;
};
export const deliveryService = { getZones, getSlots, createZone, updateZone, createSlot, updateSlot };
