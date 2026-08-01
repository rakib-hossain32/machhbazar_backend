import type { Request, Response } from "express";
import status from "http-status";
import { ErrorCode } from "../../shared/constants/error-codes";
import { AppError } from "../../shared/errors/app-error";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { checkoutService } from "./checkout.service";

const quote = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Checkout quote generated", data: await checkoutService.quote(req.user, req.body) }));
const placeOrder = catchAsync(async (req: Request, res: Response) => {
  const idempotencyKey = req.header("idempotency-key")?.trim();
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 200) throw new AppError(status.BAD_REQUEST, "A valid Idempotency-Key header is required", ErrorCode.VALIDATION_ERROR);
  sendResponse(res, { status: status.CREATED, success: true, message: "Order placed", data: await checkoutService.placeOrder(req.user, req.body, idempotencyKey) });
});
export const checkoutController = { quote, placeOrder };
