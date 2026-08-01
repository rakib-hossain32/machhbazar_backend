import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { trustService } from "./trust.service";

const createReview = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Review created", data: await trustService.createReview(req.user, req.body) }));
const updateReview = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Review updated", data: await trustService.updateReview(req.user, String(req.params.id), req.body) }));
const createDispute = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Dispute opened", data: await trustService.createDispute(req.user, req.body) }));
const getDisputes = catchAsync(async (req: Request, res: Response) => { const result = await trustService.getDisputes(req.user, req.query); sendResponse(res, { status: status.OK, success: true, message: "Disputes fetched", ...result }); });
const getDispute = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Dispute fetched", data: await trustService.getDispute(req.user, String(req.params.disputeNo)) }));
const respond = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Dispute response submitted", data: await trustService.respond(req.user, String(req.params.id), req.body.response, req.body.evidence) }));
const getRefunds = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Refunds fetched", data: await trustService.getRefunds(req.user) }));
export const trustController = { createReview, updateReview, createDispute, getDisputes, getDispute, respond, getRefunds };
