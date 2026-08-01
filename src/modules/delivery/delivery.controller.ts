import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { deliveryService } from "./delivery.service";

const getZones = catchAsync(async (_req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Delivery zones fetched", data: await deliveryService.getZones() }));
const getSlots = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Delivery slots fetched", data: await deliveryService.getSlots(String(req.query.zoneId || ""), req.query.date ? String(req.query.date) : undefined) }));
const createZone = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Delivery zone created", data: await deliveryService.createZone(req.body) }));
const updateZone = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Delivery zone updated", data: await deliveryService.updateZone(String(req.params.id), req.body) }));
const createSlot = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Delivery slot created", data: await deliveryService.createSlot(req.body) }));
const updateSlot = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Delivery slot updated", data: await deliveryService.updateSlot(String(req.params.id), req.body) }));
export const deliveryController = { getZones, getSlots, createZone, updateZone, createSlot, updateSlot };
