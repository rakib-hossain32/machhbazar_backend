import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { mediaService } from "./media.service";
import {
  mediaUploadCompleteSchema,
  mediaUploadDeleteSchema,
  mediaUploadPresignSchema,
} from "./media.type";
import { AppError } from "../../shared/errors/app-error";
import { ErrorCode } from "../../shared/constants/error-codes";

const createPresign = catchAsync(async (req: Request, res: Response) => {
  const payload = mediaUploadPresignSchema.parse(req.body);
  const result = await mediaService.createMediaPresign(req.user.id, payload);

  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Presigned upload created",
    data: result,
  });
});

const createPrivatePresign = catchAsync(async (req: Request, res: Response) => {
  const payload = mediaUploadPresignSchema.parse(req.body);
  if (!(["kyc", "dispute"] as string[]).includes(payload.purpose)) throw new AppError(status.UNPROCESSABLE_ENTITY, "Private upload intent only accepts KYC or dispute evidence", ErrorCode.VALIDATION_ERROR);
  const result = await mediaService.createMediaPresign(req.user.id, payload);
  sendResponse(res, { status: status.OK, success: true, message: "Private upload intent created", data: result });
});

const completeUpload = catchAsync(async (req: Request, res: Response) => {
  const payload = mediaUploadCompleteSchema.parse(req.body);
  const result = await mediaService.completeMediaUpload(req.user.id, payload);

  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Upload verified",
    data: result,
  });
});

const deleteUploads = catchAsync(async (req: Request, res: Response) => {
  const payload = mediaUploadDeleteSchema.parse(req.body);
  const result = await mediaService.deleteMediaUploads(req.user.id, payload);

  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Uploads deleted",
    data: result,
  });
});

export const mediaController = {
  createPresign,
  createPrivatePresign,
  completeUpload,
  deleteUploads,
};
