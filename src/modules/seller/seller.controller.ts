import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { sellerService } from "./seller.service";

const apply = catchAsync(async (req: Request, res: Response) => {
  const data = await sellerService.apply(req.user, req.body);
  sendResponse(res, { status: status.OK, success: true, message: "Seller application saved", data });
});
const submit = catchAsync(async (req: Request, res: Response) => {
  const data = await sellerService.submit(req.user);
  sendResponse(res, { status: status.OK, success: true, message: "Seller application submitted", data });
});
const getProfile = catchAsync(async (req: Request, res: Response) => {
  const data = await sellerService.getOwnProfile(req.user);
  sendResponse(res, { status: status.OK, success: true, message: "Seller profile fetched", data });
});
const updateProfile = catchAsync(async (req: Request, res: Response) => {
  const data = await sellerService.updateOwnProfile(req.user, req.body);
  sendResponse(res, { status: status.OK, success: true, message: "Seller profile updated", data });
});
export const sellerController = { apply, submit, getProfile, updateProfile };
