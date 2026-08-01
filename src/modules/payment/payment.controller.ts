import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { paymentService } from "./payment.service";
const mockWebhook = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Payment webhook processed", data: await paymentService.handleMockWebhook(req.body, req.header("x-webhook-signature") || "") }));
export const paymentController = { mockWebhook };
