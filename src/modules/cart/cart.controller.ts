import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { cartService } from "./cart.service";

const identity = (req: Request, res: Response) => {
  const sessionId = cartService.ensureGuestSession(req.user, req.header("x-cart-session-id") || undefined);
  if (sessionId) res.setHeader("X-Cart-Session-Id", sessionId);
  return { user: req.user, sessionId };
};
const getCart = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Cart fetched", data: await cartService.getCart(identity(req, res)) }));
const addItem = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Cart item added", data: await cartService.addItem(identity(req, res), req.body) }));
const updateItem = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Cart item updated", data: await cartService.updateItem(identity(req, res), String(req.params.itemKey), req.body) }));
const removeItem = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Cart item removed", data: await cartService.removeItem(identity(req, res), String(req.params.itemKey)) }));
const clearCart = catchAsync(async (req: Request, res: Response) => { await cartService.clearCart(identity(req, res)); res.status(status.NO_CONTENT).send(); });
export const cartController = { getCart, addItem, updateItem, removeItem, clearCart };
