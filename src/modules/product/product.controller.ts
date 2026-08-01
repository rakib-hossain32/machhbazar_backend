import type { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/utils/catch-async";
import { sendResponse } from "../../shared/utils/send-response";
import { productService } from "./product.service";

const getProducts = catchAsync(async (req: Request, res: Response) => {
  const result = await productService.getProducts(req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Products fetched",
    ...result,
  });
});

const getProduct = catchAsync(async (req: Request, res: Response) => {
  const data = await productService.getProductBySlug(String(req.params.slug));
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Product fetched",
    data,
  });
});

const getSellerScopedProduct = catchAsync(
  async (req: Request, res: Response) => {
    const data = await productService.getProductBySellerSlug(
      String(req.params.sellerSlug),
      String(req.params.productSlug),
    );
    sendResponse(res, {
      status: status.OK,
      success: true,
      message: "Product fetched",
      data,
    });
  },
);

const getOwnProducts = catchAsync(async (req: Request, res: Response) => {
  const result = await productService.getOwnProducts(req.user, req.query);
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Seller products fetched",
    ...result,
  });
});

const getOwnProduct = catchAsync(async (req: Request, res: Response) => {
  const data = await productService.getOwnProduct(
    req.user,
    String(req.params.id),
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Seller product fetched",
    data,
  });
});

const createProduct = catchAsync(async (req: Request, res: Response) => {
  const data = await productService.createProduct(req.user, req.body);
  sendResponse(res, {
    status: status.CREATED,
    success: true,
    message: "Product created",
    data,
  });
});

const updateProduct = catchAsync(async (req: Request, res: Response) => {
  const data = await productService.updateProduct(
    req.user,
    String(req.params.id),
    req.body,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Product updated",
    data,
  });
});

const submitProduct = catchAsync(async (req: Request, res: Response) => {
  const data = await productService.submitProduct(
    req.user,
    String(req.params.id),
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Product submitted for moderation",
    data,
  });
});

const setProductStatus = catchAsync(async (req: Request, res: Response) => {
  const data = await productService.setProductStatus(
    req.user,
    String(req.params.id),
    req.body.status,
  );
  sendResponse(res, {
    status: status.OK,
    success: true,
    message: "Product status updated",
    data,
  });
});

export const productController = {
  getProducts,
  getProduct,
  getSellerScopedProduct,
  getOwnProducts,
  getOwnProduct,
  createProduct,
  updateProduct,
  submitProduct,
  setProductStatus,
};
