import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { adminService } from "./admin.service";

const getDashboard = catchAsync(async (_req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Admin dashboard fetched", data: await adminService.getDashboard() }));

const getSellerApplications = catchAsync(async (req: Request, res: Response) => { const result = await adminService.getSellerApplications(req.query); sendResponse(res, { status: status.OK, success: true, message: "Seller applications fetched", ...result }); });
const decideSeller = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Seller application decision recorded", data: await adminService.decideSeller(req.user, String(req.params.id), req.body, req.requestId) }));
const decideProduct = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Product moderation decision recorded", data: await adminService.decideProduct(req.user, String(req.params.id), req.body, req.requestId) }));
const quarantineLot = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Lot quality status updated", data: await adminService.quarantineLot(req.user, String(req.params.id), req.body, req.requestId) }));
const getUsers = catchAsync(async (req: Request, res: Response) => { const result = await adminService.getUsers(req.query); sendResponse(res, { status: status.OK, success: true, message: "Users fetched", ...result }); });
const setUserStatus = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "User status updated", data: await adminService.setUserStatus(req.user, String(req.params.id), req.body.status, req.body.reason, req.requestId) }));
const createCategory = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Category created", data: await adminService.createCategory(req.body) }));
const updateCategory = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Category updated", data: await adminService.updateCategory(String(req.params.id), req.body) }));
const createSpecies = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Species created", data: await adminService.createSpecies(req.body) }));
const updateSpecies = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Species updated", data: await adminService.updateSpecies(String(req.params.id), req.body) }));
const getAuditLogs = catchAsync(async (req: Request, res: Response) => { const result = await adminService.getAuditLogs(req.query); sendResponse(res, { status: status.OK, success: true, message: "Audit logs fetched", ...result }); });
const getProducts = catchAsync(async (req: Request, res: Response) => { const result = await adminService.getProducts(req.query); sendResponse(res, { status: status.OK, success: true, message: "Products fetched", ...result }); });
const getOrders = catchAsync(async (req: Request, res: Response) => { const result = await adminService.getOrders(req.query); sendResponse(res, { status: status.OK, success: true, message: "Orders fetched", ...result }); });
const getDisputes = catchAsync(async (req: Request, res: Response) => { const result = await adminService.getDisputes(req.query); sendResponse(res, { status: status.OK, success: true, message: "Disputes fetched", ...result }); });
const resolveDispute = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Dispute resolved", data: await adminService.resolveDispute(req.user, String(req.params.id), req.body, req.requestId) }));
const approveRefund = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Refund decision recorded", data: await adminService.approveRefund(req.user, String(req.params.id), req.body.approved, req.body.reason, req.requestId) }));

export const adminController = { getDashboard, getSellerApplications, decideSeller, getProducts, decideProduct, quarantineLot, getUsers, setUserStatus, getOrders, getDisputes, resolveDispute, approveRefund, createCategory, updateCategory, createSpecies, updateSpecies, getAuditLogs };
