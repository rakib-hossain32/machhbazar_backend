import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { fulfillmentService } from "./fulfillment.service";

const getOrders = catchAsync(async (req: Request, res: Response) => {
  const result = await fulfillmentService.getOrders(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Seller orders fetched",
    ...result,
  });
});
const getOrder = catchAsync(async (req: Request, res: Response) =>
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Seller order fetched",
    data: await fulfillmentService.getOrder(
      req.user,
      String(req.params.sellerOrderNo),
    ),
  }),
);
const accept = catchAsync(async (req: Request, res: Response) =>
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Seller order accepted",
    data: await fulfillmentService.accept(req.user, String(req.params.id)),
  }),
);
const reject = catchAsync(async (req: Request, res: Response) =>
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Seller order rejected",
    data: await fulfillmentService.reject(
      req.user,
      String(req.params.id),
      req.body.reason,
    ),
  }),
);
const transition = catchAsync(async (req: Request, res: Response) =>
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Seller order status updated",
    data: await fulfillmentService.transition(
      req.user,
      String(req.params.id),
      req.body.status,
      req.body.note,
    ),
  }),
);
const setPackedWeight = catchAsync(async (req: Request, res: Response) =>
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Packed weight reconciled",
    data: await fulfillmentService.setPackedWeight(
      req.user,
      String(req.params.id),
      req.body,
    ),
  }),
);
const weightApproval = catchAsync(async (req: Request, res: Response) =>
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Weight approval resolved",
    data: await fulfillmentService.weightApproval(
      req.user,
      String(req.params.id),
      req.body.approved,
      req.body.reason,
    ),
  }),
);
const analytics = catchAsync(async (req: Request, res: Response) =>
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Seller analytics fetched",
    data: await fulfillmentService.analytics(req.user),
  }),
);
export const fulfillmentController = {
  getOrders,
  getOrder,
  accept,
  reject,
  transition,
  setPackedWeight,
  weightApproval,
  analytics,
};
