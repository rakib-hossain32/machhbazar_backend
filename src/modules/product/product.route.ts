import { Router } from "express";
import { authorize } from "../../shared/middlewares/authorize.middleware";
import { validate } from "../../shared/middlewares/validate.middleware";
import { Role } from "../auth/auth.constants";
import { productController } from "./product.controller";
import {
  productCreateSchema,
  productIdParamsSchema,
  productSlugParamsSchema,
  productStatusSchema,
  productUpdateSchema,
  publicProductQuerySchema,
  sellerProductQuerySchema,
  sellerScopedProductParamsSchema,
} from "./product.validation";

export const productRoutes = Router();

productRoutes.get(
  "/",
  validate(publicProductQuerySchema, "query"),
  productController.getProducts,
);
productRoutes.get(
  "/:sellerSlug/:productSlug",
  validate(sellerScopedProductParamsSchema, "params"),
  productController.getSellerScopedProduct,
);
productRoutes.get(
  "/:slug",
  validate(productSlugParamsSchema, "params"),
  productController.getProduct,
);

export const sellerProductRoutes = Router();

sellerProductRoutes.use(authorize(Role.SELLER));
sellerProductRoutes.get(
  "/",
  validate(sellerProductQuerySchema, "query"),
  productController.getOwnProducts,
);
sellerProductRoutes.post(
  "/",
  validate(productCreateSchema),
  productController.createProduct,
);
sellerProductRoutes.get(
  "/:id",
  validate(productIdParamsSchema, "params"),
  productController.getOwnProduct,
);
sellerProductRoutes.patch(
  "/:id",
  validate(productIdParamsSchema, "params"),
  validate(productUpdateSchema),
  productController.updateProduct,
);
sellerProductRoutes.post(
  "/:id/submit",
  validate(productIdParamsSchema, "params"),
  productController.submitProduct,
);
sellerProductRoutes.post(
  "/:id/status",
  validate(productIdParamsSchema, "params"),
  validate(productStatusSchema),
  productController.setProductStatus,
);
