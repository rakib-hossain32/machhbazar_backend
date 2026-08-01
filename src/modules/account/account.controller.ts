import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { accountService } from "./account.service";

const getMe = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Profile fetched", data: await accountService.getMe(req.user) }));
const updateMe = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Profile updated", data: await accountService.updateMe(req.user, req.body) }));
const getAddresses = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Addresses fetched", data: await accountService.getAddresses(req.user) }));
const createAddress = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Address created", data: await accountService.createAddress(req.user, req.body) }));
const updateAddress = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Address updated", data: await accountService.updateAddress(req.user, String(req.params.id), req.body) }));
const archiveAddress = catchAsync(async (req: Request, res: Response) => { await accountService.archiveAddress(req.user, String(req.params.id)); res.status(status.NO_CONTENT).send(); });
export const accountController = { getMe, updateMe, getAddresses, createAddress, updateAddress, archiveAddress };
