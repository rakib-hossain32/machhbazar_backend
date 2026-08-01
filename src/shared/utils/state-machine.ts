import status from "http-status";
import { ErrorCode } from "../constants/error-codes";
import { AppError } from "../errors/app-error";

export const sellerOrderTransitions: Readonly<Record<string, readonly string[]>> = {
  placed: ["accepted", "rejected", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["weight_finalized", "cancelled"],
  weight_finalized: ["quality_checked"],
  quality_checked: ["ready_for_pickup"],
  ready_for_pickup: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: ["refunded"],
};

export const assertSellerOrderTransition = (current: string, next: string) => {
  if (!sellerOrderTransitions[current]?.includes(next)) {
    throw new AppError(status.CONFLICT, `Cannot transition seller order from ${current} to ${next}`, ErrorCode.INVALID_STATE_TRANSITION);
  }
};

export const deriveParentOrderStatus = (statuses: string[]) => {
  if (statuses.length === 0) return "cancelled";
  if (statuses.every((value) => value === "delivered")) return "completed";
  if (statuses.every((value) => ["rejected", "cancelled"].includes(value))) return "cancelled";
  if (statuses.every((value) => value === "refunded")) return "refunded";
  if (statuses.some((value) => value === "delivered") && statuses.some((value) => ["rejected", "cancelled", "refunded"].includes(value))) return "partially_completed";
  return "in_progress";
};
