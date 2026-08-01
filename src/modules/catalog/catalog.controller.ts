import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { catalogService } from "./catalog.service";

const getCategories = catchAsync(async (_req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Categories fetched", data: await catalogService.getCategories() }));
const getSpecies = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Species fetched", data: await catalogService.getSpecies(req.query) }));
const getProducts = catchAsync(async (req: Request, res: Response) => { const result = await catalogService.getProducts(req.query); sendResponse(res, { status: status.OK, success: true, message: "Products fetched", ...result }); });
const getProduct = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Product fetched", data: await catalogService.getProductBySlug(String(req.params.slug)) }));
const getSeller = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Seller fetched", data: await catalogService.getSeller(String(req.params.slug)) }));
const getPassport = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Fish passport fetched", data: await catalogService.getPassport(String(req.params.lotCode)) }));
const getSuggestions = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Search suggestions fetched", data: await catalogService.getSuggestions(String(req.query.q || "")) }));

const getOwnProducts = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Seller products fetched", data: await catalogService.getOwnProducts(req.user, req.query) }));
const createProduct = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Product created", data: await catalogService.createProduct(req.user, req.body) }));
const updateProduct = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Product updated", data: await catalogService.updateProduct(req.user, String(req.params.id), req.body) }));
const submitProduct = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Product submitted for moderation", data: await catalogService.submitProduct(req.user, String(req.params.id)) }));
const setProductStatus = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Product status updated", data: await catalogService.setProductStatus(req.user, String(req.params.id), req.body.status) }));
const getOwnLots = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Lots fetched", data: await catalogService.getOwnLots(req.user, req.query) }));
const createLot = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Lot created", data: await catalogService.createLot(req.user, req.body) }));
const getLot = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Lot fetched", data: await catalogService.getLot(req.user, String(req.params.id)) }));
const updateLot = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Lot updated", data: await catalogService.updateLot(req.user, String(req.params.id), req.body) }));
const appendTraceEvent = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.CREATED, success: true, message: "Trace event appended", data: await catalogService.appendTraceEvent(req.user, String(req.params.id), req.body) }));
const adjustLot = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Lot stock adjusted", data: await catalogService.adjustLot(req.user, String(req.params.id), req.body.quantityGram, req.body.reason) }));
const getLedger = catchAsync(async (req: Request, res: Response) => sendResponse(res, { status: status.OK, success: true, message: "Inventory ledger fetched", data: await catalogService.getLedger(req.user, String(req.params.id)) }));

export const catalogController = { getCategories, getSpecies, getProducts, getProduct, getSeller, getPassport, getSuggestions, getOwnProducts, createProduct, updateProduct, submitProduct, setProductStatus, getOwnLots, createLot, getLot, updateLot, appendTraceEvent, adjustLot, getLedger };
